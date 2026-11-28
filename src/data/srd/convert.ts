/**
 * Turns the open 5e-database records (vendor/5e-database) into Augury stat blocks.
 *
 * Each record carries the SRD 5.1 wording in `desc`, plus fields the dataset's maintainers
 * derived from it (attack_bonus, damage, dc). The derived fields have a few slips, so the
 * numbers here are read from the wording itself and the derived fields are only used to
 * cross-check; every disagreement is reported as a warning.
 *
 * Anything the simulator cannot play is written to `unmodeled` in the SRD's own words.
 * Nothing is dropped silently.
 */
import { average, parseDice } from '../../engine/dice';
import { mod, xpForCr } from '../../engine/rules';
import {
  ABILITY_KEYS,
  CONDITION_IDS,
  DAMAGE_TYPES,
  type AbilityKey,
  type Action,
  type AttackAction,
  type ConditionId,
  type ConditionRider,
  type DamagePart,
  type DamageType,
  type MonsterDef,
  type MultiAction,
  type Rider,
  type SaveAction,
  type Traits,
} from '../../engine/types';
import { spellAction, type SpellContext } from './spells';

/* ------------------------------------------------------------------ */
/* The dataset's shape (only the parts read here)                      */
/* ------------------------------------------------------------------ */

interface RawRef {
  index: string;
  name: string;
}
interface RawUsage {
  type: string;
  times?: number;
  min_value?: number;
}
interface RawStep {
  action_name: string;
  count: number | string;
}
interface RawOption {
  option_type: string;
  items?: RawStep[];
  action_name?: string;
  count?: number | string;
}
interface RawSpellcasting {
  level?: number;
  ability: RawRef;
  dc?: number;
  modifier?: number;
  slots?: Record<string, number>;
  spells: { name: string; level: number; usage?: RawUsage }[];
}
export interface RawAction {
  name: string;
  desc: string;
  attack_bonus?: number;
  damage?: { damage_type?: RawRef; damage_dice?: string }[];
  dc?: { dc_type: RawRef; dc_value: number };
  usage?: RawUsage;
  actions?: RawStep[];
  action_options?: { from: { options: RawOption[] } };
  spellcasting?: RawSpellcasting;
}
export interface RawMonster {
  index: string;
  name: string;
  size: string;
  type: string;
  subtype?: string;
  armor_class: { type: string; value: number; spell?: RawRef }[];
  hit_points: number;
  hit_points_roll: string;
  speed: Record<string, string | boolean>;
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
  proficiencies: { value: number; proficiency: RawRef }[];
  damage_vulnerabilities: string[];
  damage_resistances: string[];
  damage_immunities: string[];
  condition_immunities: RawRef[];
  challenge_rating: number;
  proficiency_bonus: number;
  xp: number;
  special_abilities?: RawAction[];
  actions?: RawAction[];
  legendary_actions?: RawAction[];
  reactions?: RawAction[];
}

export interface Converted {
  monsters: MonsterDef[];
  /** places where the SRD wording and the dataset's derived fields disagree, or a parse fell back */
  warnings: string[];
}

/* ------------------------------------------------------------------ */
/* Corrections to the dataset, each checked against the SRD wording    */
/* ------------------------------------------------------------------ */

/** Multiattack step counts. 0 removes the step. */
const STEP_FIX: Record<string, Record<string, number>> = {
  // "makes two longsword attacks. If it has a shortsword drawn, it can also make a shortsword attack."
  veteran: { Shortsword: 1 },
  // Engulf only follows when both slams hit the same target.
  'shambling-mound': { Engulf: 0 },
  // The beak attack only follows a tentacle hit; counted as always available.
};

/* ------------------------------------------------------------------ */
/* Reading the wording                                                 */
/* ------------------------------------------------------------------ */

const ABILITY_BY_NAME: Record<string, AbilityKey> = {
  Strength: 'str',
  Dexterity: 'dex',
  Constitution: 'con',
  Intelligence: 'int',
  Wisdom: 'wis',
  Charisma: 'cha',
};

const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();
const clip = (s: string, n = 260): string => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const baseName = (s: string): string => s.replace(/\s*\([^)]*\)/g, '').trim();

