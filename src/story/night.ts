/**
 * Game night: everything about the session being played, pulled together for one screen. The
 * scenes planned for it, who's in them, what was written so far tonight, what to remind the
 * players of from last time, and ending the night.
 */
import { addEntity, canStartSession, inStory, patchEntity, startSession } from './campaign';
import { recap, type Recap } from './recap';
import type { Campaign, Entity, Point, Thread } from './types';

export interface Tonight {
  session: number;
  /** the plan's entry for this session, if there's a plan */
  title: string;
  summary: string;
  level: number | null;
  /** planned scenes still waiting, in the order they were planned */
  scenes: Point[];
  /** what's been written in this session so far, oldest first */
  written: Point[];
  /** the campaign pitch, to read before the very first session */
  pitch: string;
  /** what happened last session, to remind the players of; null before session 2 */
  last: Recap | null;
}

export function tonight(c: Campaign): Tonight {
  const n = c.session;
  const planned = c.plan?.sessions.find((s) => s.n === n);
  const written = c.points.filter((p) => p.session === n && inStory(p));
  return {
    session: n,
    title: planned?.title ?? '',
    summary: planned?.summary ?? '',
    level: planned?.level ?? null,
    scenes: c.points.filter((p) => p.kind === 'idea' && p.plan?.session === n),
    written,
    pitch: n === 1 && !written.length ? (c.plan?.pitch ?? '') : '',
    last: n > 1 ? recap(c, n - 1) : null,
  };
}

/** The people, places and threads a scene names, in the order they're named. */
export function sceneCast(p: Point, c: Campaign): { entities: Entity[]; threads: Thread[] } {
  return {
    entities: p.cast.map((id) => c.entities.find((e) => e.id === id)).filter((e): e is Entity => !!e),
    threads: p.threads.map((id) => c.threads.find((t) => t.id === id)).filter((t): t is Thread => !!t),
  };
}

/** Moves the scenes nobody got to from this session to the next one. */
export function carryOver(c: Campaign): Campaign {
  const n = c.session;
  return {
    ...c,
    points: c.points.map((p) => (p.kind === 'idea' && p.plan?.session === n ? { ...p, plan: { ...p.plan, session: n + 1 } } : p)),
  };
}

/**
 * Ends tonight's session: unplayed scenes move to the next one if asked, and the next session
 * starts. Nothing changes if nothing was written tonight, the same rule as Start session.
 */
export function endNight(c: Campaign, carry: boolean, now: number = Date.now()): Campaign {
  if (!canStartSession(c)) return c;
  return startSession(carry ? carryOver(c) : c, now);
}

export interface Npc {
  name: string;
  /** what they look like at a glance */
  look: string;
  /** how they talk and carry themselves */
  voice: string;
  wants: string;
  secret: string;
  /** something they might say, in their own words */
  line: string;
}

export interface Place {
  name: string;
  /** what the party notices first, to read out */
  first: string;
  /** who's there */
  who: string;
  /** what could go wrong here */
  trouble: string;
}

const str = { type: 'string' } as const;
const obj = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

