import { average, parseDice, rollTotal } from './dice';
import { die, mixSeed, mulberry32, type Rng } from './rng';
import type {
  AbilityKey,
  Action,
  AttackAction,
  BuffSpec,
  CombatantDef,
  ConditionId,
  ConditionRider,
  DamagePart,
  DamageType,
  SaveAction,
} from './types';

/* ------------------------------------------------------------------ */
/* Public surface                                                      */
/* ------------------------------------------------------------------ */

export interface SimOptions {
  iterations: number;
  seed: number;
  /** monsters finish off characters who are down */
  ruthless: boolean;
  /** roll monster hit points instead of using the printed average */
  rollMonsterHp: boolean;
  /** the most of the party a monster's area effect can catch, as a share of those standing (1 = everyone) */
  areaShare: number;
  maxRounds: number;
}

export const DEFAULT_SIM: SimOptions = {
  iterations: 2000,
  seed: 1,
  ruthless: false,
  rollMonsterHp: true,
  areaShare: 0.75,
  maxRounds: 25,
};

export type Outcome = 'win' | 'tpk' | 'stalemate';

export interface UnitSummary {
  name: string;
  /** chance of hitting 0 hit points at least once */
  downRate: number;
  /** chance of being dead when the fight ends */
  deathRate: number;
  avgDealt: number;
  avgTaken: number;
  /** average share of maximum hit points left at the end */
  avgEndHp: number;
}

export type Tier = 'Trivial' | 'Easy' | 'Medium' | 'Hard' | 'Deadly' | 'Lethal' | 'Slaughter';
export type Omen = 'Weal' | 'Weal and Woe' | 'Woe';

export interface Verdict {
  omen: Omen;
  tier: Tier;
  blurb: string;
}

export interface SimSummary {
  iterations: number;
  win: number;
  tpk: number;
  stalemate: number;
  avgRounds: number;
  /** share of fights lasting this many rounds (index = rounds); the last bucket collects everything longer */
  roundsHist: number[];
  /** index = how many characters hit 0 hit points at least once */
  downsHist: number[];
  /** index = how many characters died */
  deathsHist: number[];
  anyDown: number;
  anyDeath: number;
  /** share of the party's starting hit points gone by the end */
  hpLost: number;
  /** share of the party's spell slots spent */
  slotsSpent: number;
  pcs: UnitSummary[];
  monsters: UnitSummary[];
  /** average share of hit points left on each side at the end of each round */
  timeline: { round: number; party: number; monsters: number }[];
  verdict: Verdict;
  /** play-by-play of one representative fight */
  sample: string[];
  sampleOutcome: Outcome;
  ms: number;
}

/** What the simulator assumes. Shown in the UI so no number is taken on faith. */
export const MODEL_NOTES: string[] = [
  'No map. Everyone can reach everyone; flying, cover, range and chokepoints are ignored.',
  'Area effects catch a fixed number of creatures based on their size, and never hit allies. How much of the party one breath can catch is the Formation setting.',
  'Characters focus fire on the weakest enemy and spend their strongest resources first.',
  'Monsters pick the option with the highest expected damage, and prefer front-line targets three to one.',
  'Monsters leave downed characters alone unless you turn on Ruthless.',
  'Characters are generic builds for their class and level; subclass tricks and feats are left out.',
  'Characters carry typical magic gear: a +1 weapon from level 5, +2 from 11, +3 from 17, and +1 to AC from level 8, +2 from 14. Type in a real AC or hit points to override.',
  'Control and defensive magic (Hypnotic Pattern, Wall of Force, Counterspell, energy resistance) is not modeled on either side. Clever casters do better than shown, and so do spellcasting monsters.',
  'Healing is limited to picking up the fallen. Above level 10 this leaves out a lot of what keeps a party alive, so read high-level results as a worst case.',
  'Features a stat block has but the simulator skips are listed on that stat block.',
];

/* ------------------------------------------------------------------ */
/* Runtime state                                                       */
/* ------------------------------------------------------------------ */

interface CondState {
  id: ConditionId;
  rounds: number;
  save?: { ability: AbilityKey; dc: number };
  spell: boolean;
}

interface ActiveBuff {
  name: string;
  spec: BuffSpec;
  conc: boolean;
}

interface Unit {
  idx: number;
  def: CombatantDef;
  side: 'pc' | 'monster';
  name: string;
  hp: number;
  startHp: number;
  maxHp: number;
  ac: number;
  init: number;
  dead: boolean;
  down: boolean;
  stable: boolean;
  dsFail: number;
  dsPass: number;
  conds: CondState[];
  buffs: ActiveBuff[];
  slots: number[];
  slotsStart: number;
  slotsSpent: number;
  res: Record<string, number>;
  used: Record<string, number>;
  /** recharge abilities waiting to come back */
  spent: Set<string>;
  /** pay-once costs already paid */
  paid: Set<string>;
  immuneTo: Set<string>;
  lr: number;
  surge: number;
  legendaryLeft: number;
  reaction: boolean;
  onceUsed: boolean;
  shield: boolean;
  reckless: boolean;
  stunTried: boolean;
  regenBlocked: boolean;
  target: Unit | null;
  dealt: number;
  taken: number;
  everDown: boolean;
}

interface Fight {
  units: Unit[];
  rng: Rng;
  round: number;
  opts: SimOptions;
  log: string[] | null;
}

const COND_VALUE: Partial<Record<ConditionId, number>> = {
  petrified: 20,
  paralyzed: 14,
  stunned: 12,
  incapacitated: 10,
  restrained: 6,
  blinded: 6,
  frightened: 5,
  poisoned: 5,
  prone: 2,
};

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const standing = (u: Unit): boolean => !u.dead && !u.down;

function hasCond(u: Unit, id: ConditionId): boolean {
  for (const c of u.conds) if (c.id === id) return true;
  return false;
}

/** Can't defend itself: attackers have advantage and it fails Str and Dex saves. */
function helpless(u: Unit): boolean {
  if (u.down) return true;
  for (const c of u.conds) {
    if (c.id === 'paralyzed' || c.id === 'stunned' || c.id === 'petrified' || c.id === 'unconscious') return true;
  }
  return false;
}

const cantAct = (u: Unit): boolean => helpless(u) || hasCond(u, 'incapacitated');

