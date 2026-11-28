import { describe, expect, it } from 'vitest';
import raw from '../../../vendor/5e-database/5e-SRD-Monsters.json';
import { average, parseDice } from '../../engine/dice';
import { simulate } from '../../engine/sim';
import type { DamagePart, MonsterDef } from '../../engine/types';
import { BESTIARY } from '../bestiary';
import { MONSTERS, SRD_MONSTERS } from '../index';
import { buildPc } from '../kits';
import { convertAll, type RawMonster } from './convert';
import { crossCheck, SRD_ID } from './crosscheck';

const source = raw as unknown as RawMonster[];

describe('SRD import', () => {
  it('the checked-in file is what the importer produces from the vendored data', () => {
    // If this fails, run `npm run import-srd`.
    const fresh = JSON.parse(JSON.stringify(convertAll(source).monsters));
    expect(SRD_MONSTERS).toEqual(fresh);
  });

  it('covers every record, each under its own id', () => {
    expect(SRD_MONSTERS.length).toBe(source.length);
    expect(new Set(SRD_MONSTERS.map((m) => m.id)).size).toBe(source.length);
  });

  it('every stat block is well formed', () => {
    const dice = (parts: DamagePart[] | undefined): void => {
      for (const p of parts ?? []) parseDice(p.dice);
    };
    for (const m of SRD_MONSTERS) {
      expect(m.ac, m.name).toBeGreaterThan(0);
      expect(m.hp, m.name).toBeGreaterThan(0);
      parseDice(m.hpDice!);
      const names = m.actions.map((a) => a.name);
      expect(new Set(names).size, `${m.name}: duplicate action names`).toBe(names.length);
      for (const a of m.actions) {
        if (a.kind === 'attack') {
          expect(a.damage.length, `${m.name} ${a.name}`).toBeGreaterThan(0);
          dice(a.damage);
          dice(a.rider?.damage);
        } else if (a.kind === 'save') {
          expect(a.damage.length > 0 || !!a.condition, `${m.name} ${a.name} does nothing`).toBe(true);
          expect(a.dc, `${m.name} ${a.name}`).toBeGreaterThan(0);
          dice(a.damage);
        } else if (a.kind === 'multi') {
          expect(a.steps.length, `${m.name} multiattack`).toBeGreaterThan(0);
          for (const s of a.steps) {
            const sub = m.actions.find((x) => x.name === s.use);
            expect(sub, `${m.name}: multiattack uses unknown ${s.use}`).toBeTruthy();
            // A limited step would be free every round inside a multiattack.
            expect(sub!.recharge ?? sub!.uses, `${m.name}: limited ${s.use} in multiattack`).toBeUndefined();
          }
        }
      }
      for (const o of m.legendary?.options ?? []) {
        expect(names, `${m.name}: legendary action uses unknown ${o.use}`).toContain(o.use);
      }
    }
  });

  it('hit points follow from the hit dice, with one known slip in the SRD itself', () => {
    const off = SRD_MONSTERS.filter((m) => Math.max(1, Math.floor(average(m.hpDice!))) !== m.hp).map((m) => m.id);
    expect(off).toEqual([]);
    // The SRD prints the cult fanatic as 22 (6d8 - 5). Six hit dice at Constitution 12 is 6d8 + 6.
    const fanatic = SRD_MONSTERS.find((m) => m.id === 'cult-fanatic')!;
    expect(fanatic.hpDice).toBe('6d8-5');
  });

  it('reads the wording, not the derived fields, where the two disagree', () => {
    const byId = new Map(SRD_MONSTERS.map((m) => [m.id, m]));
    const attack = (id: string, name: string) => {
      const a = byId.get(id)!.actions.find((x) => x.name === name)!;
      if (a.kind !== 'attack') throw new Error(`${id} ${name} is not an attack`);
      return a;
    };
    // Dataset's derived damage field says 3d8 (the poison); the wording is 1d8+4 slashing plus 3d8 poison.
    expect(attack('erinyes', 'Longsword').damage).toEqual([
      { dice: '1d8+4', type: 'slashing' },
      { dice: '3d8', type: 'poison' },
    ]);
    // Dataset's derived multiattack gives the veteran two shortsword attacks; the wording gives one.
    const multi = byId.get('veteran')!.actions.find((a) => a.kind === 'multi')!;
    expect(multi.kind === 'multi' && multi.steps).toEqual([
      { use: 'Longsword', count: 2 },
      { use: 'Shortsword', count: 1 },
    ]);
    // The ghoul's bite really is +2 in the SRD while its claws are +4.
    expect(attack('ghoul', 'Bite').toHit).toBe(2);
    expect(attack('ghoul', 'Claws').toHit).toBe(4);
  });
});

