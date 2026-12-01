import { inStory } from './campaign';
import { link, newEntity, newThread, uid } from './text';
import {
  ENTITY_KINDS,
  STANCES,
  type Campaign,
  type CampaignPlan,
  type Entity,
  type EntityKind,
  type PlannedScene,
  type Point,
  type SceneKind,
  type Stance,
  type Thread,
} from './types';

/**
 * A whole campaign, planned by Claude and then merged into the DM's own. The shape Claude
 * fills in is PLAN_SCHEMA; readPlan checks what came back; applyPlan merges it, keeping
 * everything the DM already wrote.
 */

const str = { type: 'string' } as const;
const int = { type: 'integer' } as const;
const obj = (properties: Record<string, unknown>) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

/** JSON Schema for the plan. Every field is required, which structured output asks for. */
export const PLAN_SCHEMA = obj({
  title: str,
  pitch: str,
  overview: str,
  tone: str,
  startLevel: int,
  endLevel: int,
  threads: {
    type: 'array',
    items: obj({ title: str, truth: str, clock: { type: 'integer', enum: [0, 4, 6, 8] }, strikes: str }),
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
    }),
  },
  acts: { type: 'array', items: obj({ title: str, summary: str }) },
  sessions: {
    type: 'array',
    items: obj({
      number: int,
      act: int,
      title: str,
      summary: str,
      level: int,
      scenes: {
        type: 'array',
        items: obj({
          kind: { type: 'string', enum: ['talk', 'explore', 'fight', 'choice'] },
          text: str,
          readAloud: str,
          monsters: { type: 'array', items: obj({ name: str, count: int }) },
        }),
      },
    }),
  },
});

export interface DraftScene {
  kind: SceneKind;
  text: string;
  readAloud: string;
  groups: { monsterId: string; count: number }[];
  /** the simulator's verdict, once checked */
  tier?: string;
  /** what Augury changed about the fight, if anything */
  note?: string;
}

export interface DraftSession {
  act: number;
  title: string;
  summary: string;
  level: number;
  scenes: DraftScene[];
}

/** A plan that has been checked and tidied, ready to be merged. */
export interface PlanDraft {
  title: string;
  pitch: string;
  overview: string;
  tone: string;
  startLevel: number;
  endLevel: number;
  threads: Omit<Thread, 'id' | 'open' | 'filled' | 'since'>[];
  cast: Omit<Entity, 'id' | 'gone' | 'since'>[];
  acts: { title: string; summary: string }[];
  sessions: DraftSession[];
  /** monster names Claude used that aren't in Augury's list; those fights are dropped */
  unknownMonsters: string[];
}

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const whole = (v: unknown, lo: number, hi: number, or: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or;
const arr = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)) : [];
const SCENES = new Set<SceneKind>(['talk', 'explore', 'fight', 'choice']);

/**
 * Checks what Claude sent back and keeps only what fits. `findMonster` turns a monster's name
 * into Augury's id, or null when there's no such monster.
 */
