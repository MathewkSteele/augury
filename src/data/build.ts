import { average, parseDice } from '../engine/dice';
import { mod, profByCr, xpForCr } from '../engine/rules';
import {
  ABILITY_KEYS,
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
} from '../engine/types';

/** `'2d10+8 piercing + 2d6 fire'` → damage parts. Dice must be written without inner spaces. */
export function dmg(text: string): DamagePart[] {
  return text.split(/\s+\+\s+/).map((chunk) => {
    const m = /^(\S+)\s+([a-z]+)$/.exec(chunk.trim());
    if (!m) throw new Error(`Bad damage "${text}"`);
    parseDice(m[1]);
    if (!DAMAGE_TYPES.includes(m[2] as DamageType)) throw new Error(`Unknown damage type in "${text}"`);
    return { dice: m[1], type: m[2] as DamageType };
  });
}

interface AtkOpts {
  ranged?: boolean;
  count?: number;
  rider?: Rider;
  magical?: boolean;
  recharge?: number;
  uses?: number;
  spell?: boolean;
  autoHit?: boolean;
  /** only usable as a legendary action (Wing Attack) */
  legendaryOnly?: boolean;
}

/** A weapon or spell attack. Melee unless `ranged`. */
export function atk(name: string, toHit: number, damage: string, o: AtkOpts = {}): AttackAction {
  const a: AttackAction = { kind: 'attack', name, toHit, damage: dmg(damage), melee: !o.ranged };
  if (o.count) a.count = o.count;
  if (o.rider) a.rider = o.rider;
  if (o.magical || o.spell) a.magical = true;
  if (o.recharge) a.recharge = o.recharge;
  if (o.uses) a.uses = o.uses;
  if (o.spell) a.spell = true;
  if (o.autoHit) a.autoHit = true;
  if (o.legendaryOnly) a.timing = 'legendary';
  return a;
}

interface SaveOpts {
  /** default true when there is damage */
  half?: boolean;
  recharge?: number;
  uses?: number;
  condition?: ConditionRider;
  spell?: boolean;
  immuneOnSave?: boolean;
  /** only usable as a legendary action (Wing Attack) */
  legendaryOnly?: boolean;
}

/** A save-or-suffer effect. `damage` may be null for a pure condition. `targets` = how many it catches. */
export function save(
  name: string,
  ability: AbilityKey,
  dc: number,
  damage: string | null,
  targets: number,
  o: SaveOpts = {},
): SaveAction {
  const a: SaveAction = {
    kind: 'save',
    name,
    ability,
    dc,
    damage: damage ? dmg(damage) : [],
    half: o.half ?? !!damage,
    targets,
  };
  if (o.recharge) a.recharge = o.recharge;
  if (o.uses) a.uses = o.uses;
  if (o.condition) a.condition = o.condition;
  if (o.spell) a.spell = true;
  if (o.immuneOnSave) a.immuneOnSave = true;
  if (o.legendaryOnly) a.timing = 'legendary';
  return a;
}

/** `multi(['Bite', 1], ['Claw', 2])` */
export function multi(...steps: [string, number][]): MultiAction {
  return { kind: 'multi', name: 'Multiattack', steps: steps.map(([use, count]) => ({ use, count })) };
}

export interface MonsterInput {
  name: string;
  size: 'Tiny' | 'Small' | 'Medium' | 'Large' | 'Huge' | 'Gargantuan';
  type: string;
  cr: number;
  ac: number;
  /** hit dice, e.g. `2d6` or `19d12+133` */
  hp: string;
  speed: string;
  /** Str, Dex, Con, Int, Wis, Cha */
  abilities: [number, number, number, number, number, number];
  /** saves it is proficient in */
  saveProf?: AbilityKey[];
  resist?: DamageType[];
  immune?: DamageType[];
  vulnerable?: DamageType[];
  nonmagicalPhysical?: 'resist' | 'immune';
  conditionImmune?: ConditionId[];
  traits?: Traits;
  actions: Action[];
  legendary?: { perRound: number; options: { use: string; cost: number }[] };
  /** stays back and shoots or casts */
  backline?: boolean;
  /** features the simulator ignores, in a few plain words each */
  unmodeled?: string[];
}

export const slug = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Build a full monster definition from a compact stat block. Validates as it goes. */
export function mon(m: MonsterInput): MonsterDef {
  const abilities = {} as Record<AbilityKey, number>;
  ABILITY_KEYS.forEach((k, i) => (abilities[k] = m.abilities[i]));
  const prof = profByCr(m.cr);
  const saves = {} as Record<AbilityKey, number>;
  for (const k of ABILITY_KEYS) saves[k] = mod(abilities[k]) + (m.saveProf?.includes(k) ? prof : 0);
  const names = new Set(m.actions.map((a) => a.name));
  for (const a of m.actions) {
    if (a.kind === 'multi') {
      for (const s of a.steps) if (!names.has(s.use)) throw new Error(`${m.name}: Multiattack uses unknown "${s.use}"`);
    }
  }
  for (const o of m.legendary?.options ?? []) {
    if (!names.has(o.use)) throw new Error(`${m.name}: legendary action uses unknown "${o.use}"`);
  }
  return {
    id: slug(m.name),
    name: m.name,
    side: 'monster',
    cr: m.cr,
    xp: xpForCr(m.cr),
    size: m.size,
    type: m.type,
    speed: m.speed,
    ac: m.ac,
    hp: Math.floor(average(m.hp)),
    hpDice: m.hp,
    abilities,
    saves,
    initBonus: mod(abilities.dex),
    front: !m.backline,
    resist: m.resist ?? [],
    immune: m.immune ?? [],
    vulnerable: m.vulnerable ?? [],
    nonmagicalPhysical: m.nonmagicalPhysical,
    conditionImmune: m.conditionImmune ?? [],
    traits: m.traits ?? {},
    actions: m.actions,
    legendary: m.legendary,
    unmodeled: m.unmodeled ?? [],
  };
}
