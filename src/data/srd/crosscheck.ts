/**
 * Compares a hand-built stat block with the one read from the SRD wording and lists every
 * number that differs. Used by the tests to keep the hand-built monsters honest.
 */
import { ABILITY_KEYS, type Action, type DamagePart, type MonsterDef } from '../../engine/types';

/** Hand-built id → dataset id, where the names differ. */
export const SRD_ID: Record<string, string> = {
  vampire: 'vampire-vampire',
  werewolf: 'werewolf-hybrid',
};

const parts = (p: DamagePart[] | undefined): string => (p ?? []).map((x) => `${x.dice} ${x.type}`).join(' + ') || 'none';
const set = (xs: readonly string[]): string => [...xs].sort().join(', ') || 'none';
const norm = (s: string): string =>
  s
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/s$/, '');

export function findAction(m: MonsterDef, name: string): Action | undefined {
  return m.actions.find((a) => a.name === name) ?? m.actions.find((a) => norm(a.name) === norm(name));
}

export interface CrossCheck {
  /** numbers that differ: `field: hand-built ≠ SRD` */
  diffs: string[];
  /** hand-built actions with no counterpart of the same name in the SRD block (hand-made spells, mostly) */
  unmatched: string[];
}

export function crossCheck(hand: MonsterDef, srd: MonsterDef): CrossCheck {
  const diffs: string[] = [];
  const unmatched: string[] = [];
  const cmp = (field: string, a: unknown, b: unknown): void => {
    if (a !== b) diffs.push(`${field}: ${String(a)} ≠ ${String(b)}`);
  };

  cmp('CR', hand.cr, srd.cr);
  cmp('XP', hand.xp, srd.xp);
  cmp('AC', hand.ac, srd.ac);
  cmp('HP', hand.hp, srd.hp);
  cmp('hit dice', hand.hpDice, srd.hpDice);
  cmp('size', hand.size, srd.size);
  if (!srd.type.startsWith(hand.type)) cmp('type', hand.type, srd.type);
  for (const k of ABILITY_KEYS) cmp(k.toUpperCase(), hand.abilities[k], srd.abilities[k]);
  for (const k of ABILITY_KEYS) cmp(`${k} save`, hand.saves[k], srd.saves[k]);
  cmp('resists', set(hand.resist), set(srd.resist));
  cmp('immune', set(hand.immune), set(srd.immune));
  cmp('vulnerable', set(hand.vulnerable), set(srd.vulnerable));
  cmp('nonmagical weapons', hand.nonmagicalPhysical ?? 'normal', srd.nonmagicalPhysical ?? 'normal');
  cmp('condition immunities', set(hand.conditionImmune), set(srd.conditionImmune));
  cmp('legendary resistance', hand.traits.legendaryResistance ?? 0, srd.traits.legendaryResistance ?? 0);
  cmp('regeneration', hand.traits.regeneration?.amount ?? 0, srd.traits.regeneration?.amount ?? 0);
  cmp('pack tactics', !!hand.traits.packTactics, !!srd.traits.packTactics);
  cmp('magic resistance', !!hand.traits.magicResistance, !!srd.traits.magicResistance);
  cmp('once-per-turn damage', parts(hand.traits.oncePerTurn), parts(srd.traits.oncePerTurn));

  for (const a of hand.actions) {
    const b = findAction(srd, a.name);
    if (!b) {
      if (a.kind !== 'multi') unmatched.push(a.name);
      continue;
    }
    const at = a.name;
    if (a.kind !== b.kind) {
      diffs.push(`${at}: hand-built as ${a.kind}, SRD reads as ${b.kind}`);
      continue;
    }
    cmp(`${at} recharge`, a.recharge ?? 0, b.recharge ?? 0);
    if (a.kind === 'attack' && b.kind === 'attack') {
      cmp(`${at} to hit`, a.toHit, b.toHit);
      cmp(`${at} damage`, parts(a.damage), parts(b.damage));
      if (a.rider?.save && b.rider?.save) {
        cmp(`${at} rider save`, `${a.rider.save.ability} ${a.rider.save.dc}`, `${b.rider.save.ability} ${b.rider.save.dc}`);
        if (a.rider.damage && b.rider.damage) cmp(`${at} rider damage`, parts(a.rider.damage), parts(b.rider.damage));
      }
    } else if (a.kind === 'save' && b.kind === 'save') {
      cmp(`${at} save`, `${a.ability} ${a.dc}`, `${b.ability} ${b.dc}`);
      cmp(`${at} damage`, parts(a.damage), parts(b.damage));
      if (a.damage.length) cmp(`${at} half on a save`, a.half, b.half);
    } else if (a.kind === 'multi' && b.kind === 'multi') {
      const steps = (m: typeof a): string =>
        m.steps
          .map((s) => `${norm(s.use)} ×${s.count}`)
          .sort()
          .join(', ');
      cmp(at, steps(a), steps(b));
    }
  }
  return { diffs, unmatched };
}
