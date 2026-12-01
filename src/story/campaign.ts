import { link, newEntity, newThread, uid, unlink } from './text';
import {
  ENTITY_KINDS,
  OPEN_KINDS,
  POINT_KINDS,
  STANCES,
  SCENE_KINDS,
  type Campaign,
  type CampaignPlan,
  type Entity,
  type EntityKind,
  type PartyMember,
  type PlannedScene,
  type Point,
  type PointKind,
  type SceneKind,
  type Stance,
  type Thread,
} from './types';

/** Every change to a campaign is a plain function from one campaign to the next. */

export function emptyCampaign(now: number = Date.now()): Campaign {
  return { name: 'Untitled campaign', session: 1, sessions: [{ n: 1, started: now }], points: [], threads: [], entities: [] };
}

export function isEmpty(c: Campaign): boolean {
  return !c.points.length && !c.threads.length && !c.entities.length;
}

/** `? ` at the start of a line means a loose end and `! ` a choice, whatever kind is selected. */
export function readPrefix(raw: string, kind: PointKind): { raw: string; kind: PointKind } {
  const m = /^([?!])\s+(.*)$/s.exec(raw.trim());
  if (!m) return { raw: raw.trim(), kind };
  return { raw: m[2], kind: m[1] === '?' ? 'loose' : 'choice' };
}

export function addPoint(c: Campaign, typed: string, chosen: PointKind = 'beat', now: number = Date.now(), ids: () => string = uid): Campaign {
  const { raw, kind } = readPrefix(typed, chosen);
  if (!raw) return c;
  const l = link(raw, c, ids);
  const point: Point = { id: ids(), session: c.session, at: now, kind, text: l.text, threads: l.threads, cast: l.cast };
  return {
    ...c,
    points: [...c.points, point],
    threads: [...c.threads, ...l.newThreads],
    entities: [...c.entities, ...l.newEntities],
  };
}

export function editPoint(c: Campaign, id: string, raw: string, ids: () => string = uid): Campaign {
  const text = raw.trim();
  if (!text || !c.points.some((p) => p.id === id)) return c;
  const l = link(text, c, ids);
  return {
    ...c,
    points: c.points.map((p) => (p.id === id ? { ...p, text: l.text, threads: l.threads, cast: l.cast } : p)),
    threads: [...c.threads, ...l.newThreads],
    entities: [...c.entities, ...l.newEntities],
  };
}

export function patchPoint(c: Campaign, id: string, patch: Partial<Pick<Point, 'kind' | 'settled'>>): Campaign {
  return {
    ...c,
    points: c.points.map((p) => {
      if (p.id !== id) return p;
      const next = { ...p, ...patch };
      if (!OPEN_KINDS.includes(next.kind)) delete next.settled;
      return next;
    }),
  };
}

export function removePoint(c: Campaign, id: string): Campaign {
  return { ...c, points: c.points.filter((p) => p.id !== id) };
}

export function addThread(c: Campaign, title: string, ids: () => string = uid): Campaign {
  const name = title.replace(/\s+/g, ' ').trim();
  if (!name || c.threads.some((t) => t.title.toLowerCase() === name.toLowerCase())) return c;
  return { ...c, threads: [...c.threads, newThread(name, c.session, ids())] };
}

export function patchThread(c: Campaign, id: string, patch: Partial<Omit<Thread, 'id' | 'since'>>): Campaign {
  return {
    ...c,
    threads: c.threads.map((t) => {
      if (t.id !== id) return t;
      const next = { ...t, ...patch };
      const title = next.title.replace(/\s+/g, ' ').trim();
      const taken = c.threads.some((o) => o.id !== id && o.title.toLowerCase() === title.toLowerCase());
      next.title = title && !taken ? title : t.title;
      next.clock = Math.max(0, Math.min(12, Math.round(next.clock) || 0));
      next.filled = Math.max(0, Math.min(next.clock, Math.round(next.filled) || 0));
      return next;
    }),
  };
}

export function tickThread(c: Campaign, id: string, by = 1): Campaign {
  const t = c.threads.find((x) => x.id === id);
  return t ? patchThread(c, id, { filled: t.filled + by }) : c;
}

export function removeThread(c: Campaign, id: string): Campaign {
  const t = c.threads.find((x) => x.id === id);
  if (!t) return c;
  return {
    ...c,
    threads: c.threads.filter((x) => x.id !== id),
    points: c.points.map((p) =>
      p.threads.includes(id) ? { ...p, text: unlink(p.text, '#', id, t.title), threads: p.threads.filter((x) => x !== id) } : p,
    ),
  };
}

export function addEntity(c: Campaign, name: string, kind: EntityKind = 'person', ids: () => string = uid): Campaign {
  const clean = name.replace(/\s+/g, ' ').trim();
  if (!clean || c.entities.some((e) => e.name.toLowerCase() === clean.toLowerCase())) return c;
  return { ...c, entities: [...c.entities, newEntity(clean, c.session, ids(), kind)] };
}

