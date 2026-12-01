import { mod, profByLevel } from '../engine/rules';
import {
  ABILITY_KEYS,
  type AbilityKey,
  type Action,
  type BuffAction,
  type ClassId,
  type HealAction,
  type PartyCondition,
  type PcDef,
  type PcSpec,
  type Traits,
} from '../engine/types';
import { atk, dmg, save } from './build';

interface ClassInfo {
  label: string;
  hitDie: number;
  main: AbilityKey;
  /** gets the ability increases at 12 and 16 */
  second: AbilityKey;
  saves: AbilityKey[];
  /** Str, Dex, Con, Int, Wis, Cha at level 1 */
  base: [number, number, number, number, number, number];
  front: boolean;
  casting: 'full' | 'half' | 'pact' | 'none';
  /** the build the simulator assumes, in a line */
  build: string;
}

export const CLASSES: Record<ClassId, ClassInfo> = {
  barbarian: {
    label: 'Barbarian',
    hitDie: 12,
    main: 'str',
    second: 'con',
    saves: ['str', 'con'],
    base: [16, 14, 16, 8, 12, 10],
    front: true,
    casting: 'none',
    build: 'Greataxe, rages every fight, always attacks recklessly',
  },
  bard: {
    label: 'Bard',
    hitDie: 8,
    main: 'cha',
    second: 'con',
    saves: ['dex', 'cha'],
    base: [8, 14, 14, 10, 12, 16],
    front: false,
    casting: 'full',
    build: 'Damage spells and Healing Word; no control magic',
  },
  cleric: {
    label: 'Cleric',
    hitDie: 8,
    main: 'wis',
    second: 'con',
    saves: ['wis', 'cha'],
    base: [14, 10, 14, 10, 16, 12],
    front: true,
    casting: 'full',
    build: 'Heavy armor and shield, Spirit Guardians, Spiritual Weapon, Healing Word',
  },
  druid: {
    label: 'Druid',
    hitDie: 8,
    main: 'wis',
    second: 'con',
    saves: ['int', 'wis'],
    base: [8, 14, 14, 12, 16, 10],
    front: false,
    casting: 'full',
    build: 'Spellcaster; Moonbeam, Call Lightning, Healing Word. No Wild Shape',
  },
  fighter: {
    label: 'Fighter',
    hitDie: 10,
    main: 'str',
    second: 'con',
    saves: ['str', 'con'],
    base: [16, 13, 14, 10, 12, 8],
    front: true,
    casting: 'none',
    build: 'Greatsword Champion, Action Surge on the first turn',
  },
  monk: {
    label: 'Monk',
    hitDie: 8,
    main: 'dex',
    second: 'wis',
    saves: ['str', 'dex'],
    base: [10, 16, 14, 10, 15, 8],
    front: true,
    casting: 'none',
    build: 'Flurry of Blows and Stunning Strike while ki lasts',
  },
  paladin: {
    label: 'Paladin',
    hitDie: 10,
    main: 'str',
    second: 'cha',
    saves: ['wis', 'cha'],
    base: [16, 10, 14, 8, 10, 14],
    front: true,
    casting: 'half',
    build: 'Longsword and shield, smites on every hit until the slots run out',
  },
  ranger: {
    label: 'Ranger',
    hitDie: 10,
    main: 'dex',
    second: 'wis',
    saves: ['str', 'dex'],
    base: [10, 16, 14, 10, 14, 8],
    front: false,
    casting: 'half',
    build: "Longbow Hunter with Hunter's Mark",
  },
  rogue: {
    label: 'Rogue',
    hitDie: 8,
    main: 'dex',
    second: 'con',
    saves: ['dex', 'int'],
    base: [8, 16, 14, 12, 12, 10],
    front: false,
    casting: 'none',
    build: 'Rapier, Sneak Attack whenever an ally is up',
  },
  sorcerer: {
    label: 'Sorcerer',
    hitDie: 6,
    main: 'cha',
    second: 'con',
    saves: ['con', 'cha'],
    base: [8, 14, 14, 10, 12, 16],
    front: false,
    casting: 'full',
    build: 'Draconic blaster with Shield; no Metamagic',
  },
  warlock: {
    label: 'Warlock',
    hitDie: 8,
    main: 'cha',
    second: 'con',
    saves: ['wis', 'cha'],
    base: [8, 14, 14, 10, 12, 16],
    front: false,
    casting: 'pact',
    build: 'Fiend patron: Eldritch Blast with Agonizing Blast, Hex, Fireball',
  },
  wizard: {
    label: 'Wizard',
    hitDie: 6,
    main: 'int',
    second: 'con',
    saves: ['int', 'wis'],
    base: [8, 14, 14, 16, 12, 10],
    front: false,
    casting: 'full',
    build: 'Blaster with Mage Armor and Shield',
  },
};

