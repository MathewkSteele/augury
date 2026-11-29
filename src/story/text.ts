import type { Campaign, Entity, Thread } from './types';

/**
 * Points are typed with `@name` for a person or place and `#thread` for a plot line.
 * They are stored with ids (`@{id}`, `#{id}`) so that renaming someone renames them everywhere.
 */

export const uid = (): string => Math.random().toString(36).slice(2, 10);

const WORD = String.raw`[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*`;
const MENTION = new RegExp(String.raw`(?<![\p{L}\p{N}@#])([@#])(?:\[([^\]\n]{1,60})\]|(${WORD}))`, 'gu');
const BARE = new RegExp(`^${WORD}$`, 'u');
const TOKEN = /([@#])\{([a-z0-9-]+)\}/g;
const LETTER = /[\p{L}\p{N}]/u;

const tidy = (s: string): string => s.replace(/\s+/g, ' ').trim();
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
const capital = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function newThread(title: string, since: number, id: string): Thread {
  return { id, title, truth: '', open: true, clock: 0, filled: 0, strikes: '', since };
}

export function newEntity(name: string, since: number, id: string, kind: Entity['kind'] = 'person'): Entity {
  return { id, name, kind, blurb: '', wants: '', secret: '', stance: 'neutral', gone: false, since };
}

/** A name can be written without brackets when it is one word and would not be read as a possessive. */
export function needsBrackets(name: string): boolean {
  return !BARE.test(name) || /['’]s$/i.test(name);
}

export function mark(sigil: '@' | '#', name: string): string {
  return needsBrackets(name) ? `${sigil}[${name}]` : `${sigil}${name}`;
}

export interface Linked {
  text: string;
  threads: string[];
  cast: string[];
  newThreads: Thread[];
  newEntities: Entity[];
}

/** Turn typed text into stored text, creating whoever and whatever is named for the first time. */
export function link(raw: string, c: Campaign, ids: () => string = uid): Linked {
  const newThreads: Thread[] = [];
  const newEntities: Entity[] = [];
  const threads: string[] = [];
  const cast: string[] = [];
  const names = (sigil: string): { id: string; name: string }[] =>
    sigil === '@'
      ? [...c.entities, ...newEntities].map((e) => ({ id: e.id, name: e.name }))
      : [...c.threads, ...newThreads].map((t) => ({ id: t.id, name: t.title }));

  let out = '';
  let last = 0;
  for (const m of raw.matchAll(MENTION)) {
    const at = m.index ?? 0;
    if (at < last) continue;
    const sigil = m[1] as '@' | '#';
    const known = names(sigil);
    let name = '';
    let end = at + m[0].length;
    let id: string | undefined;

    if (m[2] !== undefined) {
      name = tidy(m[2]);
      if (!name) continue;
      id = known.find((k) => same(k.name, name))?.id;
    } else {
      // An unbracketed mention may still be a known name of several words: "@Lady Ashe".
      const rest = raw.slice(at + 1);
      const longest = known
        .filter((k) => rest.toLowerCase().startsWith(k.name.toLowerCase()) && !LETTER.test(rest[k.name.length] ?? ''))
        .sort((a, b) => b.name.length - a.name.length)[0];
      if (longest) {
        id = longest.id;
        end = at + 1 + longest.name.length;
      } else {
        name = m[3];
        const possessive = /^(.+)['’]s$/i.exec(name);
        if (possessive) {
          name = possessive[1];
          end = at + 1 + name.length;
        }
        id = known.find((k) => same(k.name, name))?.id;
      }
    }

    if (!id) {
      id = ids();
      if (sigil === '@') newEntities.push(newEntity(capital(name), c.session, id));
      else newThreads.push(newThread(capital(name), c.session, id));
    }
    const list = sigil === '@' ? cast : threads;
    if (!list.includes(id)) list.push(id);
    out += `${raw.slice(last, at)}${sigil}{${id}}`;
    last = end;
  }
  out += raw.slice(last);
  return { text: tidy(out), threads, cast, newThreads, newEntities };
}

export type Segment = { type: 'text'; value: string } | { type: 'entity' | 'thread'; id: string; value: string; known: boolean };

/** Stored text split into plain runs and mentions, for drawing. */
export function segments(text: string, c: Campaign): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ type: 'text', value: text.slice(last, at) });
    if (m[1] === '@') {
      const e = c.entities.find((x) => x.id === m[2]);
      out.push({ type: 'entity', id: m[2], value: e?.name ?? 'someone', known: !!e });
    } else {
      const t = c.threads.find((x) => x.id === m[2]);
      out.push({ type: 'thread', id: m[2], value: t?.title ?? 'a thread', known: !!t });
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ type: 'text', value: text.slice(last) });
  return out;
}