export function patchEntity(c: Campaign, id: string, patch: Partial<Omit<Entity, 'id' | 'since'>>): Campaign {
  return {
    ...c,
    entities: c.entities.map((e) => {
      if (e.id !== id) return e;
      const next = { ...e, ...patch };
      const name = next.name.replace(/\s+/g, ' ').trim();
      const taken = c.entities.some((o) => o.id !== id && o.name.toLowerCase() === name.toLowerCase());
      next.name = name && !taken ? name : e.name;
      return next;
    }),
  };
}

export function removeEntity(c: Campaign, id: string): Campaign {
  const e = c.entities.find((x) => x.id === id);
  if (!e) return c;
  return {
    ...c,
    entities: c.entities.filter((x) => x.id !== id),
    points: c.points.map((p) =>
      p.cast.includes(id) ? { ...p, text: unlink(p.text, '@', id, e.name), cast: p.cast.filter((x) => x !== id) } : p,
    ),
  };
}

/** An idea is a note of something that might happen. It is not part of the story until it does. */
export const inStory = (p: Point): boolean => p.kind !== 'idea';

/** An idea came true at the table: it becomes a beat, as the latest thing in the current session. */
export function happened(c: Campaign, id: string, now: number = Date.now()): Campaign {
  const p = c.points.find((x) => x.id === id);
  if (!p || p.kind !== 'idea') return c;
  // Once it's happened it's part of the story, and the planning notes have done their job.
  const { plan: _plan, ...rest } = p;
  return { ...c, points: [...c.points.filter((x) => x.id !== id), { ...rest, kind: 'beat', session: c.session, at: now }] };
}

/** A new session starts only once something has happened in the current one. */
export function canStartSession(c: Campaign): boolean {
  return c.points.some((p) => p.session === c.session && inStory(p));
}

export function startSession(c: Campaign, now: number = Date.now()): Campaign {
  if (!canStartSession(c)) return c;
  const n = c.session + 1;
  return { ...c, session: n, sessions: [...c.sessions, { n, started: now }] };
}

/** The last session each thread and each person or place appeared in. */
export function lastSeen(c: Campaign): Map<string, number> {
  const seen = new Map<string, number>();
  for (const t of c.threads) seen.set(t.id, t.since);
  for (const e of c.entities) seen.set(e.id, e.since);
  for (const p of c.points) {
    if (!inStory(p)) continue;
    for (const id of [...p.threads, ...p.cast]) if ((seen.get(id) ?? 0) < p.session) seen.set(id, p.session);
  }
  return seen;
}

/** How many points in the story mention this thread, person or place. Ideas do not count. */
export function countFor(c: Campaign, id: string): number {
  return c.points.filter((p) => inStory(p) && (p.threads.includes(id) || p.cast.includes(id))).length;
}

export const isOpen = (p: Point): boolean => OPEN_KINDS.includes(p.kind) && !p.settled;

// ---------- reading a backup file ----------

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v: unknown, lo: number, hi: number, or: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or;
const idOf = (v: unknown): string | null => (typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? v : null);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const rec = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/**
 * Rebuild a campaign from parsed JSON, keeping only what belongs in one.
 * A backup file is outside data: nothing in it is trusted to have the right shape.
 */
