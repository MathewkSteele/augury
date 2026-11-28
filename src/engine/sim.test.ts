import { describe, expect, it } from 'vitest';
import { atk, mon, multi, save } from '../data/build';
import { buildPc, CLASSES } from '../data/kits';
import { average, parseDice, roll, rollTotal } from './dice';
import { expandMonsters } from './encounter';
import { mulberry32 } from './rng';
import { bookRating } from './rules';
import { simulate } from './sim';
import { CLASS_IDS, type ClassId, type PcDef } from './types';

const goblin = mon({
  name: 'Goblin',
  size: 'Small',
  type: 'humanoid',
  cr: 0.25,
  ac: 15,
  hp: '2d6',
  speed: '30 ft.',
  abilities: [8, 14, 10, 10, 8, 8],
  actions: [atk('Scimitar', 4, '1d6+2 slashing')],
});

const ogre = mon({
  name: 'Ogre',
  size: 'Large',
  type: 'giant',
  cr: 2,
  ac: 11,
  hp: '7d10+21',
  speed: '40 ft.',
  abilities: [19, 8, 16, 5, 7, 7],
  actions: [atk('Greatclub', 6, '2d8+4 bludgeoning')],
});

const wyrm = mon({
  name: 'Test Wyrm',
  size: 'Huge',
  type: 'dragon',
  cr: 17,
  ac: 19,
  hp: '19d12+133',
  speed: '40 ft.',
  abilities: [27, 10, 25, 16, 13, 21],
  saveProf: ['dex', 'con', 'wis', 'cha'],
  immune: ['fire'],
  traits: { legendaryResistance: 3 },
  actions: [
    multi(['Bite', 1], ['Claw', 2]),
    atk('Bite', 14, '2d10+8 piercing + 2d6 fire'),
    atk('Claw', 14, '2d6+8 slashing'),
    atk('Tail', 14, '2d8+8 bludgeoning'),
    save('Fire Breath', 'dex', 21, '18d6 fire', 6, { recharge: 5 }),
  ],
  legendary: { perRound: 3, options: [{ use: 'Tail', cost: 1 }] },
});

const party = (level: number, classes: ClassId[] = ['fighter', 'cleric', 'rogue', 'wizard']): PcDef[] =>
  classes.map((klass, i) => buildPc({ id: `pc${i}`, name: CLASSES[klass].label, klass, level }));

describe('dice', () => {
  it('parses and averages', () => {
    expect(average('2d6+3')).toBe(10);
    expect(average('d20')).toBe(10.5);
    expect(average('19d12+133')).toBe(256.5);
    expect(parseDice('1d8 + 2').terms).toHaveLength(2);
    expect(() => parseDice('banana')).toThrow();
    expect(() => parseDice('2d6 3')).toThrow();
  });

  it('stays inside its bounds', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 500; i++) {
      const x = rollTotal(parseDice('3d6+2'), rng);
      expect(x).toBeGreaterThanOrEqual(5);
      expect(x).toBeLessThanOrEqual(20);
      const k = rollTotal(parseDice('4d6kh3'), rng);
      expect(k).toBeGreaterThanOrEqual(3);
      expect(k).toBeLessThanOrEqual(18);
    }
  });

  it('doubles dice but not the bonus on a crit', () => {
    const r = roll('2d6+3', mulberry32(3), true);
    expect(r.parts[0].rolls).toHaveLength(4);
    expect(r.parts[1].subtotal).toBe(3);
  });

  it('marks dropped dice', () => {
    const r = roll('4d6kh3', mulberry32(9));
    expect(r.parts[0].kept.filter((k) => !k)).toHaveLength(1);
  });
});

describe('by-the-book rating', () => {
  it('matches the worked numbers', () => {
    // Four level-1 characters: deadly at 400. Four goblins = 200 XP x2 = 400.
    const r = bookRating([1, 1, 1, 1], [50, 50, 50, 50]);
    expect(r.adjustedXp).toBe(400);
    expect(r.label).toBe('Deadly');
    expect(bookRating([5, 5, 5, 5], [450]).label).toBe('Trivial');
  });
});

