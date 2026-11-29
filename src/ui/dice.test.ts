import { describe, expect, it } from 'vitest';
import { roll } from '../engine/dice';
import { mulberry32 } from '../engine/rng';
import { addDie, canUseMode, poolLabel, poolToExpr, removeDie } from './dice';

describe('the dice tray', () => {
  it('builds dice notation from the dice you click', () => {
    let pool = addDie({}, 6);
    pool = addDie(pool, 6);
    pool = addDie(pool, 8);
    expect(poolToExpr(pool, 3, 'normal')).toBe('2d6+1d8+3');
    expect(poolToExpr(pool, -1, 'normal')).toBe('2d6+1d8-1');
    expect(poolLabel(pool, 3, 'normal')).toBe('2d6 + 1d8 + 3');
    expect(poolToExpr({}, 5, 'normal')).toBe('');
  });

  it('only offers advantage for a single d20, and rolls two dice for it', () => {
    expect(canUseMode({ 20: 1 })).toBe(true);
    expect(canUseMode({ 20: 2 })).toBe(false);
    expect(canUseMode({ 20: 1, 6: 1 })).toBe(false);
    expect(poolToExpr({ 20: 1 }, 5, 'adv')).toBe('2d20kh1+5');
    expect(poolToExpr({ 20: 1 }, 0, 'dis')).toBe('2d20kl1');
    expect(poolLabel({ 20: 1 }, 5, 'adv')).toBe('1d20 + 5, with advantage');
    expect(poolToExpr({ 20: 1, 6: 1 }, 0, 'adv')).toBe('1d6+1d20');
  });

  it('takes dice away again, and caps how many of one kind', () => {
    expect(removeDie({ 6: 2 }, 6)).toEqual({ 6: 1 });
    expect(removeDie({ 6: 1 }, 6)).toEqual({});
    expect(removeDie({}, 6)).toEqual({});
    let pool = {};
    for (let i = 0; i < 30; i++) pool = addDie(pool, 4);
    expect(pool).toEqual({ 4: 20 });
  });

  it('makes notation the roller can read, for every die', () => {
    const rng = mulberry32(7);
    for (const s of [4, 6, 8, 10, 12, 20, 100] as const) {
      const r = roll(poolToExpr({ [s]: 3 }, 2, 'normal'), rng);
      expect(r.total).toBeGreaterThanOrEqual(5);
      expect(r.total).toBeLessThanOrEqual(3 * s + 2);
    }
    const adv = roll(poolToExpr({ 20: 1 }, 0, 'adv'), rng);
    expect(adv.parts[0].rolls).toHaveLength(2);
    expect(adv.parts[0].kept.filter(Boolean)).toHaveLength(1);
  });
});