export function readCampaign(data: unknown): Campaign | null {
  const root = rec(data);
  const src = root && rec(root.campaign) ? rec(root.campaign)! : root;
  if (!src || !Array.isArray(src.points)) return null;

  const threads: Thread[] = [];
  for (const raw of list(src.threads).slice(0, 2000)) {
    const t = rec(raw);
    const id = t && idOf(t.id);
    if (!t || !id || threads.some((x) => x.id === id)) continue;
    const clock = int(t.clock, 0, 12, 0);
    threads.push({
      id,
      title: str(t.title, 120) || 'Untitled thread',
      truth: str(t.truth, 4000),
      open: t.open !== false,
      clock,
      filled: int(t.filled, 0, clock, 0),
      strikes: str(t.strikes, 400),
      since: int(t.since, 1, 9999, 1),
    });
  }

  const entities: Entity[] = [];
  for (const raw of list(src.entities).slice(0, 5000)) {
    const e = rec(raw);
    const id = e && idOf(e.id);
    if (!e || !id || entities.some((x) => x.id === id)) continue;
    entities.push({
      id,
      name: str(e.name, 120) || 'Unnamed',
      kind: ENTITY_KINDS.some((k) => k.id === e.kind) ? (e.kind as EntityKind) : 'person',
      blurb: str(e.blurb, 400),
      wants: str(e.wants, 400),
      secret: str(e.secret, 4000),
      stance: STANCES.includes(e.stance as Stance) ? (e.stance as Stance) : 'neutral',
      gone: e.gone === true,
      since: int(e.since, 1, 9999, 1),
    });
  }

  const threadIds = new Set(threads.map((t) => t.id));
  const entityIds = new Set(entities.map((e) => e.id));
  const points: Point[] = [];
  for (const raw of list(src.points).slice(0, 50000)) {
    const p = rec(raw);
    const id = p && idOf(p.id);
    const text = p ? str(p.text, 4000).trim() : '';
    if (!p || !id || !text || points.some((x) => x.id === id)) continue;
    const kind = POINT_KINDS.some((k) => k.id === p.kind) ? (p.kind as PointKind) : 'beat';
    const point: Point = {
      id,
      session: int(p.session, 1, 9999, 1),
      at: int(p.at, 0, 8.64e15, 0),
      kind,
      text,
      threads: list(p.threads).filter((x): x is string => typeof x === 'string' && threadIds.has(x)),
      cast: list(p.cast).filter((x): x is string => typeof x === 'string' && entityIds.has(x)),
    };
    if (OPEN_KINDS.includes(kind) && p.settled === true) point.settled = true;
    const scene = kind === 'idea' ? readScene(p.plan) : undefined;
    if (scene) point.plan = scene;
    points.push(point);
  }

  const highest = Math.max(1, ...points.map((p) => p.session));
  const session = Math.max(highest, int(src.session, 1, 9999, highest));
  const given = new Map<number, number>();
  for (const raw of list(src.sessions)) {
    const s = rec(raw);
    if (s) given.set(int(s.n, 1, 9999, 0), int(s.started, 0, 8.64e15, 0));
  }
  const sessions = Array.from({ length: session }, (_, i) => ({ n: i + 1, started: given.get(i + 1) ?? 0 }));

  const out: Campaign = { name: str(src.name, 120) || 'Untitled campaign', session, sessions, points, threads, entities };
  const plan = readPlanRecord(src.plan);
  if (plan) out.plan = plan;
  const party = list(src.party)
    .map(rec)
    .filter((m): m is Record<string, unknown> => !!m && !!str(m.name, 120).trim())
    .slice(0, 12)
    .map((m) => {
      const member: PartyMember = { name: str(m.name, 120).trim(), about: str(m.about, 1500) };
      const hero = str(m.hero, 40);
      if (/^[a-z0-9-]+$/.test(hero)) member.hero = hero;
      return member;
    });
  if (party.length) out.party = party;
  return out;
}

const SCENE_IDS = new Set(SCENE_KINDS.map((k) => k.id));

function readScene(raw: unknown): PlannedScene | undefined {
  const s = rec(raw);
  if (!s) return undefined;
  const scene: PlannedScene = {
    session: int(s.session, 1, 9999, 1),
    kind: SCENE_IDS.has(s.kind as SceneKind) ? (s.kind as SceneKind) : 'explore',
    readAloud: str(s.readAloud, 2000),
  };
  const f = rec(s.fight);
  if (f) {
    const groups = list(f.groups)
      .map(rec)
      .filter((g): g is Record<string, unknown> => !!g && typeof g.monsterId === 'string' && /^[a-z0-9-]{1,60}$/.test(g.monsterId))
      .map((g) => ({ monsterId: g.monsterId as string, count: int(g.count, 1, 40, 1) }))
      .slice(0, 8);
    if (groups.length) {
      scene.fight = { level: int(f.level, 1, 20, 1), groups };
      const tier = str(f.tier, 20);
      const note = str(f.note, 300);
      if (tier) scene.fight.tier = tier;
      if (note) scene.fight.note = note;
    }
  }
  return scene;
}

function readPlanRecord(raw: unknown): CampaignPlan | undefined {
  const p = rec(raw);
  if (!p) return undefined;
  const acts = list(p.acts)
    .map(rec)
    .filter((a): a is Record<string, unknown> => !!a)
    .slice(0, 12)
    .map((a) => ({ title: str(a.title, 120), summary: str(a.summary, 2000) }));
  const sessions = list(p.sessions)
    .map(rec)
    .filter((s): s is Record<string, unknown> => !!s)
    .slice(0, 60)
    .map((s) => ({
      n: int(s.n, 1, 9999, 1),
      act: int(s.act, 1, 12, 1),
      title: str(s.title, 120),
      summary: str(s.summary, 2000),
      level: int(s.level, 1, 20, 1),
    }));
  const out: CampaignPlan = {
    title: str(p.title, 120),
    pitch: str(p.pitch, 3000),
    overview: str(p.overview, 6000),
    tone: str(p.tone, 200),
    startLevel: int(p.startLevel, 1, 20, 1),
    endLevel: int(p.endLevel, 1, 20, 1),
    acts,
    sessions,
    made: int(p.made, 0, 8.64e15, 0),
  };
  const bent = rec(p.bent);
  if (bent) out.bent = { at: int(bent.at, 0, 8.64e15, 0), after: int(bent.after, 0, 9999, 0) };
  return out;
}
