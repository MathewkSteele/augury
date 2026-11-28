import type { AbilityKey } from './types';

export const mod = (score: number): number => Math.floor((score - 10) / 2);
export const signed = (n: number): string => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

export const profByLevel = (level: number): number => 2 + Math.floor((level - 1) / 4);
export const profByCr = (cr: number): number => 2 + Math.floor((Math.max(cr, 1) - 1) / 4);

export function crLabel(cr: number): string {
  if (cr === 0.125) return '1/8';
  if (cr === 0.25) return '1/4';
  if (cr === 0.5) return '1/2';
  return String(cr);
}

const XP_LOW: Record<string, number> = { '0': 10, '0.125': 25, '0.25': 50, '0.5': 100 };
const XP_HIGH = [
  0, 200, 450, 700, 1100, 1800, 2300, 2900, 3900, 5000, 5900, 7200, 8400, 10000, 11500, 13000, 15000, 18000, 20000,
  22000, 25000, 33000, 41000, 50000, 62000, 75000, 90000, 105000, 120000, 135000, 155000,
];

export function xpForCr(cr: number): number {
  if (cr < 1) return XP_LOW[String(cr)] ?? 10;
  return XP_HIGH[Math.min(30, Math.round(cr))];
}

/** Per-character XP thresholds by level: easy, medium, hard, deadly. */
const THRESHOLDS: [number, number, number, number][] = [
  [0, 0, 0, 0],
  [25, 50, 75, 100],
  [50, 100, 150, 200],
  [75, 150, 225, 400],
  [125, 250, 375, 500],
  [250, 500, 750, 1100],
  [300, 600, 900, 1400],
  [350, 750, 1100, 1700],
  [450, 900, 1400, 2100],
  [550, 1100, 1600, 2400],
  [600, 1200, 1900, 2800],
  [800, 1600, 2400, 3600],
  [1000, 2000, 3000, 4500],
  [1100, 2200, 3400, 5100],
  [1250, 2500, 3800, 5700],
  [1400, 2800, 4300, 6400],
  [1600, 3200, 4800, 7200],
  [2000, 3900, 5900, 8800],
  [2100, 4200, 6300, 9500],
  [2400, 4900, 7300, 10900],
  [2800, 5700, 8500, 12700],
];

const MULTIPLIERS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5];

export type BookDifficulty = 'None' | 'Trivial' | 'Easy' | 'Medium' | 'Hard' | 'Deadly';

export interface BookRating {
  label: BookDifficulty;
  rawXp: number;
  adjustedXp: number;
  multiplier: number;
  thresholds: { easy: number; medium: number; hard: number; deadly: number };
}

/** The encounter-budget rating from the 2014 rules: XP thresholds and the crowd multiplier. */
export function bookRating(levels: number[], monsterXp: number[]): BookRating {
  const t = [0, 0, 0, 0];
  for (const l of levels) {
    const row = THRESHOLDS[Math.max(1, Math.min(20, l))];
    for (let i = 0; i < 4; i++) t[i] += row[i];
  }
  const rawXp = monsterXp.reduce((s, x) => s + x, 0);
  const n = monsterXp.length;
  let idx = n === 0 ? 1 : n === 1 ? 1 : n === 2 ? 2 : n <= 6 ? 3 : n <= 10 ? 4 : n <= 14 ? 5 : 6;
  if (levels.length > 0 && levels.length < 3) idx += 1;
  else if (levels.length >= 6) idx -= 1;
  const multiplier = MULTIPLIERS[idx];
  const adjustedXp = Math.round(rawXp * multiplier);
  let label: BookDifficulty = 'Trivial';
  if (n === 0 || levels.length === 0) label = 'None';
  else if (adjustedXp >= t[3]) label = 'Deadly';
  else if (adjustedXp >= t[2]) label = 'Hard';
  else if (adjustedXp >= t[1]) label = 'Medium';
  else if (adjustedXp >= t[0]) label = 'Easy';
  return {
    label,
    rawXp,
    adjustedXp,
    multiplier,
    thresholds: { easy: t[0], medium: t[1], hard: t[2], deadly: t[3] },
  };
}

export const ABILITY_NAMES: Record<AbilityKey, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};