export const NPC_SCHEMA = obj({ name: str, look: str, voice: str, wants: str, secret: str, line: str });
export const PLACE_SCHEMA = obj({ name: str, first: str, who: str, trouble: str });

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const parse = (raw: string): Record<string, unknown> | null => {
  try {
    const j = JSON.parse(raw) as unknown;
    return j && typeof j === 'object' && !Array.isArray(j) ? (j as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

/** Reads a made-up person back from the model's JSON, or null if it isn't one. */
export function readNpc(raw: string): Npc | null {
  const j = parse(raw);
  const name = j && text(j.name, 80).replace(/^@\[|\]$/g, '');
  if (!j || !name) return null;
  return { name, look: text(j.look, 300), voice: text(j.voice, 300), wants: text(j.wants, 300), secret: text(j.secret, 400), line: text(j.line, 300) };
}

/** Reads a made-up place back from the model's JSON, or null if it isn't one. */
export function readPlace(raw: string): Place | null {
  const j = parse(raw);
  const name = j && text(j.name, 80).replace(/^@\[|\]$/g, '');
  if (!j || !name) return null;
  return { name, first: text(j.first, 600), who: text(j.who, 300), trouble: text(j.trouble, 300) };
}

/** Puts a person made up at the table into the cast, with what's known about them. */
export function addNpc(c: Campaign, npc: Npc): Campaign {
  const next = addEntity(c, npc.name, 'person');
  const e = next.entities.find((x) => x.name.toLowerCase() === npc.name.toLowerCase());
  if (next === c || !e) return c;
  const blurb = [npc.look, npc.voice].filter(Boolean).join(' ').slice(0, 400);
  return patchEntity(next, e.id, { blurb, wants: npc.wants, secret: npc.secret });
}

/** Puts a place made up at the table into the campaign. */
export function addPlace(c: Campaign, place: Place): Campaign {
  const next = addEntity(c, place.name, 'place');
  const e = next.entities.find((x) => x.name.toLowerCase() === place.name.toLowerCase());
  if (next === c || !e) return c;
  return patchEntity(next, e.id, { blurb: [place.first, place.who].filter(Boolean).join(' ').slice(0, 400), secret: place.trouble });
}

export type OffScriptKind = 'person' | 'place' | 'next' | 'ask';

export interface OffScriptAsk {
  kind: OffScriptKind;
  /** what's shown above the answer */
  label: string;
  prompt: string;
  schema?: Record<string, unknown>;
}

/**
 * The quick asks for when the players go somewhere nobody planned. Each says the players are
 * waiting and keeps the answer short, and names the scene they were in, if there is one.
 */
export function offScriptAsk(kind: OffScriptKind, scene: Point | null, c: Campaign, question = ''): OffScriptAsk {
  const where = scene
    ? `The scene I planned for right now was this (my prep notes, not what has happened): ${scene.text.replace(/[@#]\{([a-z0-9-]+)\}/g, (_m, id: string) => {
        const e = c.entities.find((x) => x.id === id);
        const t = c.threads.find((x) => x.id === id);
        return e ? `@[${e.name}]` : t ? `#[${t.title}]` : '';
      })}`
    : 'I have no scene planned for right now.';
  const head = `We're playing session ${c.session} right now and the players are waiting on me, so be quick and keep it short. ${where}`;
  if (kind === 'person') {
    return {
      kind,
      label: 'Someone new',
      schema: NPC_SCHEMA,
      prompt: `${head}\n\nThe players just started talking to someone I hadn't planned. Make that person up so I can play them straight away, fitting where we are. A name nobody in the notes has. "look" is one short sentence. "voice" is one short sentence on how they talk or carry themselves that I can act out. "wants" and "secret" are a few words each, and the secret should tie into something in the notes if it can. "line" is one thing they'd say when the party first speaks to them, in their own words.`,
    };
  }
  if (kind === 'place') {
    return {
      kind,
      label: 'A place',
      schema: PLACE_SCHEMA,
      prompt: `${head}\n\nThe players just went somewhere I hadn't planned. Make the place up, fitting where we are. A name. "first" is what they notice as they walk in, two or three sentences I can read out, to the players as "you". "who" is who's there, in a sentence. "trouble" is one thing that could go wrong here, tied to the notes if it can be.`,
    };
  }
  if (kind === 'next') {
    return {
      kind,
      label: 'What happens now?',
      prompt: `${head}\n\nThe players have gone off my plan and I need something to happen. Give me three different things that could happen in the next few minutes, each on its own line starting with "- ", one or two sentences each. At least one should push them back toward the plan without forcing it. Nothing else.`,
    };
  }
  return {
    kind,
    label: question.trim(),
    prompt: `${head}\n\nThe players want to do this: ${question.trim()}\n\nTell me how to handle it in under 80 words. If it needs a roll, say which roll and a fair DC (the number they have to reach). If there are a couple of ways it could go, put each on its own line starting with "- ".`,
  };
}