/**
 * Every place a hand-built monster knowingly departs from the SRD-derived one, with the reason.
 * Anything not listed here is a mistake in the hand-built block and fails the test.
 */
const ACCEPTED: Record<string, { diffs: string[]; why: string }> = {
  bugbear: {
    diffs: ['Javelin damage: 1d6+2 piercing ≠ 2d6+2 piercing'],
    why: 'The SRD gives 2d6+2 in melee and 1d6+2 thrown. The hand-built javelin is the thrown one.',
  },
  'cult-fanatic': {
    diffs: ['HP: 33 ≠ 22', 'hit dice: 6d8+6 ≠ 6d8-5'],
    why: 'The SRD prints 22 (6d8 - 5), which contradicts its own Constitution 12. 6d8 + 6 = 33 is used.',
  },
};

describe('hand-built monsters against the SRD', () => {
  const byId = new Map(SRD_MONSTERS.map((m) => [m.id, m]));

  it('every hand-built monster exists in the SRD data', () => {
    const missing = BESTIARY.filter((m) => !byId.has(SRD_ID[m.id] ?? m.id)).map((m) => m.id);
    expect(missing).toEqual([]);
  });

  it('every number matches, apart from the listed exceptions', () => {
    const found: Record<string, string[]> = {};
    for (const hand of BESTIARY) {
      const { diffs } = crossCheck(hand, byId.get(SRD_ID[hand.id] ?? hand.id)!);
      if (diffs.length) found[hand.id] = diffs;
    }
    const accepted: Record<string, string[]> = {};
    for (const [id, a] of Object.entries(ACCEPTED)) accepted[id] = a.diffs;
    expect(found).toEqual(accepted);
  });
});

describe('the full list', () => {
  it('has every SRD monster once', () => {
    expect(MONSTERS.length).toBe(source.length);
    expect(new Set(MONSTERS.map((m) => m.id)).size).toBe(MONSTERS.length);
  });

  it('every monster survives the simulator, and every one with an action does damage', () => {
    const harmless: string[] = [];
    for (const m of MONSTERS as MonsterDef[]) {
      const level = Math.max(1, Math.min(20, Math.round(m.cr)));
      const party = (['fighter', 'cleric', 'rogue', 'wizard'] as const).map((klass, i) =>
        buildPc({ id: `p${i}`, name: klass, klass, level }, 'fresh'),
      );
      const s = simulate(party, [m], { iterations: 40, seed: 7 });
      expect(s.win + s.tpk + s.stalemate, m.name).toBeCloseTo(1, 6);
      let dealt = s.monsters.reduce((t, u) => t + u.avgDealt, 0);
      if (m.actions.length && dealt <= 0) {
        // Weak monsters can die before they swing. Give them one level-1 opponent and more tries.
        const lone = [buildPc({ id: 'p0', name: 'wizard', klass: 'wizard', level: 1 }, 'fresh')];
        dealt = simulate(lone, [m], { iterations: 300, seed: 7 }).monsters[0].avgDealt;
      }
      if (m.actions.length && dealt <= 0) harmless.push(m.id);
    }
    expect(harmless).toEqual([]);
  });
});
