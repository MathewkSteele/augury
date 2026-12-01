import { inStory } from './campaign';
import { PLAN_SCHEMA, placeScenes, planStart, readSessions, type DraftSession } from './plan';
import { newEntity, newThread, uid } from './text';
import { ENTITY_KINDS, STANCES, type Campaign, type Entity, type EntityKind, type Stance, type Thread } from './types';

/**
 * Bending the plan after a session: Claude rewrites the sessions still to come so they follow
 * from what actually happened at the table. The DM sees every change before it goes in, worked
 * out here by comparing the campaign before and after, not taken from Claude's word for it.
 */

const str = { type: 'string' } as const;
const obj = (properties: Record<string, unknown>) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

export const BEND_SCHEMA = obj({
  changes: { type: 'array', items: obj({ what: str, why: str }) },
  overview: str,
  threads: {
    type: 'array',
    items: obj({
      title: str,
      truth: str,
      clock: { type: 'integer', enum: [0, 4, 6, 8] },
      strikes: str,
      advance: { type: 'integer', enum: [0, 1, 2] },
      open: { type: 'boolean' },
    }),
  },
  cast: {
    type: 'array',
    items: obj({
      name: str,
      kind: { type: 'string', enum: ENTITY_KINDS.map((k) => k.id) },
      blurb: str,
      wants: str,
      secret: str,
      stance: { type: 'string', enum: [...STANCES] },
      gone: { type: 'boolean' },
    }),
  },
  sessions: PLAN_SCHEMA.properties.sessions,
});

export interface BendThread {
  title: string;
  truth: string;
  clock: number;
  strikes: string;
  /** clock segments to fill now */
  advance: number;
  open: boolean;
}

export type BendCast = Omit<Entity, 'id' | 'since'>;

export interface BendDraft {
  changes: { what: string; why: string }[];
  overview: string;
  threads: BendThread[];
  cast: BendCast[];
  sessions: DraftSession[];
  unknownMonsters: string[];
}

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const arr = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)) : [];

