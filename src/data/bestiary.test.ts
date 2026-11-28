import { describe, expect, it } from 'vitest';
import { parseDice } from '../engine/dice';
import type { Action, DamagePart, MonsterDef } from '../engine/types';
import { BESTIARY } from './bestiary';

function get(id: string): MonsterDef {
  const m = BESTIARY.find((x) => x.id === id);
  if (!m) throw new Error(`No monster "${id}"`);
  return m;
}

function diceOf(a: Action): string[] {
  const parts = (ps?: DamagePart[]) => (ps ?? []).map((p) => p.dice);
  switch (a.kind) {
    case 'attack':
      return [...parts(a.damage), ...parts(a.rider?.damage)];
    case 'save':
      return parts(a.damage);
    case 'heal':
      return [a.dice];
    case 'buff':
      return [...parts(a.buff.perHit), ...parts(a.buff.aura?.damage)];
    default:
      return [];
  }
}

/** Printed hit points and armor class, keyed by id. Guards against typos in hit dice. */
const PRINTED: Record<string, [hp: number, ac: number]> = {
  bandit: [11, 12],
  cultist: [9, 12],
  guard: [11, 16],
  kobold: [5, 12],
  goblin: [7, 15],
  skeleton: [13, 13],
  wolf: [11, 13],
  zombie: [22, 8],
  gnoll: [22, 15],
  hobgoblin: [11, 18],
  orc: [15, 13],
  scout: [16, 13],
  shadow: [16, 12],
  thug: [32, 11],
  worg: [26, 13],
  'animated-armor': [33, 18],
  bugbear: [27, 16],
  'dire-wolf': [37, 14],
  ghoul: [22, 12],
  'giant-spider': [26, 14],
  specter: [22, 12],
  'bandit-captain': [65, 15],
  berserker: [67, 13],
  'cult-fanatic': [33, 13],
  gargoyle: [52, 15],
  ghast: [36, 13],
  ogre: [59, 11],
  'hell-hound': [45, 15],
  knight: [52, 18],
  manticore: [68, 14],
  minotaur: [76, 14],
  mummy: [58, 11],
  owlbear: [59, 13],
  veteran: [58, 17],
  werewolf: [58, 12],
  wight: [45, 14],
  ettin: [85, 12],
  'air-elemental': [90, 15],
  'earth-elemental': [126, 17],
  'fire-elemental': [102, 13],
  gladiator: [112, 16],
  'hill-giant': [105, 13],
  troll: [84, 15],
  'vampire-spawn': [82, 15],
  'water-elemental': [114, 14],
  wraith: [67, 13],
  chimera: [114, 14],
  mage: [40, 15],
  wyvern: [110, 13],
  'young-white-dragon': [133, 17],
  'stone-giant': [126, 17],
  'young-black-dragon': [127, 18],
  'frost-giant': [138, 15],
  hydra: [172, 15],
  'young-green-dragon': [136, 18],
  'cloud-giant': [200, 14],
  'fire-giant': [162, 18],
  'young-blue-dragon': [152, 18],
  'stone-golem': [178, 17],
  'young-red-dragon': [178, 18],
  'adult-white-dragon': [200, 18],
  'storm-giant': [230, 16],
  vampire: [144, 16],
  'adult-black-dragon': [195, 19],
  'adult-green-dragon': [207, 19],
  'adult-blue-dragon': [225, 19],
  'iron-golem': [210, 20],
  'adult-red-dragon': [256, 19],
  balor: [262, 19],
  'pit-fiend': [300, 19],
  lich: [135, 17],
  'ancient-red-dragon': [546, 22],
  tarrasque: [676, 25],
};

describe('bestiary', () => {
  it('has unique ids', () => {
    const ids = BESTIARY.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('is sorted by challenge rating, then name', () => {
    for (let i = 1; i < BESTIARY.length; i++) {
      const a = BESTIARY[i - 1];
      const b = BESTIARY[i];
      expect(a.cr < b.cr || (a.cr === b.cr && a.name.localeCompare(b.name) < 0), `${a.name} before ${b.name}`).toBe(
        true,
      );
    }
  });

  it('gives every monster hit points, an action, and dice that parse', () => {
    for (const m of BESTIARY) {
      expect(m.hp, m.name).toBeGreaterThan(0);
      expect(m.actions.length, m.name).toBeGreaterThan(0);
      expect(() => parseDice(m.hpDice!), m.name).not.toThrow();
      for (const a of m.actions) {
        for (const d of diceOf(a)) expect(() => parseDice(d), `${m.name} / ${a.name}`).not.toThrow();
      }
      for (const p of m.traits.oncePerTurn ?? []) expect(() => parseDice(p.dice), m.name).not.toThrow();
    }
  });

  it('has unique action names within each stat block', () => {
    for (const m of BESTIARY) {
      const names = m.actions.map((a) => a.name);
      expect(new Set(names).size, m.name).toBe(names.length);
    }
  });

  it('resolves every multiattack step and legendary option to an action', () => {
    for (const m of BESTIARY) {
      const names = new Set(m.actions.map((a) => a.name));
      for (const a of m.actions) {
        if (a.kind === 'multi') for (const s of a.steps) expect(names.has(s.use), `${m.name} / ${s.use}`).toBe(true);
      }
      for (const o of m.legendary?.options ?? []) expect(names.has(o.use), `${m.name} / ${o.use}`).toBe(true);
    }
  });

  it('matches the printed hit points and armor class of every stat block', () => {
    expect(Object.keys(PRINTED).sort()).toEqual(BESTIARY.map((m) => m.id).sort());
    for (const m of BESTIARY) {
      const [hp, ac] = PRINTED[m.id];
      expect(m.hp, `${m.name} HP`).toBe(hp);
      expect(m.ac, `${m.name} AC`).toBe(ac);
    }
  });

  it('spot check: goblin', () => {
    const g = get('goblin');
    expect(g.hp).toBe(7);
    expect(g.ac).toBe(15);
    expect(g.xp).toBe(50);
    expect(g.initBonus).toBe(2);
  });

  it('spot check: ogre', () => {
    const o = get('ogre');
    expect(o.hp).toBe(59);
    expect(o.ac).toBe(11);
    expect(o.xp).toBe(450);
  });

  it('spot check: adult red dragon', () => {
    const d = get('adult-red-dragon');
    expect(d.hp).toBe(256);
    expect(d.saves.dex).toBe(6);
    expect(d.saves.con).toBe(13);
    expect(d.saves.wis).toBe(7);
    expect(d.saves.cha).toBe(11);
    expect(d.xp).toBe(18000);
    expect(d.legendary?.perRound).toBe(3);
    expect(d.traits.legendaryResistance).toBe(3);
  });

  it('spot check: proficient saves on other stat blocks', () => {
    expect(get('zombie').saves.wis).toBe(0);
    expect(get('bandit-captain').saves).toMatchObject({ str: 4, dex: 5, wis: 2 });
    expect(get('gladiator').saves).toMatchObject({ str: 7, dex: 5, con: 6 });
    expect(get('storm-giant').saves).toMatchObject({ str: 14, con: 10, wis: 9, cha: 9 });
    expect(get('lich').saves).toMatchObject({ con: 10, int: 12, wis: 9 });
    expect(get('pit-fiend').saves).toMatchObject({ dex: 8, con: 13, wis: 10 });
    expect(get('ancient-red-dragon').saves).toMatchObject({ dex: 7, con: 16, wis: 9, cha: 13 });
    expect(get('tarrasque').saves).toMatchObject({ int: 5, wis: 9, cha: 9 });
  });
});