function foes(f: Fight, u: Unit): Unit[] {
  const out: Unit[] = [];
  for (const x of f.units) if (x.side !== u.side && standing(x)) out.push(x);
  return out;
}

function hasAlly(f: Fight, u: Unit): boolean {
  for (const x of f.units) if (x !== u && x.side === u.side && standing(x)) return true;
  return false;
}

const isPhysical = (t: DamageType): boolean => t === 'bludgeoning' || t === 'piercing' || t === 'slashing';

function mitFactor(t: Unit, type: DamageType, magical: boolean): number {
  const d = t.def;
  if (d.immune.includes(type)) return 0;
  const phys = isPhysical(type);
  if (phys && !magical && d.nonmagicalPhysical === 'immune') return 0;
  let resisted = d.resist.includes(type) || (phys && !magical && d.nonmagicalPhysical === 'resist');
  if (!resisted && phys) {
    for (const b of t.buffs) {
      if (b.spec.resistPhysical) {
        resisted = true;
        break;
      }
    }
  }
  let k = resisted ? 0.5 : 1;
  if (d.vulnerable.includes(type)) k *= 2;
  return k;
}

const mitigate = (t: Unit, amount: number, type: DamageType, magical: boolean): number =>
  Math.floor(amount * mitFactor(t, type, magical));

function expectedParts(parts: DamagePart[], t: Unit, magical: boolean): number {
  let s = 0;
  for (const p of parts) s += average(parseDice(p.dice)) * mitFactor(t, p.type, magical);
  return s;
}

function d20(rng: Rng, adv: boolean, dis: boolean): number {
  const a = die(rng, 20);
  if (adv === dis) return a;
  const b = die(rng, 20);
  return adv ? Math.max(a, b) : Math.min(a, b);
}

function lowestSlot(u: Unit, min: number): number {
  for (let l = min; l < u.slots.length; l++) if (u.slots[l] > 0) return l;
  return 0;
}

function highestSlot(u: Unit): number {
  for (let l = u.slots.length - 1; l >= 1; l--) if (u.slots[l] > 0) return l;
  return 0;
}

function findAction(u: Unit, name: string): Action | undefined {
  for (const a of u.def.actions) if (a.name === name) return a;
  return undefined;
}

function actionsOf(u: Unit): Action[] {
  let extra: Action[] | null = null;
  for (const b of u.buffs) if (b.spec.grants) (extra ??= []).push(b.spec.grants);
  return extra ? u.def.actions.concat(extra) : u.def.actions;
}

function buffApplies(spec: BuffSpec, a: AttackAction): boolean {
  if (!spec.perHit) return false;
  const k = spec.appliesTo ?? 'any';
  if (k === 'melee') return a.melee && !a.spell;
  if (k === 'weapon') return !a.spell;
  return true;
}