const FULL_SLOTS: number[][] = [
  [],
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Slots indexed by spell level, index 0 unused. */
function slotsFor(casting: ClassInfo['casting'], level: number): number[] {
  if (casting === 'none') return [];
  if (casting === 'full') return [0, ...FULL_SLOTS[level]];
  if (casting === 'half') return level < 2 ? [] : [0, ...FULL_SLOTS[Math.ceil(level / 2)]];
  const count = level >= 17 ? 4 : level >= 11 ? 3 : level >= 2 ? 2 : 1;
  const out = new Array<number>(pactLevel(level) + 1).fill(0);
  out[pactLevel(level)] = count;
  return out;
}

const pactLevel = (level: number): number => Math.min(5, Math.ceil(level / 2));
const cantripDice = (level: number): number => (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1);

type Mods = Record<AbilityKey, number>;

interface Kit {
  actions: Action[];
  traits: Traits;
  resources?: Record<string, number>;
  unmodeled: string[];
}

const spellAtk = (name: string, toHit: number, damage: string, count?: number) =>
  atk(name, toHit, damage, { ranged: true, spell: true, count });

const blast = (name: string, slot: number, ability: AbilityKey, dc: number, damage: string, targets: number) => ({
  ...save(name, ability, dc, damage, targets, { spell: true }),
  slot,
});

const healingWord = (bonus: number): HealAction => ({
  kind: 'heal',
  name: 'Healing Word',
  timing: 'bonus',
  slot: 1,
  spell: true,
  dice: `1d4+${bonus}`,
  target: 'downed-ally',
});

function blasterSpells(L: number, dc: number, hit: number): Action[] {
  const c = cantripDice(L);
  const a: Action[] = [
    spellAtk('Fire Bolt', hit, `${c}d10 fire`),
    { ...atk('Magic Missile', 0, '1d4+1 force', { ranged: true, spell: true, autoHit: true, count: 3 }), slot: 1 },
    blast('Burning Hands', 1, 'dex', dc, '3d6 fire', 2),
  ];
  if (L >= 3) a.push({ ...spellAtk('Scorching Ray', hit, '2d6 fire', 3), slot: 2 });
  if (L >= 5) a.push(blast('Fireball', 3, 'dex', dc, '8d6 fire', 4));
  if (L >= 7) a.push(blast('Fireball (4th level)', 4, 'dex', dc, '9d6 fire', 4));
  if (L >= 9) a.push(blast('Cone of Cold', 5, 'con', dc, '8d8 cold', 6));
  if (L >= 11) a.push(blast('Chain Lightning', 6, 'dex', dc, '10d8 lightning', 4));
  if (L >= 13) a.push(blast('Delayed Blast Fireball', 7, 'dex', dc, '12d6 fire', 4));
  if (L >= 15) a.push(blast('Sunburst', 8, 'con', dc, '12d6 radiant', 8));
  if (L >= 17) a.push(blast('Meteor Swarm', 9, 'dex', dc, '20d6 fire + 20d6 bludgeoning', 8));
  return a;
}

function kit(klass: ClassId, L: number, m: Mods, prof: number): Kit {
  const magical = L >= 5;
  // Typical magic weapon for the level: +1 from 5, +2 from 11, +3 from 17.
  const gear = L >= 17 ? 3 : L >= 11 ? 2 : L >= 5 ? 1 : 0;
  const swings = L >= 5 ? 2 : 1;
  const c = cantripDice(L);

  switch (klass) {
    case 'barbarian': {
      const rage = L >= 16 ? 4 : L >= 9 ? 3 : 2;
      const rageBuff: BuffAction = {
        kind: 'buff',
        name: 'Rage',
        timing: 'bonus',
        uses: 1,
        buff: { perHit: dmg(`${rage} slashing`), appliesTo: 'melee', resistPhysical: true },
      };
      return {
        actions: [atk('Greataxe', prof + m.str + gear, `1d12+${m.str + gear} slashing`, { count: swings, magical }), rageBuff],
        traits: { reckless: L >= 2 },
        unmodeled: ['Brutal Critical', 'Danger Sense', 'Primal Path features'],
      };
    }
    case 'fighter': {
      const count = L >= 20 ? 4 : L >= 11 ? 3 : swings;
      const secondWind: HealAction = {
        kind: 'heal',
        name: 'Second Wind',
        timing: 'bonus',
        uses: 1,
        dice: `1d10+${L}`,
        target: 'self-bloodied',
      };
      const traits: Traits = {};
      if (L >= 2) traits.actionSurge = L >= 17 ? 2 : 1;
      if (L >= 3) traits.critRange = L >= 15 ? 18 : 19;
      return {
        actions: [atk('Greatsword', prof + m.str + gear, `2d6+${m.str + gear} slashing`, { count, magical }), secondWind],
        traits,
        unmodeled: ['Great Weapon Fighting rerolls', 'Indomitable'],
      };
    }
    case 'rogue':
      return {
        actions: [atk('Rapier', prof + m.dex + gear, `1d8+${m.dex + gear} piercing`, { magical })],
        traits: {
          oncePerTurn: dmg(`${Math.ceil(L / 2)}d6 piercing`),
          uncannyDodge: L >= 5,
          evasion: L >= 7,
        },
        unmodeled: ['Cunning Action', 'hiding for advantage', 'archetype features'],
      };
    case 'monk': {
      const ma = L >= 17 ? 10 : L >= 11 ? 8 : L >= 5 ? 6 : 4;
      const hit = prof + m.dex;
      const ki = L >= 6;
      const actions: Action[] = [
        atk('Quarterstaff', hit, `1d${Math.max(8, ma)}+${m.dex} bludgeoning`, { count: swings, magical: ki }),
        { ...atk('Martial Arts', hit, `1d${ma}+${m.dex} bludgeoning`, { magical: ki }), timing: 'bonus' },
      ];
      if (L >= 2) {
        actions.push({
          ...atk('Flurry of Blows', hit, `1d${ma}+${m.dex} bludgeoning`, { count: 2, magical: ki }),
          timing: 'bonus',
          resource: { key: 'ki', amount: 1 },
        });
      }
      const traits: Traits = { evasion: L >= 7 };
      if (L >= 5) traits.stunningStrike = 8 + prof + m.wis;
      return {
        actions,
        traits,
        resources: { ki: L >= 2 ? L : 0 },
        unmodeled: ['Deflect Missiles', 'Patient Defense', 'tradition features'],
      };
    }
    case 'paladin': {
      const flat = m.str + gear + (L >= 2 ? 2 : 0);
      const damage = `1d8+${flat} slashing${L >= 11 ? ' + 1d8 radiant' : ''}`;
      const layOnHands: HealAction = {
        kind: 'heal',
        name: 'Lay on Hands',
        uses: Math.max(1, Math.floor(L / 2)),
        dice: String(Math.min(10, L * 5)),
        target: 'downed-ally',
      };
      const traits: Traits = { divineSmite: L >= 2 };
      if (L >= 6) traits.auraOfProtection = Math.max(1, m.cha);
      if (L >= 10) traits.auraOfCourage = true;
      return {
        actions: [atk('Longsword', prof + m.str + gear, damage, { count: swings, magical }), layOnHands],
        traits,
        unmodeled: ['Bless and other concentration spells', 'Channel Divinity', 'oath features'],
      };
    }
    case 'ranger': {
      const hit = prof + m.dex + gear + (L >= 2 ? 2 : 0);
      const actions: Action[] = [
        atk('Longbow', hit, `1d8+${m.dex + gear} piercing`, { ranged: true, count: swings, magical }),
      ];
      if (L >= 2) {
        actions.push({
          kind: 'buff',
          name: "Hunter's Mark",
          timing: 'bonus',
          slot: 1,
          spell: true,
          concentration: true,
          buff: { perHit: dmg('1d6 piercing'), appliesTo: 'weapon' },
        });
      }
      const traits: Traits = {};
      if (L >= 3) traits.oncePerTurn = dmg('1d8 piercing');
      return { actions, traits, unmodeled: ['Volley and other area attacks', 'spells beyond Hunter’s Mark'] };
    }
    case 'cleric': {
      const dc = 8 + prof + m.wis;
      const hit = prof + m.wis;
      const actions: Action[] = [
        save('Sacred Flame', 'dex', dc, `${c}d8 radiant`, 1, { half: false, spell: true }),
        { ...spellAtk('Guiding Bolt', hit, '4d6 radiant'), slot: 1 },
        healingWord(m.wis),
      ];
      if (L >= 3) {
        actions.push({
          ...atk('Spiritual Weapon', hit, `1d8+${m.wis} force`, { spell: true }),
          timing: 'bonus',
          slot: 2,
          payOnce: true,
        });
      }
      if (L >= 5) {
        actions.push({
          kind: 'buff',
          name: 'Spirit Guardians',
          slot: 3,
          spell: true,
          concentration: true,
          buff: { aura: { ability: 'wis', dc, damage: dmg('3d8 radiant'), half: true, targets: 3 } },
        });
      }
      if (L >= 9) actions.push(blast('Flame Strike', 5, 'dex', dc, '4d6 fire + 4d6 radiant', 2));
      if (L >= 11) actions.push(blast('Harm', 6, 'con', dc, '14d6 necrotic', 1));
      if (L >= 13) actions.push(blast('Fire Storm', 7, 'dex', dc, '7d10 fire', 4));
      return { actions, traits: {}, unmodeled: ['Bless', 'Channel Divinity', 'healing beyond Healing Word', 'domain features'] };
    }
    case 'druid': {
      const dc = 8 + prof + m.wis;
      const hit = prof + m.wis;
      const actions: Action[] = [
        spellAtk('Produce Flame', hit, `${c}d8 fire`),
        blast('Thunderwave', 1, 'con', dc, '2d8 thunder', 2),
        healingWord(m.wis),
      ];
      if (L >= 3) {
        actions.push({
          kind: 'buff',
          name: 'Moonbeam',
          slot: 2,
          spell: true,
          concentration: true,
          buff: { aura: { ability: 'con', dc, damage: dmg('2d10 radiant'), half: true, targets: 1 } },
        });
      }
      if (L >= 5) {
        actions.push({
          kind: 'buff',
          name: 'Call Lightning',
          slot: 3,
          spell: true,
          concentration: true,
          buff: { grants: save('Call Lightning bolt', 'dex', dc, '3d10 lightning', 1, { spell: true }) },
        });
      }
      if (L >= 7) actions.push(blast('Ice Storm', 4, 'dex', dc, '2d8 bludgeoning + 4d6 cold', 4));
      if (L >= 9) {
        actions.push({
          kind: 'buff',
          name: 'Insect Plague',
          slot: 5,
          spell: true,
          concentration: true,
          buff: { aura: { ability: 'con', dc, damage: dmg('4d10 piercing'), half: true, targets: 4 } },
        });
      }
      if (L >= 11) {
        actions.push({
          kind: 'buff',
          name: 'Sunbeam',
          slot: 6,
          spell: true,
          concentration: true,
          buff: { grants: save('Sunbeam ray', 'con', dc, '6d8 radiant', 2, { spell: true }) },
        });
      }
      if (L >= 13) actions.push(blast('Fire Storm', 7, 'dex', dc, '7d10 fire', 4));
      if (L >= 15) actions.push(blast('Sunburst', 8, 'con', dc, '12d6 radiant', 8));
      return { actions, traits: {}, unmodeled: ['Wild Shape (a Moon druid is much tougher than shown)', 'control spells'] };
    }
    case 'wizard':
      return {
        actions: blasterSpells(L, 8 + prof + m.int, prof + m.int),
        traits: { shieldSpell: true },
        unmodeled: ['control and defensive spells', 'Arcane Recovery', 'school features'],
      };
    case 'sorcerer':
      return {
        actions: blasterSpells(L, 8 + prof + m.cha, prof + m.cha),
        traits: { shieldSpell: true },
        unmodeled: ['Metamagic', 'sorcery points', 'control spells'],
      };
    case 'warlock': {
      const dc = 8 + prof + m.cha;
      const hit = prof + m.cha;
      const pact = pactLevel(L);
      const eb = `1d10${L >= 2 ? `+${m.cha}` : ''} force`;
      const actions: Action[] = [
        spellAtk('Eldritch Blast', hit, eb, c),
        {
          kind: 'buff',
          name: 'Hex',
          timing: 'bonus',
          slot: 1,
          spell: true,
          concentration: true,
          buff: { perHit: dmg('1d6 necrotic'), appliesTo: 'any' },
        },
      ];
      if (L >= 5) actions.push(blast('Fireball', 3, 'dex', dc, `${8 + (pact - 3)}d6 fire`, 4));
      else actions.push(blast('Burning Hands', 1, 'dex', dc, `${3 + (pact - 1)}d6 fire`, 2));
      return { actions, traits: {}, unmodeled: ['invocations beyond Agonizing Blast', 'Mystic Arcanum', 'pact boon'] };
    }
    case 'bard': {
      const dc = 8 + prof + m.cha;
      const actions: Action[] = [
        save('Vicious Mockery', 'wis', dc, `${c}d4 psychic`, 1, { half: false, spell: true }),
        atk('Light Crossbow', prof + m.dex + gear, `1d8+${m.dex + gear} piercing`, { ranged: true, magical }),
        blast('Dissonant Whispers', 1, 'wis', dc, '3d6 psychic', 1),
        healingWord(m.cha),
      ];
      if (L >= 3) actions.push(blast('Shatter', 2, 'con', dc, '3d8 thunder', 2));
      for (let s = 3; s <= 5 && L >= s * 2 - 1; s++) {
        actions.push(blast(`Shatter (level ${s})`, s, 'con', dc, `${s + 1}d8 thunder`, 2));
      }
      return {
        actions,
        traits: {},
        unmodeled: ['Bardic Inspiration', 'control spells such as Hypnotic Pattern (a bard is worth more than shown)'],
      };
    }
  }
}

function armorClass(klass: ClassId, L: number, m: Mods): number {
  const plate = L >= 5 ? 18 : L >= 3 ? 17 : 16;
  const light = (L >= 4 ? 12 : 11) + m.dex;
  switch (klass) {
    case 'barbarian':
      return 10 + m.dex + m.con;
    case 'monk':
      return 10 + m.dex + m.wis;
    case 'fighter':
      return plate;
    case 'paladin':
      return plate + 2;
    case 'cleric':
      return 18;
    case 'druid':
      return 12 + Math.min(2, m.dex) + 2;
    case 'sorcerer':
      return 13 + m.dex;
    case 'wizard':
      return L >= 3 ? 13 + m.dex : 10 + m.dex;
    default:
      return light;
  }
}

/** What Augury would assume for this class and level, before any overrides. */
export function defaultsFor(klass: ClassId, level: number): { ac: number; hp: number } {
  const d = buildPc({ id: '_', name: '_', klass, level }, 'fresh');
  return { ac: d.ac, hp: d.hp };
}

/** Turn "a level 5 cleric" into a full stat block the simulator can run. */
export function buildPc(spec: PcSpec, condition: PartyCondition = 'fresh'): PcDef {
  const info = CLASSES[spec.klass];
  const L = Math.max(1, Math.min(20, Math.round(spec.level)));
  const prof = profByLevel(L);

  const abilities = {} as Record<AbilityKey, number>;
  const base = spec.scores?.length === 6 && spec.scores.every((n) => Number.isFinite(n)) ? spec.scores : info.base;
  ABILITY_KEYS.forEach((k, i) => (abilities[k] = Math.max(1, Math.min(20, Math.round(base[i])))));
  if (L >= 4) abilities[info.main] += 2;
  if (L >= 8) abilities[info.main] += 2;
  if (L >= 12) abilities[info.second] += 2;
  if (L >= 16) abilities[info.second] += 2;
  for (const k of ABILITY_KEYS) abilities[k] = Math.min(20, abilities[k]);

  const m = {} as Mods;
  const saves = {} as Record<AbilityKey, number>;
  for (const k of ABILITY_KEYS) {
    m[k] = mod(abilities[k]);
    saves[k] = m[k] + (info.saves.includes(k) || (spec.klass === 'monk' && L >= 14) ? prof : 0);
  }

  const perLevel = info.hitDie / 2 + 1 + m.con + (spec.klass === 'sorcerer' ? 1 : 0);
  const derivedHp = info.hitDie + m.con + (spec.klass === 'sorcerer' ? 1 : 0) + (L - 1) * perLevel;
  const hp = Math.max(1, Math.round(spec.hp ?? derivedHp));
  // Typical magic armor, shield or ring for the level.
  const ac = Math.round(spec.ac ?? armorClass(spec.klass, L, m) + (L >= 14 ? 2 : L >= 8 ? 1 : 0));

  const k = kit(spec.klass, L, m, prof);
  let actions = k.actions;
  const traits = { ...k.traits };
  let resources = k.resources ? { ...k.resources } : undefined;
  let slots = slotsFor(info.casting, L);
  // Mage Armor is assumed to be up already, and it cost a slot this morning.
  if (spec.klass === 'wizard' && L >= 3 && slots[1] > 0) slots[1] -= 1;

  let startHp: number | undefined;
  if (condition === 'worn') {
    slots = slots.map((n) => Math.ceil(n * 0.5));
    startHp = Math.max(1, Math.round(hp * 0.75));
  } else if (condition === 'spent') {
    slots = slots.map(() => 0);
    startHp = Math.max(1, Math.round(hp * 0.5));
    actions = actions.filter((a) => a.uses === undefined);
    delete traits.actionSurge;
    if (resources) for (const key of Object.keys(resources)) resources[key] = Math.floor(resources[key] / 4);
  }

  return {
    id: spec.id,
    name: spec.name,
    side: 'pc',
    klass: spec.klass,
    level: L,
    ac,
    hp,
    startHp,
    abilities,
    saves,
    initBonus: m.dex,
    front: info.front,
    resist: [],
    immune: [],
    vulnerable: [],
    conditionImmune: [],
    traits,
    actions,
    slots,
    resources,
    unmodeled: k.unmodeled,
  };
}