export function readPlan(raw: unknown, findMonster: (name: string) => string | null): PlanDraft | string {
  if (!raw || typeof raw !== 'object') return 'The plan came back empty.';
  const p = raw as Record<string, unknown>;
  const unknownMonsters = new Set<string>();

  const threads: PlanDraft['threads'] = [];
  for (const t of arr(p.threads).slice(0, 12)) {
    const title = text(t.title, 120);
    if (!title || threads.some((x) => x.title.toLowerCase() === title.toLowerCase())) continue;
    const clock = [0, 4, 6, 8].includes(t.clock as number) ? (t.clock as number) : 0;
    threads.push({ title, truth: text(t.truth, 2000), clock, strikes: clock ? text(t.strikes, 300) : '' });
  }

  const cast: PlanDraft['cast'] = [];
  for (const e of arr(p.cast).slice(0, 60)) {
    const name = text(e.name, 80);
    if (!name || cast.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    cast.push({
      name,
      kind: ENTITY_KINDS.some((k) => k.id === e.kind) ? (e.kind as EntityKind) : 'person',
      blurb: text(e.blurb, 300),
      wants: text(e.wants, 300),
      secret: text(e.secret, 1500),
      stance: STANCES.includes(e.stance as Stance) ? (e.stance as Stance) : 'neutral',
    });
  }

  const startLevel = whole(p.startLevel, 1, 20, 1);
  const sessions = readSessions(p.sessions, findMonster, startLevel, unknownMonsters);

  if (!sessions.length) return 'The plan came back without any sessions in it.';

  return {
    title: text(p.title, 100) || 'Untitled campaign',
    pitch: text(p.pitch, 2500),
    overview: text(p.overview, 5000),
    tone: text(p.tone, 150),
    startLevel,
    endLevel: Math.max(startLevel, whole(p.endLevel, 1, 20, startLevel)),
    threads,
    cast,
    acts: arr(p.acts)
      .slice(0, 8)
      .map((a) => ({ title: text(a.title, 100), summary: text(a.summary, 1500) }))
      .filter((a) => a.title),
    sessions,
    unknownMonsters: [...unknownMonsters],
  };
}

/**
 * Reads the sessions of a plan, in order, keeping only what fits. Monster names Augury doesn't
 * know go into `unknown`, and the fight goes ahead without them.
 */
export function readSessions(raw: unknown, findMonster: (name: string) => string | null, startLevel: number, unknown: Set<string>): DraftSession[] {
  return arr(raw)
    .slice(0, 24)
    .sort((a, b) => whole(a.number, 0, 999, 0) - whole(b.number, 0, 999, 0))
    .map((s) => ({
      act: whole(s.act, 1, 12, 1),
      title: text(s.title, 100),
      summary: text(s.summary, 1500),
      level: whole(s.level, 1, 20, startLevel),
      scenes: arr(s.scenes)
        .slice(0, 10)
        .map((sc) => {
          const groups: DraftScene['groups'] = [];
          for (const m of arr(sc.monsters).slice(0, 6)) {
            const name = text(m.name, 60);
            if (!name) continue;
            const id = findMonster(name);
            if (!id) {
              unknown.add(name);
              continue;
            }
            const count = whole(m.count, 1, 20, 1);
            const same = groups.find((g) => g.monsterId === id);
            if (same) same.count = Math.min(20, same.count + count);
            else groups.push({ monsterId: id, count });
          }
          return {
            kind: SCENES.has(sc.kind as SceneKind) ? (sc.kind as SceneKind) : 'explore',
            text: text(sc.text, 600),
            readAloud: text(sc.readAloud, 1500),
            groups,
          };
        })
        .filter((sc) => sc.text),
    }))
    .filter((s) => s.title && s.scenes.length);
}

/** Puts a plan's sessions into the campaign as planned scenes, from session `base` on. */
export function placeScenes(c: Campaign, sessions: DraftSession[], base: number, now: number, ids: () => string): Campaign {
  let next = c;
  let tick = 0;
  sessions.forEach((s, i) => {
    const session = base + i;
    for (const sc of s.scenes) {
      const l = link(sc.text, next, ids);
      const plan: PlannedScene = { session, kind: sc.kind, readAloud: sc.readAloud };
      if (sc.groups.length) {
        plan.fight = { level: s.level, groups: sc.groups.map((g) => ({ ...g })) };
        if (sc.tier) plan.fight.tier = sc.tier;
        if (sc.note) plan.fight.note = sc.note;
      }
      next = {
        ...next,
        threads: [...next.threads, ...l.newThreads],
        entities: [...next.entities, ...l.newEntities],
        points: [
          ...next.points,
          { id: ids(), session: c.session, at: now + tick++, kind: 'idea', text: l.text, threads: l.threads, cast: l.cast, plan },
        ],
      };
    }
  });
  return next;
}

/** The first session a new plan should fill: this one if nothing has happened in it yet, otherwise the next. */
export function planStart(c: Campaign): number {
  return c.points.some((p) => p.session === c.session && inStory(p)) ? c.session + 1 : c.session;
}

/** How many planned scenes a new plan would replace. */
export const plannedScenes = (c: Campaign): Point[] => c.points.filter((p) => p.kind === 'idea' && p.plan);

const isStub = (e: Entity): boolean => !e.blurb.trim() && !e.wants.trim() && !e.secret.trim();
const fill = (mine: string, theirs: string): string => (mine.trim() ? mine : theirs);

/**
 * Merges a plan into the campaign. What the DM wrote is kept: a person or thread they already
 * have only gets blanks filled in, and nothing that has happened is touched. The scenes from an
 * earlier plan that haven't happened yet are replaced; the DM's own ideas stay.
 */
export function applyPlan(c: Campaign, d: PlanDraft, now: number = Date.now(), ids: () => string = uid): Campaign {
  const base = planStart(c);

  const threads = c.threads.map((t) => ({ ...t }));
  for (const t of d.threads) {
    const mine = threads.find((x) => x.title.toLowerCase() === t.title.toLowerCase());
    if (mine) {
      mine.truth = fill(mine.truth, t.truth);
      if (mine.clock === 0 && t.clock > 0) Object.assign(mine, { clock: t.clock, filled: 0, strikes: fill(mine.strikes, t.strikes) });
    } else {
      threads.push({ ...newThread(t.title, c.session, ids()), truth: t.truth, clock: t.clock, strikes: t.strikes });
    }
  }

  const entities = c.entities.map((e) => ({ ...e }));
  for (const e of d.cast) {
    const mine = entities.find((x) => x.name.toLowerCase() === e.name.toLowerCase());
    if (mine && isStub(mine)) Object.assign(mine, { kind: e.kind, stance: e.stance, blurb: e.blurb, wants: e.wants, secret: e.secret });
    else if (mine) Object.assign(mine, { blurb: fill(mine.blurb, e.blurb), wants: fill(mine.wants, e.wants), secret: fill(mine.secret, e.secret) });
    else entities.push({ ...newEntity(e.name, c.session, ids(), e.kind), blurb: e.blurb, wants: e.wants, secret: e.secret, stance: e.stance });
  }

  const next = placeScenes({ ...c, threads, entities, points: c.points.filter((p) => !(p.kind === 'idea' && p.plan)) }, d.sessions, base, now, ids);

  const plan: CampaignPlan = {
    title: d.title,
    pitch: d.pitch,
    overview: d.overview,
    tone: d.tone,
    startLevel: d.startLevel,
    endLevel: d.endLevel,
    acts: d.acts,
    sessions: d.sessions.map((s, i) => ({ n: base + i, act: s.act, title: s.title, summary: s.summary, level: s.level })),
    made: now,
  };
  const name = !c.name.trim() || c.name.trim() === 'Untitled campaign' ? d.title : c.name;
  return { ...next, name, plan };
}

/** Planned scenes, grouped by the session they're for, in order. */
export function scenesBySession(c: Campaign): { session: number; points: Point[] }[] {
  const groups = new Map<number, Point[]>();
  for (const p of c.points) {
    if (p.kind !== 'idea' || !p.plan) continue;
    const list = groups.get(p.plan.session) ?? [];
    list.push(p);
    groups.set(p.plan.session, list);
  }
  return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([session, points]) => ({ session, points }));
}
