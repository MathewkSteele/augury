import { describe, expect, it } from 'vitest';
import { simulate } from '../engine/sim';
import type { ClassId } from '../engine/types';
import { BESTIARY } from './bestiary';
import { buildPc } from './kits';

const party = (level: number) =>
  (['fighter', 'cleric', 'rogue', 'wizard'] as ClassId[]).map((klass, i) =>
    buildPc({ id: `p${i}`, name: klass, klass, level }),
  );

describe('every monster survives contact with the simulator', () => {
  for (const m of BESTIARY) {
    it(m.name, () => {
      const level = Math.max(1, Math.min(20, Math.round(m.cr)));
      const s = simulate(party(level), [m], { iterations: 80 });
      expect(s.win + s.tpk + s.stalemate).toBeCloseTo(1, 6);
      expect(Number.isFinite(s.avgRounds)).toBe(true);
      // A monster that never lands a point of damage has a mis-wired action.
      expect(s.monsters[0].avgDealt).toBeGreaterThan(0);
      expect(s.sample.length).toBeGreaterThan(0);
    });
  }
});