function sentences(text: string): string[] {
  return flat(text)
    .split(/(?<=[.!?])\s+(?=[A-Z(])/)
    .filter(Boolean);
}

const TYPES = DAMAGE_TYPES.join('|');
const DAMAGE_RE = new RegExp(
  `(\\d+) \\((\\d+d\\d+(?: ?[+-] ?\\d+)?)\\) (${TYPES})(?: or (?:${TYPES}))? damage|\\b(\\d+) (${TYPES}) damage`,
  'g',
);

/** Every "7 (2d4 + 2) piercing damage" or "1 piercing damage" in a stretch of text. */
function damageIn(text: string): DamagePart[] {
  const out: DamagePart[] = [];
  for (const m of text.matchAll(DAMAGE_RE)) {
    if (m[2]) out.push({ dice: m[2].replace(/\s+/g, ''), type: m[3] as DamageType });
    else out.push({ dice: m[4], type: m[5] as DamageType });
  }
  for (const p of out) parseDice(p.dice);
  return out;
}

const SAVE_RE = /DC (\d+) (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/;

/** Conditions the simulator actually plays out. Others are reported, not faked. */
const PLAYED: ConditionId[] = [
  'blinded',
  'frightened',
  'incapacitated',
  'paralyzed',
  'poisoned',
  'prone',
  'restrained',
  'stunned',
];
const COND_RE = new RegExp(
  `\\b(?:(?:be|become|becomes|is|are)(?: knocked| magically)?|and knocked|and) (${PLAYED.join('|')})\\b`,
);
const REPEAT_RE = /repeat the saving throw at the end of each of (?:its|their) turns/;
const IMMUNE_AFTER_RE = /immune to [^.]{0,90}for the next 24 hours/;

/**
 * A condition with a stated end. One that only ends when the target breaks free (webs, grapples)
 * has no honest length in a mapless fight, so it is left to the notes.
 */
function conditionFrom(id: ConditionId, context: string): ConditionRider | null {
  const repeat = REPEAT_RE.test(context);
  if (id === 'prone') return { id, rounds: 1 };
  if (/until the (?:end|start) of [^.]{0,60}next turn/.test(context)) return { id, rounds: 1 };
  if (/for 1 minute|for 1 hour|for \d+ hours|for \d+ minutes/.test(context) || repeat) {
    return repeat ? { id, repeat: true } : { id };
  }
  return null;
}

interface Parsed<T> {
  action?: T;
  /** features of this action the simulator does not play */
  notes: string[];
  /** small print with no bearing on a straight fight */
  asides: string[];
}

interface RiderResult {
  rider?: Rider;
  left: string[];
}

/** What follows the damage of a hit: a save for extra damage or a condition. */
function riderFrom(parts: string[]): RiderResult {
  const left: string[] = [];
  let rider: Rider | undefined;
  for (let i = 0; i < parts.length; i++) {
    const s = parts[i];
    if (rider) {
      if (!REPEAT_RE.test(s)) left.push(s);
      continue;
    }
    const sv = SAVE_RE.exec(s);
    if (!sv) {
      left.push(s);
      continue;
    }
    const tail = s.slice(sv.index);
    const r: Rider = { save: { ability: ABILITY_BY_NAME[sv[2]], dc: Number(sv[1]) } };
    const halved = /taking (.+?) on a failed save, or half as much damage on a successful one/.exec(tail);
    if (halved) {
      r.damage = damageIn(halved[1]);
      r.half = true;
    } else {
      const take = /saving throw or take (.+?damage)/.exec(tail);
      if (take) r.damage = damageIn(take[1]);
    }
    const c = COND_RE.exec(tail);
    if (c) {
      const cond = conditionFrom(c[1] as ConditionId, `${tail} ${parts[i + 1] ?? ''}`);
      if (cond) r.condition = cond;
    }
    if (r.damage?.length || r.condition) {
      if (!r.damage?.length) delete r.damage;
      rider = r;
    } else {
      left.push(s);
    }
  }
  return { rider, left };
}

const ATTACK_RE = /^(Melee or Ranged|Melee|Ranged) (Weapon|Spell) Attack: ?\+?(-?\d+) to hit/;

function parseAttack(name: string, raw: RawAction, warn: (w: string) => void): Parsed<AttackAction> | null {
  const desc = flat(raw.desc);
  const head = ATTACK_RE.exec(desc);
  const hitAt = desc.indexOf('Hit:');
  if (!head || hitAt < 0) return null;
  const notes: string[] = [];
  const asides: string[] = [];

  // A vampire's bite: only against a willing, grappled or helpless target. Not a normal attack.
  if (/one willing creature|a creature that is grappled by/.test(desc.slice(0, hitAt))) {
    return { notes: [`${name}: ${clip(desc)}`], asides };
  }

  const sents = sentences(desc.slice(hitAt + 4));
  const first = sents[0] ?? '';
  const andAt = first.indexOf(', and ');
  const damageText = andAt < 0 ? first : first.slice(0, andAt);
  const clause = andAt < 0 ? '' : first.slice(andAt + 6);

  // "7 (1d8 + 3) slashing damage, or 8 (1d10 + 3) slashing damage if used with two hands, plus 3 (1d6) fire damage."
  const alts = damageText.split(/,? or (?=\d+ \()|, (?=\d+ \(\d+d)/);
  const damage = damageIn(alts[0]);
  for (const alt of alts.slice(1)) {
    const plus = alt.search(/,? plus /);
    if (plus >= 0) damage.push(...damageIn(alt.slice(plus)));
    const what = (plus >= 0 ? alt.slice(0, plus) : alt).replace(/\.$/, '');
    if (/two hands/.test(what)) asides.push(`${name}: or ${what}`);
    else notes.push(`${name}: or ${what} (the simulator always uses the first figure)`);
  }

  if (!damage.length) {
    return { notes: [`${name}: ${clip(desc)}`], asides };
  }

  const toHit = Number(head[3]);
  if (raw.attack_bonus !== undefined && raw.attack_bonus !== toHit) {
    warn(`${name}: wording says +${toHit} to hit, dataset field says ${raw.attack_bonus}`);
  }
  const fieldDice = (raw.damage ?? []).map((d) => d.damage_dice).filter(Boolean);
  if (fieldDice.length && fieldDice[0] !== damage[0].dice) {
    warn(`${name}: wording says ${damage[0].dice}, dataset field says ${fieldDice[0]}`);
  }

  const action: AttackAction = {
    kind: 'attack',
    name,
    toHit,
    damage,
    melee: head[1] !== 'Ranged',
  };
  if (head[2] === 'Spell') {
    action.spell = true;
    action.magical = true;
  }

  const { rider, left } = riderFrom([clause, ...sents.slice(1)].filter(Boolean));
  if (rider) action.rider = rider;
  if (left.length) notes.push(`${name}: ${clip(left.join(' '))}`);
  return { action, notes, asides };
}

/** How many of the party an area usually catches, on the same scale the hand-built monsters use. */
function areaTargets(desc: string): number {
  let m = /(\d+)-foot cone/.exec(desc);
  if (m) {
    const n = Number(m[1]);
    return n <= 15 ? 2 : n <= 30 ? 3 : n <= 60 ? 6 : 9;
  }
  m = /(\d+)-foot line/.exec(desc);
  if (m) {
    const n = Number(m[1]);
    return n <= 30 ? 1 : n <= 60 ? 2 : 3;
  }
  m = /(\d+)-foot[- ]radius/.exec(desc);
  if (m) {
    const n = Number(m[1]);
    return n <= 10 ? 3 : n <= 20 ? 4 : n <= 30 ? 6 : 8;
  }
  m = /[Ee]ach (?:non-undead |living |other )?creature[^.]{0,60}?within (\d+) (?:ft\.|feet)/.exec(desc);
  if (m) {
    const n = Number(m[1]);
    return n <= 5 ? 2 : n <= 10 ? 3 : n <= 20 ? 4 : n <= 30 ? 6 : 8;
  }
  if (/[Ee]ach creature in (?:the|that|its)\b[^.]{0,30}?(?:area|space|cloud|line|cone)/.test(desc)) return 2;
  return 1;
}

function parseSave(name: string, raw: RawAction, warn: (w: string) => void): Parsed<SaveAction> | null {
  const desc = flat(raw.desc);
  const sv = SAVE_RE.exec(desc);
  if (!sv) return null;
  const sents = sentences(desc);
  const at = sents.findIndex((s) => SAVE_RE.test(s));
  const tail = desc.slice(sv.index);

  let damage: DamagePart[] = [];
  let half = false;
  const halved = /taking (.+?) on a failed save,? or half as much(?: damage)? on a successful one/.exec(tail);
  if (halved) {
    damage = damageIn(halved[1]);
    half = true;
  } else {
    // Whichever phrasing comes first in the text and actually names an amount.
    const takes = [
      /saving throw or take (.+?damage)/.exec(tail),
      /[Oo]n a fail(?:ed save|ure), (?:a|the|each) (?:creature|target) takes (.+?damage)/.exec(tail),
    ]
      .filter((m): m is RegExpExecArray => !!m)
      .sort((a, b) => a.index - b.index);
    for (const take of takes) {
      damage = damageIn(take[1]);
      if (damage.length) break;
    }
    if (damage.length) half = /half as much|takes half the/.test(tail);
  }

  const here = `${sents[at] ?? ''} ${sents[at + 1] ?? ''}`;
  const c = COND_RE.exec(here.slice(Math.max(0, here.search(SAVE_RE))));
  const condition = c ? conditionFrom(c[1] as ConditionId, tail) : null;

  if (!damage.length && !condition) return { notes: [`${name}: ${clip(desc)}`], asides: [] };

  const dc = Number(sv[1]);
  if (raw.dc && raw.dc.dc_value !== dc) warn(`${name}: wording says DC ${dc}, dataset field says ${raw.dc.dc_value}`);

  const action: SaveAction = {
    kind: 'save',
    name,
    ability: ABILITY_BY_NAME[sv[2]],
    dc,
    damage,
    half,
    targets: areaTargets(desc),
  };
  if (condition) action.condition = condition;
  if (IMMUNE_AFTER_RE.test(desc)) action.immuneOnSave = true;

  // Whatever comes after the save sentence and is not the repeat or immunity clause is extra.
  const extra = sents
    .slice(at + 1)
    .filter((s) => !REPEAT_RE.test(s) && !IMMUNE_AFTER_RE.test(s) && !/^(?:On a success|If a creature's saving throw is successful)/.test(s));
  const leftover = condition && c && extra.length && COND_RE.test(extra[0]) ? extra.slice(1) : extra;
  const notes = leftover.length ? [`${name}: ${clip(leftover.join(' '))}`] : [];
  return { action, notes, asides: [] };
}

/** "(Recharge 5-6)", "(3/Day)", "(Recharges after a Short or Long Rest)" */
function usageOf(raw: RawAction): { recharge?: number; uses?: number } {
  const r = /\(Recharge (\d)(?:\s*[-–]\s*\d)?\)/.exec(raw.name);
  if (r) return { recharge: Number(r[1]) };
  const d = /\((\d+)\/Day\)/i.exec(raw.name);
  if (d) return { uses: Number(d[1]) };
  if (/\(Recharges? after a (?:Short or Long|Long) Rest\)/i.test(raw.name)) return { uses: 1 };
  if (raw.usage?.type === 'recharge on roll' && raw.usage.min_value) return { recharge: raw.usage.min_value };
  if (raw.usage?.type === 'per day' && raw.usage.times) return { uses: raw.usage.times };
  if (raw.usage?.type === 'recharge after rest') return { uses: 1 };
  return {};
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
};

/** Rough worth of an action, only for choosing between "either / or" multiattack options. */
function worth(a: Action): number {
  const sum = (parts: DamagePart[]): number => parts.reduce((t, p) => t + average(p.dice), 0);
  if (a.kind === 'attack') {
    const rider = a.rider?.damage ? sum(a.rider.damage) * 0.5 : 0;
    return (a.count ?? 1) * (0.5 + 0.03 * a.toHit) * (sum(a.damage) + rider);
  }
  if (a.kind === 'save') return 0.6 * sum(a.damage) * Math.min(a.targets, 2) + (a.condition ? 3 : 0);
  return 0;
}

/** Traits that change nothing in a straight fight: senses, breathing, ways of moving, disguises. */
const ASIDE_RE =
  /^(Keen |Amphibious|Limited Amphibiousness|Hold Breath|Water Breathing|Illumination|Mimicry|Speak with|Telepathic Bond|Limited Telepathy|Wakeful|Web Sense|Web Walker|Spider Climb|Ice Walk|Standing Leap|Running Leap|Echolocation|Blind Senses|Devil's Sight|Earth Glide|Tunneler|Inscrutable|Siege Monster|Immutable Form|Labyrinthine Recall|Shapechanger|False Appearance|Stone Camouflage|Underwater Camouflage|Snow Camouflage|Swarm$|Beast of Burden|Hover)/;

const DAMAGE_SET = new Set<string>(DAMAGE_TYPES);

/* ------------------------------------------------------------------ */
/* One monster                                                         */
/* ------------------------------------------------------------------ */

export function convertMonster(raw: RawMonster, warnings: string[] = []): MonsterDef {
  const warn = (w: string): void => {
    warnings.push(`${raw.name} — ${w}`);
  };
  const unmodeled: string[] = [];
  const asides: string[] = [];
  const traits: Traits = {};
  const actions: Action[] = [];

  const abilities: Record<AbilityKey, number> = {
    str: raw.strength,
    dex: raw.dexterity,
    con: raw.constitution,
    int: raw.intelligence,
    wis: raw.wisdom,
    cha: raw.charisma,
  };
  const saves = {} as Record<AbilityKey, number>;
  for (const k of ABILITY_KEYS) saves[k] = mod(abilities[k]);
  for (const p of raw.proficiencies) {
    const m = /^saving-throw-(\w+)$/.exec(p.proficiency.index);
    if (m && (ABILITY_KEYS as string[]).includes(m[1])) saves[m[1] as AbilityKey] = p.value;
  }

  /* Armor class: the stat block's best listed figure. "11 while prone" is not one. */
  const acs = raw.armor_class.filter((a) => a.type !== 'condition');
  const ac = Math.max(...acs.map((a) => a.value));
  const viaSpell = acs.find((a) => a.type === 'spell' && a.value === ac);
  if (viaSpell) unmodeled.push(`AC ${ac} assumes ${viaSpell.spell?.name.toLowerCase() ?? 'its spell'} is already cast; ${acs[0].value} without it`);

  /* Damage and condition defenses */
  const resist: DamageType[] = [];
  const immune: DamageType[] = [];
  const vulnerable: DamageType[] = [];
  let nonmagicalPhysical: 'resist' | 'immune' | undefined;
  const sortDefense = (list: string[], into: DamageType[], level: 'resist' | 'immune' | 'vulnerable'): void => {
    for (const entry of list) {
      if (DAMAGE_SET.has(entry)) {
        into.push(entry as DamageType);
      } else if (level !== 'vulnerable' && /^bludgeoning, piercing, and slashing from nonmagical/.test(entry)) {
        if (nonmagicalPhysical !== 'immune') nonmagicalPhysical = level;
        const but = /that aren't (\w+)/.exec(entry);
        if (but) unmodeled.push(`${but[1][0].toUpperCase()}${but[1].slice(1)} weapons get past its ${level === 'immune' ? 'immunity' : 'resistance'} to weapon damage, like magic ones`);
      } else {
        unmodeled.push(`${level === 'vulnerable' ? 'Vulnerable to' : level === 'immune' ? 'Immune to' : 'Resists'} ${entry}`);
      }
    }
  };
  sortDefense(raw.damage_vulnerabilities, vulnerable, 'vulnerable');
  sortDefense(raw.damage_resistances, resist, 'resist');
  sortDefense(raw.damage_immunities, immune, 'immune');
  const conditionImmune = [...new Set(raw.condition_immunities.map((c) => c.index as ConditionId))].filter((c) =>
    CONDITION_IDS.includes(c),
  );

  /* Traits */
  let magicWeapons = false;
  let spellcasting: { raw: RawSpellcasting; desc: string; innate: boolean } | null = null;
  let oncePerTurnDice: string | null = null;
  for (const t of raw.special_abilities ?? []) {
    const name = baseName(t.name);
    const desc = flat(t.desc);
    if (t.spellcasting) {
      if (spellcasting) warn(`second spellcasting trait "${t.name}" ignored`);
      else spellcasting = { raw: t.spellcasting, desc, innate: /^Innate/.test(name) };
      continue;
    }
    if (/weapon attacks are magical/.test(desc)) magicWeapons = true;
    if (name === 'Pack Tactics') traits.packTactics = true;
    else if (name === 'Magic Resistance') traits.magicResistance = true;
    else if (name === 'Undead Fortitude') traits.undeadFortitude = true;
    else if (name === 'Reckless') traits.reckless = true;
    else if (name === 'Legendary Resistance') {
      traits.legendaryResistance = Number(/\((\d+)\/Day\)/i.exec(t.name)?.[1] ?? t.usage?.times ?? 3);
    } else if (name === 'Regeneration') {
      const amount = /regains (\d+) hit points at the start of its turn/.exec(desc);
      if (amount) {
        const stop = /If the [^.]*? takes ([^.]*?) damage[^.]*, this trait doesn't function/.exec(desc);
        const stoppedBy = stop ? DAMAGE_TYPES.filter((d) => new RegExp(`\\b${d}\\b`).test(stop[1])) : [];
        traits.regeneration = { amount: Number(amount[1]), stoppedBy };
        if (/sunlight|running water|holy water/.test(desc)) unmodeled.push(`${t.name}: ${clip(desc)}`);
      } else {
        unmodeled.push(`${t.name}: ${clip(desc)}`);
      }
    } else if (name === 'Sneak Attack' || name === 'Martial Advantage') {
      const extra = /extra \d+ \((\d+d\d+)\) damage/.exec(desc);
      if (extra) oncePerTurnDice = extra[1];
      else unmodeled.push(`${t.name}: ${clip(desc)}`);
    } else if (/\(included in the attack\)/.test(desc) || /weapon attacks are magical/.test(desc)) {
      // already inside the attack figures
    } else if (ASIDE_RE.test(name)) {
      asides.push(`${t.name}: ${clip(desc)}`);
    } else {
      unmodeled.push(`${t.name}: ${clip(desc)}`);
    }
  }

  /* Actions */
  const taken = new Set<string>();
  const unique = (name: string): string => {
    let n = name;
    for (let i = 2; taken.has(n); i++) n = `${name} ${i}`;
    taken.add(n);
    return n;
  };
  const absorb = (p: Parsed<Action>, usage: { recharge?: number; uses?: number }): Action | undefined => {
    unmodeled.push(...p.notes);
    asides.push(...p.asides);
    if (!p.action) return undefined;
    if (usage.recharge) p.action.recharge = usage.recharge;
    if (usage.uses) p.action.uses = usage.uses;
    if (magicWeapons && p.action.kind === 'attack') p.action.magical = true;
    actions.push(p.action);
    return p.action;
  };

  let multiRaw: RawAction | null = null;
  for (const a of raw.actions ?? []) {
    if (a.name === 'Multiattack') {
      multiRaw = a;
      continue;
    }
    const usage = usageOf(a);
    const desc = flat(a.desc);

    // A metallic dragon's "Breath Weapons" holds two breaths on one recharge. Only the damaging one is played.
    if (/uses one of the following breath weapons/.test(desc)) {
      const pieces = desc.split(/(?<=[.:] )(?=[A-Z][a-z]+ Breath\. )/).slice(1);
      let played = false;
      for (const piece of pieces) {
        const label = /^([A-Z][a-z]+ Breath)\. /.exec(piece);
        if (!label) continue;
        const sub: RawAction = { name: label[1], desc: piece.slice(label[0].length) };
        const p = played ? null : parseSave(unique(label[1]), sub, warn);
        if (p?.action && p.action.damage.length) {
          absorb(p, usage);
          played = true;
        } else {
          if (p?.action) taken.delete(p.action.name);
          unmodeled.push(`${label[1]} (shares the recharge): ${clip(sub.desc)}`);
        }
      }
      if (!played) warn('no damaging breath found in Breath Weapons');
      continue;
    }

    const name = unique(baseName(a.name) || a.name);
    const parsed = parseAttack(name, a, warn) ?? parseSave(name, a, warn);
    if (parsed) {
      if (!absorb(parsed, usage)) taken.delete(name);
    } else {
      taken.delete(name);
      unmodeled.push(`${a.name}: ${clip(desc)}`);
    }
  }

  const byName = (wanted: string): Action | undefined => {
    const w = baseName(wanted).toLowerCase();
    const norm = (s: string): string => s.toLowerCase().replace(/s$/, '');
    return (
      actions.find((a) => a.name.toLowerCase() === w) ??
      actions.find((a) => norm(a.name) === norm(w)) ??
      actions.find((a) => norm(a.name).endsWith(` ${norm(w)}`) || norm(w).endsWith(` ${norm(a.name)}`))
    );
  };

  /* Multiattack */
  if (multiRaw) {
    const fix = STEP_FIX[raw.index] ?? {};
    const heads = /has (\w+) heads/.exec(flat((raw.special_abilities ?? []).map((s) => s.desc).join(' ')));
    const countOf = (c: number | string): number => {
      if (typeof c === 'number') return c;
      if (/^\d+$/.test(c)) return Number(c);
      if (/^\d+d\d+$/.test(c)) return Math.floor(average(c));
      if (/heads/i.test(c) && heads) return NUMBER_WORDS[heads[1]] ?? 1;
      return 1;
    };
    const build = (steps: RawStep[]): { steps: MultiAction['steps']; value: number; skipped: string[] } => {
      const out: MultiAction['steps'] = [];
      const skipped: string[] = [];
      let value = 0;
      for (const s of steps) {
        const count = fix[s.action_name] ?? countOf(s.count);
        if (count <= 0) continue;
        const a = byName(s.action_name);
        // A step that runs out (recharge, per day) would be free every round inside a multiattack.
        if (!a || a.kind === 'multi' || a.recharge || a.uses) {
          skipped.push(s.action_name);
          continue;
        }
        const same = out.find((o) => o.use === a.name);
        if (same) same.count += count;
        else out.push({ use: a.name, count });
        value += count * worth(a);
      }
      return { steps: out, value, skipped };
    };
    const options: RawStep[][] = multiRaw.actions
      ? [multiRaw.actions]
      : (multiRaw.action_options?.from.options ?? []).map((o) =>
          o.option_type === 'multiple' ? (o.items ?? []) : [{ action_name: o.action_name ?? '', count: o.count ?? 1 }],
        );
    // The first option listed is the creature's usual routine; another only wins if it is clearly stronger.
    let best: ReturnType<typeof build> | null = null;
    for (const o of options) {
      const b = build(o);
      if (b.steps.length && (!best || b.value > best.value * 1.1)) best = b;
    }
    const text = flat(multiRaw.desc);
    if (best) {
      actions.unshift({ kind: 'multi', name: 'Multiattack', steps: best.steps });
      const says = best.steps.map((s) => `${s.use} ×${s.count}`).join(', ');
      if (options.length > 1 || best.skipped.length || typeof multiRaw.actions?.[0]?.count === 'string') {
        unmodeled.push(`Multiattack is played as ${says}. The full wording: ${clip(text, 220)}`);
      }
    } else {
      unmodeled.push(`Multiattack: ${clip(text)}`);
    }
  }

  /* Spells */
  let slots: number[] | undefined;
  const cantrips: Action[] = [];
  if (spellcasting) {
    const sc = spellcasting.raw;
    const stated = /\+(\d+) to hit with spell attacks/.exec(spellcasting.desc);
    const ability = (sc.ability?.index ?? 'int') as AbilityKey;
    const dcStated = /spell save DC (\d+)/.exec(spellcasting.desc);
    const ctx: SpellContext = {
      dc: Number(dcStated?.[1] ?? sc.dc ?? 8 + raw.proficiency_bonus + mod(abilities[ability])),
      toHit: Number(stated?.[1] ?? raw.proficiency_bonus + mod(abilities[ability])),
      casterLevel: sc.level ?? Math.max(1, Math.round(raw.challenge_rating)),
    };
    if (!spellcasting.innate && sc.slots) {
      slots = [0];
      for (let l = 1; l <= 9; l++) slots[l] = sc.slots[String(l)] ?? 0;
      while (slots.length > 1 && slots[slots.length - 1] === 0) slots.pop();
    }
    const skipped: string[] = [];
    for (const s of sc.spells) {
      const a = spellAction(s.name, ctx);
      if (!a || taken.has(a.name)) {
        skipped.push(s.name);
        continue;
      }
      taken.add(a.name);
      if (spellcasting.innate || !sc.slots) {
        if (s.usage?.type === 'per day' && s.usage.times) a.uses = s.usage.times;
      } else if (s.level > 0) {
        a.slot = s.level;
      }
      if (s.level === 0) cantrips.push(a);
      actions.push(a);
    }
    if (skipped.length) {
      unmodeled.push(`${spellcasting.innate ? 'Innate spells' : 'Spells'} not played: ${skipped.join(', ')}`);
    }
  }

  /* Once-per-turn extra damage takes the type of the first weapon attack. */
  if (oncePerTurnDice) {
    const weapon = actions.find((a): a is AttackAction => a.kind === 'attack' && !a.spell);
    if (weapon) traits.oncePerTurn = [{ dice: oncePerTurnDice, type: weapon.damage[0].type }];
  }

  /* Legendary actions */
  let legendary: MonsterDef['legendary'];
  const legendaryRaw = raw.legendary_actions ?? [];
  if (legendaryRaw.length) {
    const options: { use: string; cost: number }[] = [];
    for (const l of legendaryRaw) {
      const cost = Number(/\(Costs (\d+) Actions\)/.exec(l.name)?.[1] ?? 1);
      const desc = flat(l.desc);
      const label = baseName(l.name);
      const named =
        /attack with its ([\w' -]+?)(?: or |\.|,|$)/.exec(desc) ??
        /makes (?:a|an|one) ([\w' -]+?) attack\b/.exec(desc) ??
        /makes one ([\w' -]+?)\./.exec(desc) ??
        /uses (?:its )?([\w' -]+?)(?:\.| or |$)/.exec(desc);
      let target = named ? byName(named[1]) : undefined;
      if (!target && /casts a cantrip/.test(desc)) target = cantrips[0];
      if (target) {
        options.push({ use: target.name, cost });
        continue;
      }
      if (SAVE_RE.test(desc)) {
        const p = parseSave(unique(label), l, warn);
        if (p?.action) {
          p.action.timing = 'legendary';
          actions.push(p.action);
          unmodeled.push(...p.notes);
          options.push({ use: p.action.name, cost });
          continue;
        }
        taken.delete(label);
      }
      unmodeled.push(`Legendary action, ${l.name}: ${clip(desc)}`);
    }
    if (options.length) legendary = { perRound: 3, options };
  }

  for (const r of raw.reactions ?? []) unmodeled.push(`Reaction, ${r.name}: ${clip(flat(r.desc))}`);

  /* Where it stands */
  const strikes = actions.filter((a): a is AttackAction => a.kind === 'attack' && a.timing !== 'legendary' && !a.spell);
  const slotSpells = actions.filter((a) => a.spell && a.slot).length;
  const front = slotSpells >= 2 && !multiRaw ? false : strikes.length === 0 || strikes.some((a) => a.melee);

  const speed = Object.entries(raw.speed)
    .map(([k, v]) => (k === 'walk' ? String(v) : k === 'hover' ? '' : `${k} ${v}`))
    .filter(Boolean)
    .join(', ')
    .concat(raw.speed.hover ? ' (hover)' : '');

  /* Two checks the SRD's own rules allow: hit points follow from hit dice and Constitution, XP from CR. */
  const roll = /^(\d+)d\d+(?:([+-])(\d+))?$/.exec(raw.hit_points_roll);
  if (roll) {
    const bonus = roll[3] ? Number(roll[3]) * (roll[2] === '-' ? -1 : 1) : 0;
    const expected = Number(roll[1]) * mod(abilities.con);
    if (bonus !== expected) {
      warn(`hit points ${raw.hit_points} (${raw.hit_points_roll}) do not follow from Constitution ${abilities.con}, which gives ${expected >= 0 ? '+' : ''}${expected}; kept as the source has it`);
    }
  }
  let xp = raw.xp;
  if (raw.challenge_rating > 0 && xpForCr(raw.challenge_rating) !== raw.xp) {
    xp = xpForCr(raw.challenge_rating);
    warn(`dataset lists ${raw.xp} XP for CR ${raw.challenge_rating}; the CR table gives ${xp}, which is used`);
  }

  parseDice(raw.hit_points_roll);
  const def: MonsterDef = {
    id: raw.index,
    name: raw.name,
    side: 'monster',
    cr: raw.challenge_rating,
    xp,
    size: raw.size,
    type: raw.subtype ? `${raw.type} (${raw.subtype})` : raw.type,
    speed,
    ac,
    hp: raw.hit_points,
    hpDice: raw.hit_points_roll,
    abilities,
    saves,
    initBonus: mod(abilities.dex),
    front,
    resist,
    immune,
    vulnerable,
    conditionImmune,
    traits,
    actions,
    unmodeled,
    auto: true,
  };
  if (nonmagicalPhysical) def.nonmagicalPhysical = nonmagicalPhysical;
  if (legendary) def.legendary = legendary;
  if (slots && slots.length > 1) def.slots = slots;
  if (asides.length) def.asides = asides;
  return def;
}

export function convertAll(raw: RawMonster[]): Converted {
  const warnings: string[] = [];
  const monsters = raw.map((m) => convertMonster(m, warnings));
  return { monsters, warnings };
}
