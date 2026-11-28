import { roll, rollD20, type D20Mode } from '../engine/dice';
import { tableRng } from '../engine/rng';
import { signed } from '../engine/rules';
import type { Action, AttackAction, CombatantDef, DamagePart, Rider, SaveAction } from '../engine/types';
import { newLogId, type LogEntry } from '../store';

const ABBR = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' } as const;

export const damageText = (parts: DamagePart[]): string => parts.map((p) => `${p.dice} ${p.type}`).join(' + ');

function riderText(r: Rider): string {
  const bits: string[] = [];
  if (r.damage) bits.push(`${damageText(r.damage)}${r.save && r.half ? ' (half on save)' : ''}`);
  if (r.condition) bits.push(r.condition.id);
  const effect = bits.join(' and ');
  return r.save ? `DC ${r.save.dc} ${ABBR[r.save.ability]} or ${effect}` : `plus ${effect}`;
}

/** One line a DM can read at a glance. */
export function describeAction(a: Action): string {
  const tail: string[] = [];
  if (a.recharge) tail.push(a.recharge >= 6 ? 'Recharge 6' : `Recharge ${a.recharge}–6`);
  if (a.uses !== undefined) tail.push(`${a.uses}/fight`);
  if (a.slot) tail.push(`level ${a.slot} slot`);
  if (a.resource) tail.push(`${a.resource.amount} ${a.resource.key}`);
  if (a.concentration) tail.push('concentration');
  let body = '';
  switch (a.kind) {
    case 'attack':
      body = `${a.autoHit ? 'auto-hit' : `${signed(a.toHit)} to hit`} · ${damageText(a.damage)}`;
      if (a.count && a.count > 1) body = `${a.count} × (${body})`;
      if (a.rider) body += ` · ${riderText(a.rider)}`;
      break;
    case 'save':
      body = `DC ${a.dc} ${ABBR[a.ability]}`;
      if (a.damage.length) body += ` · ${damageText(a.damage)}${a.half ? ', half on save' : ''}`;
      if (a.condition) body += ` · ${a.condition.id}`;
      if (a.targets > 1) body += ` · up to ${a.targets} targets`;
      break;
    case 'multi':
      body = a.steps.map((s) => (s.count > 1 ? `${s.count} × ${s.use}` : s.use)).join(', ');
      break;
    case 'heal':
      body = `heals ${a.dice}${a.target === 'downed-ally' ? ' (to pick up a downed ally)' : ' (when bloodied)'}`;
      break;
    case 'buff': {
      const b = a.buff;
      const bits: string[] = [];
      if (b.perHit) bits.push(`+${damageText(b.perHit)} per hit`);
      if (b.resistPhysical) bits.push('resists weapon damage');
      if (b.aura) bits.push(`DC ${b.aura.dc} ${ABBR[b.aura.ability]} · ${damageText(b.aura.damage)} each round`);
      if (b.grants) bits.push(describeAction(b.grants));
      body = bits.join(' · ');
      break;
    }
  }
  return tail.length ? `${body} · ${tail.join(' · ')}` : body;
}

function rollParts(parts: DamagePart[], crit: boolean): { total: number; text: string } {
  let total = 0;
  const bits: string[] = [];
  for (const p of parts) {
    const r = roll(p.dice, tableRng, crit);
    const n = Math.max(0, r.total);
    total += n;
    bits.push(`${n} ${p.type}`);
  }
  return { total, text: bits.join(' + ') };
}

function attackEntry(who: string, def: CombatantDef, a: AttackAction, mode: D20Mode): LogEntry {
  const base = { id: newLogId(), kind: 'attack' as const, who, whoSide: def.side, text: a.name, applied: [] };
  const rider = a.rider ? riderText(a.rider) : undefined;
  if (a.autoHit) {
    const d = rollParts(a.damage, false);
    return { ...base, autoHit: true, damage: d.total, damageText: d.text, rider };
  }
  const d20 = rollD20(tableRng, mode);
  const crit = d20.value >= (def.traits.critRange ?? 20);
  const fumble = d20.value === 1;
  const d = rollParts(a.damage, crit);
  const tag = mode === 'adv' ? ' (advantage)' : mode === 'dis' ? ' (disadvantage)' : '';
  return {
    ...base,
    natural: d20.value,
    crit,
    fumble,
    total: d20.value + a.toHit,
    detail: `d20 ${d20.rolls.join(' / ')} ${signed(a.toHit)}${tag}`,
    damage: d.total,
    damageText: d.text,
    rider,
  };
}

function saveEntry(who: string, def: CombatantDef, a: SaveAction): LogEntry {
  const d = rollParts(a.damage, false);
  return {
    id: newLogId(),
    kind: 'save',
    who,
    whoSide: def.side,
    text: a.name,
    save: { ability: a.ability, dc: a.dc, half: a.half },
    damage: a.damage.length ? d.total : undefined,
    damageText: a.damage.length ? d.text : undefined,
    rider: a.condition ? `on a failure: ${a.condition.id}` : undefined,
    applied: [],
  };
}

/** Roll an action from a stat block. Newest entry first, ready for the log. */
export function rollAction(who: string, def: CombatantDef, a: Action, mode: D20Mode = 'normal'): LogEntry[] {
  const out: LogEntry[] = [];
  const go = (x: Action): void => {
    if (x.kind === 'attack') for (let i = 0; i < (x.count ?? 1); i++) out.unshift(attackEntry(who, def, x, mode));
    else if (x.kind === 'save') out.unshift(saveEntry(who, def, x));
    else if (x.kind === 'multi') {
      for (const s of x.steps) {
        const sub = def.actions.find((y) => y.name === s.use);
        if (sub) for (let i = 0; i < s.count; i++) go(sub);
      }
    } else if (x.kind === 'buff' && x.buff.grants) go(x.buff.grants);
    else if (x.kind === 'heal') {
      const r = roll(x.dice, tableRng);
      out.unshift({ id: newLogId(), kind: 'roll', who, whoSide: def.side, text: x.name, total: r.total, detail: `heals ${r.total}`, applied: [] });
    } else {
      out.unshift({ id: newLogId(), kind: 'note', who, whoSide: def.side, text: `uses ${x.name}.`, applied: [] });
    }
  };
  go(a);
  return out;
}

export const SAVE_ABBR = ABBR;