describe('class kits', () => {
  it('builds every class at every level', () => {
    for (const klass of CLASS_IDS) {
      for (let level = 1; level <= 20; level++) {
        const pc = buildPc({ id: 'x', name: 'x', klass, level });
        expect(pc.hp).toBeGreaterThan(0);
        expect(pc.ac).toBeGreaterThanOrEqual(10);
        expect(pc.actions.length).toBeGreaterThan(0);
        for (const a of pc.actions) {
          if (a.kind === 'attack' || a.kind === 'save') for (const p of a.damage) parseDice(p.dice);
        }
      }
    }
  });

  it('gets the level-5 fighter right', () => {
    const f = buildPc({ id: 'f', name: 'f', klass: 'fighter', level: 5 });
    expect(f.hp).toBe(44); // 10 + 2, then 4 x (6 + 2)
    expect(f.ac).toBe(18);
    const sword = f.actions.find((a) => a.name === 'Greatsword');
    expect(sword && sword.kind === 'attack' && sword.toHit).toBe(8); // +3 proficiency, +4 Strength, +1 weapon
    expect(sword && sword.kind === 'attack' && sword.count).toBe(2);
  });

  it('respects overrides and party condition', () => {
    const w = buildPc({ id: 'w', name: 'w', klass: 'wizard', level: 5, ac: 17, hp: 40 }, 'worn');
    expect(w.ac).toBe(17);
    expect(w.hp).toBe(40);
    expect(w.startHp).toBe(30);
    expect(buildPc({ id: 'w', name: 'w', klass: 'wizard', level: 5 }, 'spent').slots!.every((s) => s === 0)).toBe(true);
  });
});

describe('simulator', () => {
  it('is reproducible from its seed', () => {
    const a = simulate(party(3), expandMonsters([{ def: goblin, count: 6 }]), { iterations: 300, seed: 42 });
    const b = simulate(party(3), expandMonsters([{ def: goblin, count: 6 }]), { iterations: 300, seed: 42 });
    expect(a.win).toBe(b.win);
    expect(a.avgRounds).toBe(b.avgRounds);
    expect(a.sample).toEqual(b.sample);
  });

  it('lets four heroes beat one goblin', () => {
    const s = simulate(party(1), [goblin], { iterations: 1000 });
    expect(s.win).toBeGreaterThan(0.99);
    expect(s.verdict.omen).toBe('Weal');
  });

  it('kills a level-1 party that picks a fight with a dragon', () => {
    const s = simulate(party(1), [wyrm], { iterations: 500 });
    expect(s.tpk).toBeGreaterThan(0.99);
    expect(s.verdict.omen).toBe('Woe');
  });

  it('gets harder as goblins are added', () => {
    const rate = (n: number) => simulate(party(1), expandMonsters([{ def: goblin, count: n }]), { iterations: 1500 }).win;
    const two = rate(2);
    const six = rate(6);
    const twelve = rate(12);
    expect(two).toBeGreaterThan(six);
    expect(six).toBeGreaterThan(twelve);
  });

  it('gets easier as the party levels up', () => {
    const tpk = (level: number) => simulate(party(level), expandMonsters([{ def: ogre, count: 3 }]), { iterations: 1500 }).tpk;
    expect(tpk(1)).toBeGreaterThan(tpk(3));
    expect(tpk(3)).toBeGreaterThanOrEqual(tpk(6));
    expect(tpk(6)).toBeLessThan(0.02);
  });

  it('punishes a worn-down party', () => {
    const run = (cond: 'fresh' | 'spent') =>
      simulate(
        (['fighter', 'cleric', 'rogue', 'wizard'] as ClassId[]).map((klass, i) =>
          buildPc({ id: `p${i}`, name: klass, klass, level: 5 }, cond),
        ),
        expandMonsters([{ def: ogre, count: 4 }]),
        { iterations: 1500 },
      );
    expect(run('spent').hpLost).toBeGreaterThan(run('fresh').hpLost);
  });

  it('reports sane shares', () => {
    const s = simulate(party(5), expandMonsters([{ def: ogre, count: 4 }]), { iterations: 800 });
    expect(s.win + s.tpk + s.stalemate).toBeCloseTo(1, 6);
    expect(s.downsHist.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(s.roundsHist.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(s.pcs).toHaveLength(4);
    expect(s.monsters).toHaveLength(4);
    expect(s.sample.length).toBeGreaterThan(5);
    for (const t of s.timeline) {
      expect(t.party).toBeGreaterThanOrEqual(0);
      expect(t.party).toBeLessThanOrEqual(1);
    }
  });

  it('a high-level party can actually kill the dragon', () => {
    const heroes = party(17, ['fighter', 'paladin', 'cleric', 'rogue', 'wizard']);
    const s = simulate(heroes, [wyrm], { iterations: 600 });
    expect(s.win).toBeGreaterThan(0.5);
  });
});