/** Stored text back to what was typed, for editing. */
export function toRaw(text: string, c: Campaign): string {
  return segments(text, c)
    .map((s) => (s.type === 'text' ? s.value : s.known ? mark(s.type === 'entity' ? '@' : '#', s.value) : s.value))
    .join('');
}

/**
 * Stored text as a sentence to read aloud: names in place, and thread tags that were
 * only hung on the end of the line dropped.
 */
export function plain(text: string, c: Campaign): string {
  const segs = segments(text, c);
  while (segs.length) {
    const tail = segs[segs.length - 1];
    if (tail.type === 'thread' || (tail.type === 'text' && !tail.value.trim())) segs.pop();
    else break;
  }
  return tidy(segs.map((s) => s.value).join(''));
}

/** Typed text as the sentence it will read as once added, new names included. */
export function preview(raw: string, c: Campaign): string {
  const l = link(raw, c);
  return plain(l.text, { ...c, threads: [...c.threads, ...l.newThreads], entities: [...c.entities, ...l.newEntities] });
}

/**
 * Typed text split for drawing before it is added. A name the campaign does not have yet
 * comes back with `known: false` and its own spelling, so it can be shown as new.
 */
export function rawSegments(raw: string, c: Campaign): Segment[] {
  const l = link(raw, c);
  const fresh = new Set([...l.newEntities.map((e) => e.id), ...l.newThreads.map((t) => t.id)]);
  const all = { ...c, threads: [...c.threads, ...l.newThreads], entities: [...c.entities, ...l.newEntities] };
  return segments(l.text, all).map((s) => (s.type === 'text' ? s : { ...s, known: !fresh.has(s.id) }));
}

/** Typed text with the `@`, `#` and brackets taken off. */
export function stripMarks(raw: string): string {
  return raw.replace(/[@#]\[([^\]]+)\]/g, '$1').replace(/(?<![\p{L}\p{N}])[@#](?=[\p{L}\p{N}])/gu, '');
}

/**
 * Take one id's tokens out of a point, when the thing it pointed to is deleted. A name
 * used in the sentence stays as plain words; a thread tag hung on the end of the line goes.
 */
export function unlink(text: string, sigil: '@' | '#', id: string, name: string): string {
  let out = text;
  if (sigil === '#') out = out.replace(new RegExp(`\\s*#\\{${id}\\}(?=(?:\\s*#\\{[a-z0-9-]+\\})*\\s*$)`, 'g'), '');
  return tidy(out.split(`${sigil}{${id}}`).join(name));
}

export interface Completion {
  sigil: '@' | '#';
  /** where the sigil sits in the text */
  start: number;
  options: string[];
}

/** The names that could finish the mention being typed at the caret, if one is being typed. */
export function completionAt(raw: string, caret: number, c: Campaign, lastSeen?: Map<string, number>): Completion | null {
  const before = raw.slice(0, caret);
  let start = -1;
  for (let i = before.length - 1; i >= 0 && before.length - i <= 44; i--) {
    const ch = before[i];
    if ((ch === '@' || ch === '#') && (i === 0 || !LETTER.test(before[i - 1]))) {
      start = i;
      break;
    }
    if (ch === ']' || ch === '\n') return null;
  }
  if (start < 0) return null;
  const sigil = before[start] as '@' | '#';
  let partial = before.slice(start + 1);
  const bracket = partial.startsWith('[');
  if (bracket) partial = partial.slice(1);
  const lower = partial.toLowerCase();
  const pool =
    sigil === '@'
      ? c.entities.map((e) => ({ id: e.id, name: e.name }))
      : c.threads.map((t) => ({ id: t.id, name: t.title }));
  const options = pool
    .filter((k) => {
      const n = k.name.toLowerCase();
      if (n.startsWith(lower)) return true;
      return !!lower && !lower.includes(' ') && n.split(/\s+/).some((w) => w.startsWith(lower));
    })
    .sort(
      (a, b) =>
        Number(b.name.toLowerCase().startsWith(lower)) - Number(a.name.toLowerCase().startsWith(lower)) ||
        (lastSeen?.get(b.id) ?? 0) - (lastSeen?.get(a.id) ?? 0) ||
        a.name.localeCompare(b.name),
    )
    .map((k) => k.name);
  if (!options.length) return null;
  if (options.length === 1 && same(options[0], partial)) return null;
  return { sigil, start, options: options.slice(0, 7) };
}

/** Finish the mention at the caret with a chosen name. */
export function complete(raw: string, caret: number, comp: Completion, name: string): { raw: string; caret: number } {
  const inserted = `${mark(comp.sigil, name)} `;
  const after = raw.slice(caret).replace(/^\s/, '');
  return { raw: raw.slice(0, comp.start) + inserted + after, caret: comp.start + inserted.length };
}
