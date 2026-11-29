/**
 * The dice tray's arithmetic, kept apart from its screen so it can be tested.
 * A pool is how many of each die you've picked, plus a flat bonus.
 */

export const SIDES = [4, 6, 8, 10, 12, 20, 100] as const;
export type Side = (typeof SIDES)[number];
export type Pool = Partial<Record<Side, number>>;
export type Mode = 'normal' | 'adv' | 'dis';

/** Advantage and disadvantage only mean something for a single d20. */
export function canUseMode(pool: Pool): boolean {
  return SIDES.every((s) => (s === 20 ? pool[s] === 1 : !pool[s]));
}

/** The pool as dice notation, e.g. "2d6+1d8+3" or "2d20kh1+5". Empty pool gives "". */
export function poolToExpr(pool: Pool, bonus: number, mode: Mode): string {
  const parts: string[] = [];
  for (const s of SIDES) {
    const n = pool[s] ?? 0;
    if (n <= 0) continue;
    if (s === 20 && n === 1 && mode !== 'normal' && canUseMode(pool)) parts.push(`2d20k${mode === 'adv' ? 'h' : 'l'}1`);
    else parts.push(`${n}d${s}`);
  }
  if (!parts.length) return '';
  const tail = bonus > 0 ? `+${bonus}` : bonus < 0 ? `${bonus}` : '';
  return parts.join('+') + tail;
}

/** The pool in words, for the label above the result: "2d6 + 1d8 + 3, with advantage". */
export function poolLabel(pool: Pool, bonus: number, mode: Mode): string {
  const parts = SIDES.filter((s) => (pool[s] ?? 0) > 0).map((s) => `${pool[s]}d${s}`);
  if (!parts.length) return '';
  let out = parts.join(' + ');
  if (bonus) out += ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}`;
  if (mode !== 'normal' && canUseMode(pool)) out += mode === 'adv' ? ', with advantage' : ', with disadvantage';
  return out;
}

export function addDie(pool: Pool, side: Side): Pool {
  const n = (pool[side] ?? 0) + 1;
  return { ...pool, [side]: Math.min(n, 20) };
}

export function removeDie(pool: Pool, side: Side): Pool {
  const n = (pool[side] ?? 0) - 1;
  const next = { ...pool };
  if (n <= 0) delete next[side];
  else next[side] = n;
  return next;
}