function dropConcentration(f: Fight, u: Unit): void {
  for (let i = u.buffs.length - 1; i >= 0; i--) {
    if (u.buffs[i].conc) {
      if (f.log) f.log.push(`  ${u.name} loses concentration on ${u.buffs[i].name}.`);
      u.buffs.splice(i, 1);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Saves, conditions, damage                                           */
/* ------------------------------------------------------------------ */

function saveBonus(f: Fight, t: Unit, ability: AbilityKey): number {
  let b = t.def.saves[ability];
  if (t.side === 'pc') {
    let aura = 0;
    for (const u of f.units) {
      const a = u.def.traits.auraOfProtection;
      if (a && u.side === 'pc' && standing(u) && (u === t || t.def.front) && a > aura) aura = a;
    }
    b += aura;
  }
  return b;
}

function failChance(f: Fight, t: Unit, ability: AbilityKey, dc: number, spell: boolean): number {
  if ((ability === 'str' || ability === 'dex') && helpless(t)) return 1;
  let ps = (21 + saveBonus(f, t, ability) - dc) / 20;
  ps = Math.min(1, Math.max(0, ps));
  if (spell && t.def.traits.magicResistance) ps = 1 - (1 - ps) * (1 - ps);
  else if (ability === 'dex' && hasCond(t, 'restrained')) ps = ps * ps;
  return 1 - ps;
}

/** True if the save succeeds. `severe` lets a monster burn a Legendary Resistance on a failure. */
function rollSave(f: Fight, t: Unit, ability: AbilityKey, dc: number, spell: boolean, severe: boolean): boolean {
  let ok = false;
  if (!((ability === 'str' || ability === 'dex') && helpless(t))) {
    const adv = spell && !!t.def.traits.magicResistance;
    const dis = ability === 'dex' && hasCond(t, 'restrained');
    ok = d20(f.rng, adv, dis) + saveBonus(f, t, ability) >= dc;
  }
  if (!ok && severe && t.lr > 0) {
    t.lr--;
    ok = true;
    if (f.log) f.log.push(`  ${t.name} shrugs it off with Legendary Resistance (${t.lr} left).`);
  }
  return ok;
}

function addCond(
  f: Fight,
  t: Unit,
  c: ConditionRider,
  save: { ability: AbilityKey; dc: number } | undefined,
  spell: boolean,
): void {
  if (t.dead || t.def.conditionImmune.includes(c.id)) return;
  if (c.id === 'frightened' && t.side === 'pc') {
    for (const u of f.units) {
      if (u.def.traits.auraOfCourage && u.side === 'pc' && standing(u) && (u === t || t.def.front)) return;
    }
  }
  const rounds = c.rounds ?? 10;
  for (const ex of t.conds) {
    if (ex.id === c.id) {
      if (rounds > ex.rounds) ex.rounds = rounds;
      return;
    }
  }
  t.conds.push({ id: c.id, rounds, save: c.repeat ? save : undefined, spell });
  if (c.id === 'paralyzed' || c.id === 'stunned' || c.id === 'petrified' || c.id === 'incapacitated') {
    dropConcentration(f, t);
  }
  if (f.log) f.log.push(`  ${t.name} is ${c.id}.`);
}

function hurt(
  f: Fight,
  t: Unit,
  amount: number,
  src: Unit | null,
  melee: boolean,
  crit: boolean,
  type: DamageType | null,
): void {
  if (amount <= 0 || t.dead) return;
  const regen = t.def.traits.regeneration;
  if (regen && type && regen.stoppedBy.includes(type)) t.regenBlocked = true;

  if (t.down) {
    t.stable = false;
    if (amount >= t.maxHp) t.dead = true;
    else {
      t.dsFail += crit || melee ? 2 : 1;
      if (t.dsFail >= 3) t.dead = true;
    }
    if (t.dead && f.log) f.log.push(`  ${t.name} is killed where they lie.`);
    return;
  }

  const eff = Math.min(amount, t.hp);
  t.taken += eff;
  if (src) src.dealt += eff;
  t.hp -= amount;

  if (t.hp > 0) {
    let concentrating = false;
    for (const b of t.buffs) if (b.conc) concentrating = true;
    if (concentrating) {
      const dc = Math.max(10, Math.floor(amount / 2));
      if (!rollSave(f, t, 'con', dc, false, false)) dropConcentration(f, t);
    }
    return;
  }

  const overflow = -t.hp;
  t.hp = 0;
  if (t.side === 'monster') {
    if (t.def.traits.undeadFortitude && !crit && type !== 'radiant') {
      if (rollSave(f, t, 'con', 5 + amount, false, false)) {
        t.hp = 1;
        if (f.log) f.log.push(`  ${t.name} refuses to fall (Undead Fortitude).`);
        return;
      }
    }
    t.dead = true;
    t.buffs.length = 0;
    if (f.log) f.log.push(`  ${t.name} dies.`);
    return;
  }

  t.everDown = true;
  t.buffs.length = 0;
  if (overflow >= t.maxHp) {
    t.dead = true;
    if (f.log) f.log.push(`  ${t.name} is killed outright.`);
  } else {
    t.down = true;
    t.stable = false;
    t.dsFail = 0;
    t.dsPass = 0;
    if (f.log) f.log.push(`  ${t.name} goes down.`);
  }
}

/* ------------------------------------------------------------------ */
/* Attacks and save effects                                            */
/* ------------------------------------------------------------------ */

function attackEdge(f: Fight, a: Unit, t: Unit, act: AttackAction): number {
  let adv =
    helpless(t) ||
    t.reckless ||
    hasCond(t, 'restrained') ||
    hasCond(t, 'blinded') ||
    (act.melee && hasCond(t, 'prone'));
  if (!adv && act.melee && !act.spell && a.def.traits.reckless) adv = true;
  if (!adv && a.def.traits.packTactics) adv = hasAlly(f, a);
  const dis =
    hasCond(a, 'frightened') ||
    hasCond(a, 'poisoned') ||
    hasCond(a, 'restrained') ||
    hasCond(a, 'blinded') ||
    hasCond(a, 'prone') ||
    (!act.melee && hasCond(t, 'prone'));
  return adv === dis ? 0 : adv ? 1 : -1;
}

function hitChance(toHit: number, ac: number, edge: number, critRange = 20): number {
  let p = (21 + toHit - ac) / 20;
  p = Math.min(0.95, Math.max((21 - critRange) / 20, p));
  if (edge > 0) return 1 - (1 - p) * (1 - p);
  if (edge < 0) return p * p;
  return p;
}

function attack(f: Fight, a: Unit, t: Unit, act: AttackAction): void {
  const rng = f.rng;
  let hit = false;
  let crit = false;
  if (act.melee && !act.spell && a.def.traits.reckless) a.reckless = true;

  if (act.autoHit) hit = true;
  else {
    const edge = attackEdge(f, a, t, act);
    const r = d20(rng, edge > 0, edge < 0);
    crit = r >= (a.def.traits.critRange ?? 20);
    if (r !== 1) {
      const total = r + act.toHit;
      const ac = t.ac + (t.shield ? 5 : 0);
      hit = crit || total >= ac;
      if (hit && !crit && !t.shield && !t.reaction && t.def.traits.shieldSpell && total < ac + 5 && !cantAct(t)) {
        const s = lowestSlot(t, 1);
        if (s) {
          t.slots[s]--;
          t.slotsSpent++;
          t.shield = true;
          t.reaction = true;
          hit = false;
          if (f.log) f.log.push(`  ${t.name} casts Shield and turns ${a.name}'s ${act.name} aside.`);
          return;
        }
      }
    }
    if (hit && act.melee && (t.down || hasCond(t, 'paralyzed') || hasCond(t, 'unconscious'))) crit = true;
  }

  if (!hit) {
    if (f.log) f.log.push(`  ${a.name} misses ${t.name} with ${act.name}.`);
    return;
  }

  const magical = !!act.magical;
  let total = 0;
  for (const p of act.damage) total += mitigate(t, rollTotal(parseDice(p.dice), rng, crit), p.type, magical);
  for (const b of a.buffs) {
    if (buffApplies(b.spec, act)) {
      for (const p of b.spec.perHit!) total += mitigate(t, rollTotal(parseDice(p.dice), rng, crit), p.type, true);
    }
  }
  const once = a.def.traits.oncePerTurn;
  if (once && !a.onceUsed && !act.spell && hasAlly(f, a)) {
    a.onceUsed = true;
    for (const p of once) total += mitigate(t, rollTotal(parseDice(p.dice), rng, crit), p.type, magical);
  }
  if (a.def.traits.divineSmite && act.melee && !act.spell && !t.down && (crit || t.hp > total)) {
    const s = highestSlot(a);
    if (s) {
      a.slots[s]--;
      a.slotsSpent++;
      const dice = Math.min(5, 1 + s);
      total += mitigate(t, rollTotal(parseDice(`${dice}d8`), rng, crit), 'radiant', true);
    }
  }
  if (t.def.traits.uncannyDodge && !t.reaction && total > 0 && !cantAct(t)) {
    t.reaction = true;
    total = Math.floor(total / 2);
  }

  if (f.log) {
    f.log.push(`  ${a.name} ${crit ? 'CRITS' : 'hits'} ${t.name} with ${act.name} for ${total}.`);
  }
  const wasDown = t.down;
  hurt(f, t, total, a, act.melee, crit, act.damage[0]?.type ?? null);

  const r = act.rider;
  if (r && !t.dead && !t.down && !wasDown) {
    let failed = true;
    if (r.save) failed = !rollSave(f, t, r.save.ability, r.save.dc, !!act.spell, !!r.condition);
    if (r.damage) {
      let x = 0;
      for (const p of r.damage) x += mitigate(t, rollTotal(parseDice(p.dice), rng, false), p.type, true);
      if (!failed) x = r.half ? Math.floor(x / 2) : 0;
      if (x > 0) {
        if (f.log) f.log.push(`  …and ${x} more ${r.damage[0].type}.`);
        hurt(f, t, x, a, false, false, r.damage[0].type);
      }
    }
    if (failed && r.condition && !t.dead) addCond(f, t, r.condition, r.save, !!act.spell);
  }

  const ss = a.def.traits.stunningStrike;
  if (ss && act.melee && !a.stunTried && standing(t) && (a.res.ki ?? 0) > 0 && !hasCond(t, 'stunned')) {
    a.res.ki--;
    a.stunTried = true;
    if (!rollSave(f, t, 'con', ss, false, true)) addCond(f, t, { id: 'stunned', rounds: 1 }, undefined, false);
  }
}

const immKey = (a: Unit, act: SaveAction): string => `${a.idx}:${act.name}`;

function saveEffect(f: Fight, a: Unit, act: SaveAction, targets: Unit[]): void {
  const rolled: number[] = [];
  let raw = 0;
  for (const p of act.damage) {
    const x = rollTotal(parseDice(p.dice), f.rng, false);
    rolled.push(x);
    raw += x;
  }
  if (f.log) f.log.push(`  ${a.name} uses ${act.name}${raw ? ` (${raw} damage)` : ''}.`);
  const key = act.immuneOnSave ? immKey(a, act) : null;
  for (const t of targets) {
    if (t.dead) continue;
    if (key && t.immuneTo.has(key)) continue;
    if (!rolled.length && act.condition && hasCond(t, act.condition.id)) continue;
    const severe = !!act.condition || raw >= t.hp * 0.25;
    const ok = rollSave(f, t, act.ability, act.dc, !!act.spell, severe);
    if (ok && key) t.immuneTo.add(key);
    let total = 0;
    for (let i = 0; i < rolled.length; i++) total += mitigate(t, rolled[i], act.damage[i].type, true);
    let k = ok ? (act.half ? 0.5 : 0) : 1;
    if (act.ability === 'dex' && act.half && t.def.traits.evasion && !cantAct(t)) k = ok ? 0 : 0.5;
    total = Math.floor(total * k);
    if (f.log && rolled.length) f.log.push(`  ${t.name} ${ok ? 'saves' : 'fails'} and takes ${total}.`);
    hurt(f, t, total, a, false, false, act.damage[0]?.type ?? null);
    if (!ok && act.condition && !t.dead && !t.down) {
      addCond(f, t, act.condition, { ability: act.ability, dc: act.dc }, !!act.spell);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Choosing what to do                                                 */
/* ------------------------------------------------------------------ */

function focus(en: Unit[]): Unit {
  let best = en[0];
  for (const e of en) if (e.hp < best.hp) best = e;
  return best;
}

function pickAoe(f: Fight, u: Unit, n: number, en: Unit[], random: boolean): Unit[] {
  // A party that isn't standing in a clump can't all be caught by one breath.
  if (u.side === 'monster' && n > 1) n = Math.min(n, Math.max(1, Math.ceil(en.length * f.opts.areaShare)));
  if (en.length <= n) return en;
  if (u.side === 'pc') return [...en].sort((a, b) => b.hp - a.hp).slice(0, n);
  if (!random) return en.slice(0, n);
  const pool = en.slice();
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(f.rng() * (pool.length - i));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, n);
}

function pickTarget(f: Fight, u: Unit, act: AttackAction): Unit | null {
  if (u.side === 'pc') {
    const en = foes(f, u);
    return en.length ? focus(en) : null;
  }
  if (u.target && standing(u.target)) return u.target;
  if (f.opts.ruthless && act.melee) {
    const downed = f.units.filter((x) => x.side === 'pc' && x.down && !x.dead);
    if (downed.length && f.rng() < 0.5) return downed[Math.floor(f.rng() * downed.length)];
  }
  const en = foes(f, u);
  if (!en.length) return null;
  let total = 0;
  for (const e of en) total += e.def.front ? 3 : 1;
  let r = f.rng() * total;
  for (const e of en) {
    r -= e.def.front ? 3 : 1;
    if (r < 0) {
      u.target = e;
      return e;
    }
  }
  u.target = en[en.length - 1];
  return u.target;
}

function needsSlot(u: Unit, a: Action): boolean {
  return !!a.slot && !(a.payOnce && u.paid.has(a.name));
}

function usable(u: Unit, a: Action): boolean {
  if (a.recharge && u.spent.has(a.name)) return false;
  if (a.uses !== undefined && (u.used[a.name] ?? 0) >= a.uses) return false;
  const prepaid = !!a.payOnce && u.paid.has(a.name);
  if (!prepaid) {
    if (a.slot && !lowestSlot(u, a.slot)) return false;
    if (a.resource && (u.res[a.resource.key] ?? 0) < a.resource.amount) return false;
  }
  if (a.kind === 'buff') {
    for (const b of u.buffs) if (b.name === a.name) return false;
  }
  if (a.concentration && !prepaid) {
    for (const b of u.buffs) if (b.conc) return false;
  }
  return true;
}

function spend(u: Unit, a: Action): void {
  if (a.recharge) u.spent.add(a.name);
  if (a.uses !== undefined) u.used[a.name] = (u.used[a.name] ?? 0) + 1;
  if (a.payOnce && u.paid.has(a.name)) return;
  if (a.slot) {
    const s = lowestSlot(u, a.slot);
    if (s) {
      u.slots[s]--;
      u.slotsSpent++;
    }
  }
  if (a.resource) u.res[a.resource.key] -= a.resource.amount;
  if (a.payOnce) u.paid.add(a.name);
}

function totalHp(en: Unit[]): number {
  let s = 0;
  for (const e of en) s += e.hp;
  return s;
}

/** Expected damage (plus a little for conditions) of taking this action right now. */
function estimate(f: Fight, u: Unit, a: Action, en: Unit[]): number {
  switch (a.kind) {
    case 'attack': {
      const t = u.side === 'pc' ? focus(en) : u.target && standing(u.target) ? u.target : en[0];
      const n = a.count ?? 1;
      let p = 1;
      if (!a.autoHit) {
        let ac = t.ac;
        if (u.side === 'monster') {
          ac = 0;
          for (const e of en) ac += e.ac;
          ac /= en.length;
        }
        p = hitChance(a.toHit, ac, attackEdge(f, u, t, a), u.def.traits.critRange);
      }
      let per = expectedParts(a.damage, t, !!a.magical);
      for (const b of u.buffs) if (buffApplies(b.spec, a)) per += expectedParts(b.spec.perHit!, t, true);
      const r = a.rider;
      if (r) {
        const pf = r.save ? failChance(f, t, r.save.ability, r.save.dc, !!a.spell) : 1;
        if (r.damage) per += expectedParts(r.damage, t, true) * (pf + (r.half ? (1 - pf) / 2 : 0));
        if (r.condition && !hasCond(t, r.condition.id) && !t.def.conditionImmune.includes(r.condition.id)) {
          per += pf * (COND_VALUE[r.condition.id] ?? 3);
        }
      }
      let v = n * p * per;
      const once = u.def.traits.oncePerTurn;
      if (once && !a.spell && !u.onceUsed) v += (1 - Math.pow(1 - p, n)) * expectedParts(once, t, !!a.magical);
      if (u.side === 'pc') v = Math.min(v, n === 1 ? t.hp : totalHp(en));
      return v;
    }
    case 'save': {
      const ts = pickAoe(f, u, a.targets, en, false);
      const key = a.immuneOnSave ? immKey(u, a) : null;
      let v = 0;
      for (const t of ts) {
        if (key && t.immuneTo.has(key)) continue;
        const pf = failChance(f, t, a.ability, a.dc, !!a.spell);
        let e = expectedParts(a.damage, t, true) * (pf + (a.half ? (1 - pf) / 2 : 0));
        if (e > t.hp) e = t.hp;
        const c = a.condition;
        if (c && !hasCond(t, c.id) && !t.def.conditionImmune.includes(c.id)) e += pf * (COND_VALUE[c.id] ?? 3);
        v += e;
      }
      return v;
    }
    case 'multi': {
      let v = 0;
      for (const s of a.steps) {
        const sub = findAction(u, s.use);
        if (sub) v += s.count * estimate(f, u, sub, en);
      }
      return v;
    }
    case 'buff': {
      const s = a.buff;
      let v = 0;
      if (s.aura) v += 2.5 * estimate(f, u, auraAction(a.name, s.aura), en);
      if (s.grants) v += 1.3 * estimate(f, u, s.grants, en);
      if (s.perHit) {
        let swings = 0;
        for (const x of u.def.actions) {
          if (x.kind === 'attack' && (x.timing ?? 'action') === 'action' && buffApplies(s, x)) {
            const t = focus(en);
            const hits = (x.count ?? 1) * hitChance(x.toHit, t.ac, 0, u.def.traits.critRange);
            if (hits > swings) swings = hits;
          }
        }
        v += 2.5 * swings * expectedParts(s.perHit, focus(en), true);
      }
      if (s.resistPhysical) v += 10;
      return Math.min(v, totalHp(en) + (s.resistPhysical ? 10 : 0));
    }
    case 'heal':
      return 0;
  }
}

function auraAction(name: string, a: NonNullable<BuffSpec['aura']>): SaveAction {
  return {
    kind: 'save',
    name,
    ability: a.ability,
    dc: a.dc,
    damage: a.damage,
    half: a.half,
    targets: a.targets,
    spell: true,
  };
}

interface Choice {
  a: Action;
  v: number;
}

/** Best option for this timing. Among near-equal options, the cheapest wins, so slots aren't wasted on overkill. */
function choose(f: Fight, u: Unit, timing: 'action' | 'bonus', en: Unit[], noSlot: boolean): Choice | null {
  let options: (Choice & { cost: number })[] | null = null;
  let max = 0;
  for (const a of actionsOf(u)) {
    if ((a.timing ?? 'action') !== timing || a.kind === 'heal') continue;
    if (!usable(u, a)) continue;
    const pays = needsSlot(u, a);
    if (noSlot && pays) continue;
    const v = estimate(f, u, a, en);
    if (v <= 0) continue;
    (options ??= []).push({ a, v, cost: pays ? a.slot! : 0 });
    if (v > max) max = v;
  }
  if (!options) return null;
  let best = options[0];
  let found = false;
  for (const o of options) {
    if (o.v < max * 0.9) continue;
    if (!found || o.cost < best.cost || (o.cost === best.cost && o.v > best.v)) {
      best = o;
      found = true;
    }
  }
  return best;
}

function perform(f: Fight, u: Unit, a: Action, pay: boolean): void {
  if (pay) spend(u, a);
  switch (a.kind) {
    case 'attack': {
      const n = a.count ?? 1;
      for (let i = 0; i < n; i++) {
        const t = pickTarget(f, u, a);
        if (!t) return;
        attack(f, u, t, a);
      }
      return;
    }
    case 'save': {
      const en = foes(f, u);
      if (en.length) saveEffect(f, u, a, pickAoe(f, u, a.targets, en, true));
      return;
    }
    case 'multi': {
      for (const s of a.steps) {
        const sub = findAction(u, s.use);
        if (!sub) continue;
        for (let i = 0; i < s.count; i++) perform(f, u, sub, false);
      }
      return;
    }
    case 'buff': {
      if (a.concentration) dropConcentration(f, u);
      u.buffs.push({ name: a.name, spec: a.buff, conc: !!a.concentration });
      if (f.log) f.log.push(`  ${u.name} uses ${a.name}.`);
      if (a.buff.aura) {
        const en = foes(f, u);
        if (en.length) saveEffect(f, u, auraAction(a.name, a.buff.aura), pickAoe(f, u, a.buff.aura.targets, en, true));
      }
      if (a.buff.grants) perform(f, u, a.buff.grants, false);
      return;
    }
    case 'heal': {
      const amount = Math.max(1, rollTotal(parseDice(a.dice), f.rng, false));
      if (a.target === 'self-bloodied') {
        u.hp = Math.min(u.maxHp, u.hp + amount);
        if (f.log) f.log.push(`  ${u.name} uses ${a.name} and regains ${amount}.`);
        return;
      }
      for (const t of f.units) {
        if (t.side === u.side && t.down && !t.dead) {
          t.hp = Math.min(t.maxHp, amount);
          t.down = false;
          t.stable = false;
          t.dsFail = 0;
          t.dsPass = 0;
          if (f.log) f.log.push(`  ${u.name} gets ${t.name} back up with ${a.name} (${t.hp} HP).`);
          return;
        }
      }
      return;
    }
  }
}

function hasDowned(f: Fight, u: Unit): boolean {
  if (u.side !== 'pc') return false;
  for (const x of f.units) if (x.side === 'pc' && x.down && !x.dead) return true;
  return false;
}

function findHeal(u: Unit, timing: 'action' | 'bonus', target: 'downed-ally' | 'self-bloodied'): Action | null {
  for (const a of u.def.actions) {
    if (a.kind === 'heal' && (a.timing ?? 'action') === timing && a.target === target && usable(u, a)) return a;
  }
  return null;
}

function act(f: Fight, u: Unit): void {
  let en = foes(f, u);
  if (!en.length) return;
  const downed = hasDowned(f, u);

  let bonus: Action | null = null;
  let main: Action | null = null;
  if (downed) bonus = findHeal(u, 'bonus', 'downed-ally');
  if (!bonus && u.hp <= u.maxHp / 2) bonus = findHeal(u, 'bonus', 'self-bloodied');
  if (downed && !bonus) main = findHeal(u, 'action', 'downed-ally');

  if (bonus) {
    // A bonus-action spell limits the action to cantrips and weapons.
    main = choose(f, u, 'action', en, needsSlot(u, bonus))?.a ?? null;
  } else if (main) {
    bonus = choose(f, u, 'bonus', en, false)?.a ?? null;
  } else {
    const a1 = choose(f, u, 'action', en, false);
    const b1 = choose(f, u, 'bonus', en, a1 ? needsSlot(u, a1.a) : false);
    let pickA = a1;
    let pickB = b1;
    if (a1 && needsSlot(u, a1.a)) {
      const b2 = choose(f, u, 'bonus', en, false);
      if (b2 && needsSlot(u, b2.a)) {
        const a2 = choose(f, u, 'action', en, true);
        if ((a2?.v ?? 0) + b2.v > a1.v + (b1?.v ?? 0)) {
          pickA = a2;
          pickB = b2;
        }
      }
    }
    main = pickA?.a ?? null;
    bonus = pickB?.a ?? null;
  }

  if (bonus) perform(f, u, bonus, true);
  if (main && (main.kind === 'heal' || foes(f, u).length)) perform(f, u, main, true);

  if (u.surge > 0 && main && main.kind !== 'heal') {
    en = foes(f, u);
    if (en.length) {
      const again = choose(f, u, 'action', en, false);
      if (again) {
        u.surge--;
        if (f.log) f.log.push(`  ${u.name} uses Action Surge.`);
        perform(f, u, again.a, true);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Turn and round structure                                            */
/* ------------------------------------------------------------------ */

function deathSave(f: Fight, u: Unit): void {
  const r = die(f.rng, 20);
  if (r === 20) {
    u.hp = 1;
    u.down = false;
    u.dsFail = 0;
    u.dsPass = 0;
    if (f.log) f.log.push(`  ${u.name} rolls a 20 on a death save and is back up with 1 HP!`);
    return;
  }
  if (r === 1) u.dsFail += 2;
  else if (r >= 10) u.dsPass += 1;
  else u.dsFail += 1;
  if (u.dsFail >= 3) {
    u.dead = true;
    if (f.log) f.log.push(`  ${u.name} fails a third death save and dies.`);
  } else if (u.dsPass >= 3) {
    u.stable = true;
    if (f.log) f.log.push(`  ${u.name} stabilizes.`);
  } else if (f.log) {
    f.log.push(`  ${u.name} death save: ${r} (${u.dsPass} passed, ${u.dsFail} failed).`);
  }
}

function takeTurn(f: Fight, u: Unit): void {
  u.reaction = false;
  u.onceUsed = false;
  u.shield = false;
  u.stunTried = false;
  u.reckless = false;
  u.target = null;
  if (u.def.legendary) u.legendaryLeft = u.def.legendary.perRound;

  if (u.down) {
    if (!u.stable) deathSave(f, u);
    if (u.down || u.dead) return;
  }
  if (f.log) f.log.push(`${u.name} (${u.hp}/${u.maxHp})`);

  for (let i = u.conds.length - 1; i >= 0; i--) if (u.conds[i].id === 'prone') u.conds.splice(i, 1);

  const regen = u.def.traits.regeneration;
  if (regen) {
    if (!u.regenBlocked && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + regen.amount);
    u.regenBlocked = false;
  }

  if (u.spent.size) {
    for (const a of u.def.actions) {
      if (a.recharge && u.spent.has(a.name) && die(f.rng, 6) >= a.recharge) u.spent.delete(a.name);
    }
  }

  if (!cantAct(u)) {
    for (const b of u.buffs) {
      if (!b.spec.aura) continue;
      const en = foes(f, u);
      if (!en.length) break;
      saveEffect(f, u, auraAction(b.name, b.spec.aura), pickAoe(f, u, b.spec.aura.targets, en, true));
    }
    act(f, u);
  } else if (f.log) {
    f.log.push(`  ${u.name} can't act.`);
  }

  for (let i = u.conds.length - 1; i >= 0; i--) {
    const c = u.conds[i];
    if (c.save && rollSave(f, u, c.save.ability, c.save.dc, c.spell, false)) {
      if (f.log) f.log.push(`  ${u.name} is no longer ${c.id}.`);
      u.conds.splice(i, 1);
      continue;
    }
    if (--c.rounds <= 0) u.conds.splice(i, 1);
  }
}

function legendaryActions(f: Fight): void {
  for (const m of f.units) {
    const leg = m.def.legendary;
    if (!leg || m.dead || m.legendaryLeft <= 0 || cantAct(m)) continue;
    const en = foes(f, m);
    if (!en.length) return;
    m.target = null;
    let best: Action | null = null;
    let bestV = 0;
    let bestCost = 0;
    for (const o of leg.options) {
      if (o.cost > m.legendaryLeft) continue;
      const a = findAction(m, o.use);
      if (!a) continue;
      const v = estimate(f, m, a, en) / o.cost;
      if (v > bestV) {
        best = a;
        bestV = v;
        bestCost = o.cost;
      }
    }
    if (best) {
      m.legendaryLeft -= bestCost;
      if (f.log) f.log.push(`${m.name} takes a legendary action.`);
      perform(f, m, best, false);
    }
  }
}

function outcomeOf(f: Fight): Outcome | null {
  let monsters = 0;
  let pcs = 0;
  for (const u of f.units) {
    if (u.side === 'monster') {
      if (!u.dead) monsters++;
    } else if (standing(u)) pcs++;
  }
  if (monsters === 0) return 'win';
  if (pcs === 0) return 'tpk';
  return null;
}

function makeUnit(def: CombatantDef, idx: number, rng: Rng, opts: SimOptions): Unit {
  let maxHp = def.hp;
  if (def.side === 'monster' && opts.rollMonsterHp && def.hpDice) {
    maxHp = Math.max(1, rollTotal(parseDice(def.hpDice), rng, false));
  }
  const hp = def.side === 'pc' ? Math.min(maxHp, def.startHp ?? maxHp) : maxHp;
  const slots = def.slots ? def.slots.slice() : [];
  let slotsStart = 0;
  for (let i = 1; i < slots.length; i++) slotsStart += slots[i] ?? 0;
  return {
    idx,
    def,
    side: def.side,
    name: def.name,
    hp,
    startHp: hp,
    maxHp,
    ac: def.ac,
    init: die(rng, 20) + def.initBonus + rng() * 0.5,
    dead: false,
    down: false,
    stable: false,
    dsFail: 0,
    dsPass: 0,
    conds: [],
    buffs: [],
    slots,
    slotsStart,
    slotsSpent: 0,
    res: { ...(def.resources ?? {}) },
    used: {},
    spent: new Set(),
    paid: new Set(),
    immuneTo: new Set(),
    lr: def.traits.legendaryResistance ?? 0,
    surge: def.traits.actionSurge ?? 0,
    legendaryLeft: def.legendary?.perRound ?? 0,
    reaction: false,
    onceUsed: false,
    shield: false,
    reckless: false,
    stunTried: false,
    regenBlocked: false,
    target: null,
    dealt: 0,
    taken: 0,
    everDown: false,
  };
}

const TIMELINE = 12;

interface FightResult {
  outcome: Outcome;
  rounds: number;
  units: Unit[];
  partyHp: number[];
  monsterHp: number[];
}

function sideHp(units: Unit[], side: 'pc' | 'monster'): number {
  let cur = 0;
  let max = 0;
  for (const u of units) {
    if (u.side !== side) continue;
    max += side === 'pc' ? u.startHp : u.maxHp;
    cur += u.dead || u.down ? 0 : u.hp;
  }
  return max ? Math.min(1, cur / max) : 0;
}

/** Play one fight to the end. */
export function runFight(
  party: CombatantDef[],
  monsters: CombatantDef[],
  rng: Rng,
  opts: SimOptions,
  log: string[] | null = null,
): FightResult {
  const units: Unit[] = [];
  for (const d of party) units.push(makeUnit(d, units.length, rng, opts));
  for (const d of monsters) units.push(makeUnit(d, units.length, rng, opts));
  const order = [...units].sort((a, b) => b.init - a.init);
  const f: Fight = { units, rng, round: 0, opts, log };
  const partyHp: number[] = [];
  const monsterHp: number[] = [];
  let outcome: Outcome | null = outcomeOf(f);

  while (!outcome && f.round < opts.maxRounds) {
    f.round++;
    if (log) log.push(`— Round ${f.round} —`);
    for (const u of order) {
      if (u.dead) continue;
      takeTurn(f, u);
      outcome = outcomeOf(f);
      if (outcome) break;
      if (u.side === 'pc') {
        legendaryActions(f);
        outcome = outcomeOf(f);
        if (outcome) break;
      }
    }
    if (f.round <= TIMELINE) {
      partyHp.push(sideHp(units, 'pc'));
      monsterHp.push(sideHp(units, 'monster'));
    }
  }
  const final: Outcome = outcome ?? 'stalemate';
  if (log) {
    log.push(
      final === 'win'
        ? `The party wins in ${f.round} round${f.round === 1 ? '' : 's'}.`
        : final === 'tpk'
          ? `The party is wiped out in round ${f.round}.`
          : `Nobody has won after ${f.round} rounds.`,
    );
  }
  return { outcome: final, rounds: f.round, units, partyHp, monsterHp };
}

/* ------------------------------------------------------------------ */
/* Batch and verdict                                                   */
/* ------------------------------------------------------------------ */

const pct = (x: number): string => {
  const p = x * 100;
  if (p > 0 && p < 1) return '<1%';
  if (p > 99 && p < 100) return '>99%';
  return `${Math.round(p)}%`;
};

export function judge(s: {
  win: number;
  tpk: number;
  anyDown: number;
  anyDeath: number;
  hpLost: number;
  avgRounds: number;
}): Verdict {
  let tier: Tier = 'Trivial';
  if (s.tpk >= 0.5) tier = 'Slaughter';
  else if (s.tpk >= 0.15) tier = 'Lethal';
  else if (s.tpk >= 0.04 || s.anyDeath >= 0.15) tier = 'Deadly';
  else if (s.anyDeath >= 0.04 || s.anyDown >= 0.55) tier = 'Hard';
  else if (s.anyDown >= 0.2 || s.hpLost >= 0.3) tier = 'Medium';
  else if (s.anyDown >= 0.04 || s.hpLost >= 0.12) tier = 'Easy';

  const omen: Omen =
    tier === 'Slaughter' || tier === 'Lethal' ? 'Woe' : tier === 'Deadly' || tier === 'Hard' ? 'Weal and Woe' : 'Weal';

  const rounds = `about ${Math.max(1, Math.round(s.avgRounds))} round${Math.round(s.avgRounds) <= 1 ? '' : 's'}`;
  let blurb: string;
  switch (tier) {
    case 'Slaughter':
      blurb = `The party gets wiped out ${pct(s.tpk)} of the time. Only run this if you want the campaign to end, or if you’ve given them a way out.`;
      break;
    case 'Lethal':
      blurb = `The whole party dies ${pct(s.tpk)} of the time, and at least one character dies in ${pct(s.anyDeath)} of fights. Only use it if you’re ready for characters to die.`;
      break;
    case 'Deadly':
      blurb = `They usually win (${pct(s.win)}), but a character dies in ${pct(s.anyDeath)} of fights and the whole party goes down in ${pct(s.tpk)}.`;
      break;
    case 'Hard':
      blurb = `The party wins ${pct(s.win)} of the time in ${rounds}. Someone drops in ${pct(s.anyDown)} of fights, and a death is possible (${pct(s.anyDeath)}).`;
      break;
    case 'Medium':
      blurb = `A fair fight. They win in ${rounds} and lose ${pct(s.hpLost)} of their hit points, and someone drops in ${pct(s.anyDown)} of fights.`;
      break;
    case 'Easy':
      blurb = `An easy one. It’s over in ${rounds}, they lose ${pct(s.hpLost)} of their hit points, and hardly anyone goes down.`;
      break;
    default:
      blurb = `No real threat. It’s over in ${rounds} and costs them ${pct(s.hpLost)} of their hit points.`;
  }
  return { omen, tier, blurb };
}

/** Run the fight many times and say what tends to happen. */
export function simulate(party: CombatantDef[], monsters: CombatantDef[], options: Partial<SimOptions> = {}): SimSummary {
  const opts: SimOptions = { ...DEFAULT_SIM, ...options };
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const n = Math.max(1, opts.iterations);
  const np = party.length;
  const nm = monsters.length;
  const ROUND_BUCKETS = 16;

  let win = 0;
  let tpk = 0;
  let stalemate = 0;
  let roundsSum = 0;
  let anyDown = 0;
  let anyDeath = 0;
  let hpLost = 0;
  let slotsSpent = 0;
  let slotsTotal = 0;
  const roundsHist = new Array<number>(ROUND_BUCKETS + 1).fill(0);
  const downsHist = new Array<number>(np + 1).fill(0);
  const deathsHist = new Array<number>(np + 1).fill(0);
  const acc = Array.from({ length: np + nm }, () => ({ down: 0, death: 0, dealt: 0, taken: 0, end: 0 }));
  const tlParty = new Array<number>(TIMELINE).fill(0);
  const tlMonsters = new Array<number>(TIMELINE).fill(0);
  const outcomes = new Uint8Array(n);
  const lengths = new Uint16Array(n);

  for (let i = 0; i < n; i++) {
    const r = runFight(party, monsters, mulberry32(mixSeed(opts.seed, i)), opts);
    if (r.outcome === 'win') win++;
    else if (r.outcome === 'tpk') tpk++;
    else stalemate++;
    outcomes[i] = r.outcome === 'win' ? 0 : r.outcome === 'tpk' ? 1 : 2;
    lengths[i] = r.rounds;
    roundsSum += r.rounds;
    roundsHist[Math.min(ROUND_BUCKETS, r.rounds)]++;

    let downs = 0;
    let deaths = 0;
    let cur = 0;
    let start = 0;
    r.units.forEach((u, k) => {
      const a = acc[k];
      a.dealt += u.dealt;
      a.taken += u.taken;
      const alive = !u.dead && !u.down;
      a.end += alive ? u.hp / u.maxHp : 0;
      if (u.side === 'pc') {
        if (u.everDown) {
          a.down++;
          downs++;
        }
        // A wipe leaves nobody to stabilize the fallen.
        if (u.dead || r.outcome === 'tpk') {
          a.death++;
          deaths++;
        }
        start += u.startHp;
        cur += alive ? u.hp : 0;
        slotsSpent += u.slotsSpent;
        slotsTotal += u.slotsStart;
      } else if (u.dead) {
        a.death++;
      }
    });
    downsHist[downs]++;
    deathsHist[deaths]++;
    if (downs) anyDown++;
    if (deaths) anyDeath++;
    hpLost += start ? 1 - cur / start : 0;

    for (let t = 0; t < TIMELINE; t++) {
      const last = r.partyHp.length - 1;
      tlParty[t] += r.partyHp[Math.min(t, last)] ?? 1;
      tlMonsters[t] += r.monsterHp[Math.min(t, last)] ?? 1;
    }
  }

  const avgRounds = roundsSum / n;
  const unitSummary = (def: CombatantDef, k: number): UnitSummary => ({
    name: def.name,
    downRate: acc[k].down / n,
    deathRate: acc[k].death / n,
    avgDealt: acc[k].dealt / n,
    avgTaken: acc[k].taken / n,
    avgEndHp: acc[k].end / n,
  });

  const shown = Math.min(TIMELINE, Math.max(3, Math.ceil(avgRounds) + 2));
  const timeline = [{ round: 0, party: 1, monsters: 1 }];
  for (let t = 0; t < shown; t++) timeline.push({ round: t + 1, party: tlParty[t] / n, monsters: tlMonsters[t] / n });

  const rates = {
    win: win / n,
    tpk: tpk / n,
    anyDown: anyDown / n,
    anyDeath: anyDeath / n,
    hpLost: hpLost / n,
    avgRounds,
  };

  // Replay the fight that looks most like the typical one.
  const modal = tpk > win && tpk > stalemate ? 1 : stalemate > win ? 2 : 0;
  let pick = 0;
  let bestGap = Infinity;
  for (let i = 0; i < n; i++) {
    if (outcomes[i] !== modal) continue;
    const gap = Math.abs(lengths[i] - avgRounds);
    if (gap < bestGap) {
      bestGap = gap;
      pick = i;
    }
  }
  const sample: string[] = [];
  const replay = runFight(party, monsters, mulberry32(mixSeed(opts.seed, pick)), opts, sample);

  return {
    iterations: n,
    win: rates.win,
    tpk: rates.tpk,
    stalemate: stalemate / n,
    avgRounds,
    roundsHist: roundsHist.map((x) => x / n),
    downsHist: downsHist.map((x) => x / n),
    deathsHist: deathsHist.map((x) => x / n),
    anyDown: rates.anyDown,
    anyDeath: rates.anyDeath,
    hpLost: rates.hpLost,
    slotsSpent: slotsTotal ? slotsSpent / slotsTotal : 0,
    pcs: party.map((d, k) => unitSummary(d, k)),
    monsters: monsters.map((d, k) => unitSummary(d, np + k)),
    timeline,
    verdict: judge(rates),
    sample,
    sampleOutcome: replay.outcome,
    ms: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - started,
  };
}
