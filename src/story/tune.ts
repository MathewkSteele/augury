import { MONSTER_BY_ID } from '../data';
import { buildPc } from '../data/kits';
import { expandMonsters } from '../engine/encounter';
import { simulate, type Tier } from '../engine/sim';
import type { ClassId } from '../engine/types';
import type { DraftScene, DraftSession, PlanDraft } from './plan';

/**
 * Claude is good at stories and bad at fight maths. In the first real campaign it planned, two
 * of seven fights would have wiped a level 1 or 2 party half the time, and the finale was a
 * walkover. So every planned fight goes through the simulator, and gets resized until it's fair.
 */

const RANK: Record<Tier, number> = { Trivial: 0, Easy: 1, Medium: 2, Hard: 3, Deadly: 4, Lethal: 5, Slaughter: 6 };
/** A party of the app's usual classes, as many as there are players. */
const CLASSES: ClassId[] = ['fighter', 'cleric', 'rogue', 'wizard', 'ranger', 'bard', 'paladin', 'druid'];

type Groups = DraftScene['groups'];

export function verdict(groups: Groups, level: number, players: number, iterations = 600): Tier {
  const party = Array.from({ length: Math.max(1, Math.min(8, players)) }, (_, i) =>
    buildPc({ id: String(i), name: CLASSES[i % CLASSES.length], klass: CLASSES[i % CLASSES.length], level }, 'fresh'),
  );
  const monsters = expandMonsters(groups.flatMap((g) => {
    const def = MONSTER_BY_ID.get(g.monsterId);
    return def ? [{ def, count: g.count }] : [];
  }));
  if (!monsters.length) return 'Trivial';
  return simulate(party, monsters, { iterations, seed: 1 }).verdict.tier;
}

const xp = (g: Groups[number]) => (MONSTER_BY_ID.get(g.monsterId)?.xp ?? 0) * g.count;
const describe = (groups: Groups) =>
  groups.map((g) => `${g.count} ${MONSTER_BY_ID.get(g.monsterId)?.name ?? g.monsterId}${g.count > 1 ? 's' : ''}`).join(' and ');

/**
 * Resizes one fight. Ordinary fights end up no harder than Medium. A climax ends up between
 * Medium and Hard. Monsters are taken away from whichever group carries the most experience,
 * and added to the toughest group, one at a time.
 */
export function tuneFight(groups: Groups, level: number, players: number, climax: boolean): { groups: Groups; tier: Tier; note: string } {
  const max = climax ? RANK.Hard : RANK.Medium;
  const min = climax ? RANK.Medium : RANK.Trivial;
  let now = groups.map((g) => ({ ...g }));
  let tier = verdict(now, level, players);
  const before = describe(now);
  const was = tier;

  for (let i = 0; i < 20 && RANK[tier] > max; i++) {
    const total = now.reduce((n, g) => n + g.count, 0);
    if (total <= 1) break;
    const biggest = [...now].sort((a, b) => xp(b) - xp(a))[0];
    biggest.count -= 1;
    now = now.filter((g) => g.count > 0);
    tier = verdict(now, level, players);
  }
  for (let i = 0; i < 8 && RANK[tier] < min; i++) {
    const toughest = [...now].sort((a, b) => (MONSTER_BY_ID.get(b.monsterId)?.cr ?? 0) - (MONSTER_BY_ID.get(a.monsterId)?.cr ?? 0))[0];
    toughest.count += 1;
    const next = verdict(now, level, players);
    if (RANK[next] > max) {
      toughest.count -= 1;
      break;
    }
    tier = next;
  }

  const after = describe(now);
  const note =
    after === before
      ? ''
      : RANK[was] > RANK[tier]
        ? `Made smaller: the plan had ${before}, which the simulator rated ${was} for this party.`
        : `Made bigger: the plan had ${before}, which the simulator rated ${was}, too easy for a big moment.`;
  return { groups: now, tier, note };
}

/** Checks and resizes every fight in a list of sessions. The fights in the last one count as the climax. */
export function tuneSessions(sessions: DraftSession[], players: number): DraftSession[] {
  const last = sessions.length - 1;
  return sessions.map((s, i) => ({
    ...s,
    scenes: s.scenes.map((sc) => {
      if (!sc.groups.length) return sc;
      const t = tuneFight(sc.groups, s.level, players, i === last);
      return { ...sc, groups: t.groups, tier: t.tier, note: t.note || undefined };
    }),
  }));
}

/** Checks and resizes every fight in a plan. */
export function tuneDraft(d: PlanDraft, players: number): PlanDraft {
  return { ...d, sessions: tuneSessions(d.sessions, players) };
}
