import { die, mulberry32, type Rng } from './rng';

/** One term of a dice expression. `sides === 0` means a flat number held in `count`. */
export interface DiceTerm {
  sign: 1 | -1;
  count: number;
  sides: number;
  keep?: { high: boolean; n: number };
}

export interface DiceExpr {
  src: string;
  terms: DiceTerm[];
}

export interface RolledTerm {
  term: DiceTerm;
  rolls: number[];
  kept: boolean[];
  subtotal: number;
}

export interface RollResult {
  expr: DiceExpr;
  total: number;
  parts: RolledTerm[];
}

const TOKEN = /([+-])?(?:(\d*)d(\d+|%)(?:(kh|kl|k)(\d+))?|(\d+))/y;
const byRaw = new Map<string, DiceExpr>();
const byNorm = new Map<string, DiceExpr>();

/** Parse `2d6+3`, `4d6kh3`, `d20-1`, `d%`. Throws on anything it can't read. */
export function parseDice(input: string): DiceExpr {
  const cached = byRaw.get(input);
  if (cached) return cached;
  // Spaces are fine around + and −, but "2d6 3" is a typo, not 2d63.
  const src = input
    .trim()
    .toLowerCase()
    .replace(/\s*([+-])\s*/g, '$1');
  const known = byNorm.get(src);
  if (known) {
    byRaw.set(input, known);
    return known;
  }
  if (!src) throw new Error('Empty dice expression');
  if (/\s/.test(src)) throw new Error(`Can't read "${input}" as dice`);
  const terms: DiceTerm[] = [];
  let pos = 0;
  while (pos < src.length) {
    TOKEN.lastIndex = pos;
    const m = TOKEN.exec(src);
    if (!m || m[0].length === 0) throw new Error(`Can't read "${input}" as dice`);
    if (pos > 0 && !m[1]) throw new Error(`Can't read "${input}" as dice`);
    const sign = m[1] === '-' ? -1 : 1;
    if (m[6] !== undefined) {
      terms.push({ sign, count: Number(m[6]), sides: 0 });
    } else {
      const count = m[2] ? Number(m[2]) : 1;
      const sides = m[3] === '%' ? 100 : Number(m[3]);
      if (count < 1 || count > 500) throw new Error('Between 1 and 500 dice, please');
      if (sides < 2 || sides > 10000) throw new Error('Dice need between 2 and 10,000 sides');
      const term: DiceTerm = { sign, count, sides };
      if (m[4]) {
        const n = Number(m[5]);
        if (n < 1 || n > count) throw new Error(`Can't keep ${n} of ${count} dice`);
        term.keep = { high: m[4] !== 'kl', n };
      }
      terms.push(term);
    }
    pos = TOKEN.lastIndex;
  }
  const expr: DiceExpr = { src, terms };
  byNorm.set(src, expr);
  byRaw.set(input, expr);
  return expr;
}

export function isDice(input: string): boolean {
  try {
    parseDice(input);
    return /d/i.test(input);
  } catch {
    return false;
  }
}

/** Roll and return only the total. `crit` doubles every die (not the flat bonus). */
export function rollTotal(expr: DiceExpr, rng: Rng, crit = false): number {
  let total = 0;
  for (const t of expr.terms) {
    if (t.sides === 0) {
      total += t.sign * t.count;
      continue;
    }
    const n = crit ? t.count * 2 : t.count;
    if (t.keep) {
      const rolls: number[] = [];
      for (let i = 0; i < n; i++) rolls.push(die(rng, t.sides));
      rolls.sort((a, b) => (t.keep!.high ? b - a : a - b));
      let s = 0;
      for (let i = 0; i < t.keep.n; i++) s += rolls[i];
      total += t.sign * s;
    } else {
      let s = 0;
      for (let i = 0; i < n; i++) s += die(rng, t.sides);
      total += t.sign * s;
    }
  }
  return total;
}

/** Roll and keep every die face, for showing your work at the table. */
export function roll(input: string | DiceExpr, rng: Rng, crit = false): RollResult {
  const expr = typeof input === 'string' ? parseDice(input) : input;
  const parts: RolledTerm[] = [];
  let total = 0;
  for (const term of expr.terms) {
    if (term.sides === 0) {
      const subtotal = term.sign * term.count;
      parts.push({ term, rolls: [], kept: [], subtotal });
      total += subtotal;
      continue;
    }
    const n = crit ? term.count * 2 : term.count;
    const rolls: number[] = [];
    for (let i = 0; i < n; i++) rolls.push(die(rng, term.sides));
    const kept = rolls.map(() => true);
    if (term.keep) {
      const order = rolls.map((v, i) => ({ v, i })).sort((a, b) => (term.keep!.high ? b.v - a.v : a.v - b.v));
      order.slice(term.keep.n).forEach((o) => (kept[o.i] = false));
    }
    const subtotal = term.sign * rolls.reduce((s, v, i) => s + (kept[i] ? v : 0), 0);
    parts.push({ term, rolls, kept, subtotal });
    total += subtotal;
  }
  return { expr, total, parts };
}

const keepAvg = new Map<string, number>();

/** Expected value of an expression. */
export function average(input: string | DiceExpr): number {
  const expr = typeof input === 'string' ? parseDice(input) : input;
  let total = 0;
  for (const t of expr.terms) {
    if (t.sides === 0) total += t.sign * t.count;
    else if (!t.keep) total += (t.sign * t.count * (t.sides + 1)) / 2;
    else {
      const key = `${t.count}d${t.sides}${t.keep.high ? 'h' : 'l'}${t.keep.n}`;
      let avg = keepAvg.get(key);
      if (avg === undefined) {
        const rng = mulberry32(1337);
        const one: DiceExpr = { src: key, terms: [{ ...t, sign: 1 }] };
        let s = 0;
        for (let i = 0; i < 4000; i++) s += rollTotal(one, rng);
        avg = s / 4000;
        keepAvg.set(key, avg);
      }
      total += t.sign * avg;
    }
  }
  return total;
}

/** `[4, 2] + 3 = 9` */
export function describeRoll(r: RollResult): string {
  const bits: string[] = [];
  r.parts.forEach((p, i) => {
    const sign = p.term.sign < 0 ? '−' : i > 0 ? '+' : '';
    const body =
      p.term.sides === 0
        ? String(p.term.count)
        : `[${p.rolls.map((v, j) => (p.kept[j] ? String(v) : `~${v}~`)).join(', ')}]`;
    bits.push(`${sign}${sign ? ' ' : ''}${body}`);
  });
  return `${bits.join(' ')} = ${r.total}`;
}

export type D20Mode = 'normal' | 'adv' | 'dis';

export function rollD20(rng: Rng, mode: D20Mode = 'normal'): { value: number; rolls: number[] } {
  const a = die(rng, 20);
  if (mode === 'normal') return { value: a, rolls: [a] };
  const b = die(rng, 20);
  return { value: mode === 'adv' ? Math.max(a, b) : Math.min(a, b), rolls: [a, b] };
}