/** Checks what Claude sent back and keeps only what fits. */
export function readBend(raw: unknown, findMonster: (name: string) => string | null, startLevel = 1): BendDraft | string {
  if (!raw || typeof raw !== 'object') return 'The new plan came back empty.';
  const p = raw as Record<string, unknown>;
  const unknown = new Set<string>();
  const sessions = readSessions(p.sessions, findMonster, startLevel, unknown);
  if (!sessions.length) return 'The new plan came back without any sessions in it.';

  const threads: BendThread[] = [];
  for (const t of arr(p.threads).slice(0, 16)) {
    const title = text(t.title, 120);
    if (!title || threads.some((x) => x.title.toLowerCase() === title.toLowerCase())) continue;
    const clock = [0, 4, 6, 8].includes(t.clock as number) ? (t.clock as number) : 0;
    threads.push({
      title,
      truth: text(t.truth, 2000),
      clock,
      strikes: text(t.strikes, 300),
      advance: [0, 1, 2].includes(t.advance as number) ? (t.advance as number) : 0,
      open: t.open !== false,
    });
  }

  const cast: BendCast[] = [];
  for (const e of arr(p.cast).slice(0, 40)) {
    const name = text(e.name, 80).replace(/^@\[|\]$/g, '');
    if (!name || cast.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    cast.push({
      name,
      kind: ENTITY_KINDS.some((k) => k.id === e.kind) ? (e.kind as EntityKind) : 'person',
      blurb: text(e.blurb, 300),
      wants: text(e.wants, 300),
      secret: text(e.secret, 1500),
      stance: STANCES.includes(e.stance as Stance) ? (e.stance as Stance) : 'neutral',
      gone: e.gone === true,
    });
  }

  return {
    changes: arr(p.changes)
      .slice(0, 12)
      .map((ch) => ({ what: text(ch.what, 300), why: text(ch.why, 300) }))
      .filter((ch) => ch.what),
    overview: text(p.overview, 5000),
    threads,
    cast,
    sessions,
    unknownMonsters: [...unknown],
  };
}

/** Planned scenes that a bend replaces. Tonight's are kept while tonight is still being played. */
function replaced(c: Campaign, base: number) {
  return (p: Campaign['points'][number]) => p.kind === 'idea' && !!p.plan && !(base > c.session && p.plan.session === c.session);
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export interface FieldChange {
  label: string;
  from: string;
  to: string;
}

export interface BendReview {
  /** the first session the new plan covers */
  base: number;
  sessions: {
    n: number;
    title: string;
    summary: string;
    level: number;
    scenes: number;
    fights: number;
    was?: string;
  }[];
  /** sessions the old plan had that the new one doesn't reach */
  dropped: { n: number; title: string }[];
  cast: {
    name: string;
    kind: EntityKind;
    change: 'new' | 'gone' | 'changed';
    fields: FieldChange[];
  }[];
  threads: {
    title: string;
    change: 'new' | 'changed';
    fields: FieldChange[];
  }[];
  /** things to check before keeping it */
  warnings: string[];
  scenesBefore: number;
  scenesAfter: number;
}

const ENTITY_FIELDS: {
  key: 'blurb' | 'wants' | 'secret' | 'stance';
  label: string;
}[] = [
  { key: 'blurb', label: 'Who they are' },
  { key: 'wants', label: 'Wants' },
  { key: 'secret', label: 'Secret' },
  { key: 'stance', label: 'Toward the party' },
];

function clockAfter(mine: Thread | undefined, t: BendThread): { clock: number; filled: number } {
  const clock = mine?.clock || t.clock;
  const filled = Math.min(clock, (mine?.clock ? mine.filled : 0) + (clock ? t.advance : 0));
  return { clock, filled };
}

/** What keeping the new plan would change, worked out from the campaign itself. */
export function bendReview(c: Campaign, d: BendDraft): BendReview {
  const base = planStart(c);
  const old = c.plan?.sessions ?? [];
  const cast: BendReview['cast'] = [];
  for (const e of d.cast) {
    const mine = c.entities.find((x) => same(x.name, e.name));
    if (!mine) {
      cast.push({
        name: e.name,
        kind: e.kind,
        change: e.gone ? 'gone' : 'new',
        fields: e.blurb ? [{ label: 'Who they are', from: '', to: e.blurb }] : [],
      });
      continue;
    }
    const fields = ENTITY_FIELDS.filter((f) => e[f.key].trim() && e[f.key].trim() !== mine[f.key].trim()).map((f) => ({
      label: f.label,
      from: mine[f.key],
      to: e[f.key],
    }));
    const gone = e.gone && !mine.gone;
    if (gone || fields.length)
      cast.push({
        name: mine.name,
        kind: mine.kind,
        change: gone ? 'gone' : 'changed',
        fields,
      });
  }

  const threads: BendReview['threads'] = [];
  for (const t of d.threads) {
    const mine = c.threads.find((x) => same(x.title, t.title));
    const fields: FieldChange[] = [];
    const after = clockAfter(mine, t);
    const before = mine ? { clock: mine.clock, filled: mine.filled } : { clock: 0, filled: 0 };
    if (after.clock && (after.filled !== before.filled || after.clock !== before.clock)) {
      fields.push({
        label: 'Clock',
        from: before.clock ? `${before.filled} of ${before.clock}` : 'none',
        to: `${after.filled} of ${after.clock}`,
      });
    }
    if (mine && mine.open !== t.open)
      fields.push({
        label: 'State',
        from: mine.open ? 'open' : 'resolved',
        to: t.open ? 'open' : 'resolved',
      });
    if (t.truth && t.truth !== (mine?.truth ?? '')) fields.push({ label: 'Truth', from: mine?.truth ?? '', to: t.truth });
    if (t.strikes && after.clock && t.strikes !== (mine?.strikes ?? ''))
      fields.push({
        label: 'When it fills',
        from: mine?.strikes ?? '',
        to: t.strikes,
      });
    if (!mine) threads.push({ title: t.title, change: 'new', fields });
    else if (fields.length) threads.push({ title: mine.title, change: 'changed', fields });
  }

  const goneNames = new Set(
    [...c.entities.filter((e) => e.gone).map((e) => e.name), ...d.cast.filter((e) => e.gone).map((e) => e.name)].map((n) =>
      n.toLowerCase(),
    ),
  );
  const warnings: string[] = [];
  d.sessions.forEach((s, i) => {
    for (const sc of s.scenes) {
      for (const m of sc.text.matchAll(/@\[([^\]]+)\]/g)) {
        if (goneNames.has(m[1].trim().toLowerCase())) {
          warnings.push(
            `A scene in session ${base + i} still has ${m[1].trim()}, who’s out of the story: “${sc.text.replace(/[@#]\[([^\]]+)\]/g, '$1').slice(0, 140)}”. Check that’s on purpose (a body, a grave, a ghost).`,
          );
        }
      }
    }
  });

  const newSessions = d.sessions.map((s, i) => {
    const n = base + i;
    const was = old.find((o) => o.n === n);
    return {
      n,
      title: s.title,
      summary: s.summary,
      level: s.level,
      scenes: s.scenes.length,
      fights: s.scenes.filter((sc) => sc.groups.length).length,
      was: was && was.title !== s.title ? was.title : undefined,
    };
  });

  return {
    base,
    sessions: newSessions,
    dropped: old.filter((o) => o.n >= base + d.sessions.length).map((o) => ({ n: o.n, title: o.title })),
    cast,
    threads,
    warnings,
    scenesBefore: c.points.filter(replaced(c, base)).length,
    scenesAfter: d.sessions.reduce((n, s) => n + s.scenes.length, 0),
  };
}

/**
 * Keeps the bent plan. Everything that has happened stays as it is, and nobody who's out of
 * the story comes back. The coming sessions' scenes are replaced, and the plan's sessions
 * before them are kept.
 */
export function applyBend(c: Campaign, d: BendDraft, now: number = Date.now(), ids: () => string = uid): Campaign {
  if (!c.plan) return c;
  const base = planStart(c);

  const threads = c.threads.map((t) => ({ ...t }));
  for (const t of d.threads) {
    const mine = threads.find((x) => same(x.title, t.title));
    const { clock, filled } = clockAfter(mine, t);
    if (mine) {
      Object.assign(mine, {
        truth: t.truth || mine.truth,
        strikes: t.strikes || mine.strikes,
        clock,
        filled,
        open: t.open,
      });
    } else {
      threads.push({
        ...newThread(t.title, c.session, ids()),
        truth: t.truth,
        clock,
        filled,
        strikes: clock ? t.strikes : '',
        open: t.open,
      });
    }
  }

  const entities = c.entities.map((e) => ({ ...e }));
  for (const e of d.cast) {
    const mine = entities.find((x) => same(x.name, e.name));
    if (mine) {
      Object.assign(mine, {
        blurb: e.blurb || mine.blurb,
        wants: e.wants || mine.wants,
        secret: e.secret || mine.secret,
        stance: e.stance,
        gone: mine.gone || e.gone,
      });
    } else {
      entities.push({
        ...newEntity(e.name, c.session, ids(), e.kind),
        blurb: e.blurb,
        wants: e.wants,
        secret: e.secret,
        stance: e.stance,
        gone: e.gone,
      });
    }
  }

  const next = placeScenes(
    {
      ...c,
      threads,
      entities,
      points: c.points.filter((p) => !replaced(c, base)(p)),
    },
    d.sessions,
    base,
    now,
    ids,
  );
  const sessions = [
    ...c.plan.sessions.filter((s) => s.n < base),
    ...d.sessions.map((s, i) => ({
      n: base + i,
      act: s.act,
      title: s.title,
      summary: s.summary,
      level: s.level,
    })),
  ];
  return {
    ...next,
    plan: {
      ...c.plan,
      overview: d.overview || c.plan.overview,
      endLevel: Math.max(c.plan.startLevel, ...sessions.map((s) => s.level)),
      sessions,
      bent: { at: now, after: base - 1 },
    },
  };
}

/** Whether there's anything to bend: a plan with sessions still to come, and something that has happened. */
export function canBend(c: Campaign): boolean {
  if (!c.plan || !c.points.some(inStory)) return false;
  const base = planStart(c);
  return c.plan.sessions.some((s) => s.n >= base) || c.points.some((p) => p.kind === 'idea' && !!p.plan && p.plan.session >= base);
}
