import { MONSTER_BY_ID } from '../data';
import type { Combat } from '../store';

const join = (xs: string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * One line for the chronicle about a fight that has just ended, or null when nothing
 * happened in it (a table that was set up and cleared without a blow landing).
 */
export function fightLine(combat: Combat): string | null {
  const all = Object.values(combat.byId);
  const foes = all.filter((c) => c.side === 'monster');
  const touched = combat.round > 1 || all.some((c) => c.dead || c.hp < c.maxHp);
  if (!foes.length || !touched) return null;

  const counts = new Map<string, number>();
  for (const f of foes) {
    const name = (f.monsterId && MONSTER_BY_ID.get(f.monsterId)?.name) || f.name;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const who = join([...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)));
  const standing = foes.filter((f) => !f.dead).length;
  const dead = all.filter((c) => c.side === 'pc' && c.dead).map((c) => c.name);
  const down = all.filter((c) => c.side === 'pc' && !c.dead && c.hp === 0).map((c) => c.name);

  const parts = [`Fought ${who} for ${combat.round} ${combat.round === 1 ? 'round' : 'rounds'}.`];
  if (standing === 0) parts.push('None of them were left standing.');
  else parts.push(`${standing} of ${foes.length} ${standing === 1 ? 'was' : 'were'} still standing when it ended.`);
  if (dead.length) parts.push(`${join(dead)} died.`);
  if (down.length) parts.push(`${join(down)} ${down.length === 1 ? 'was' : 'were'} down at the end.`);
  return parts.join(' ');
}
