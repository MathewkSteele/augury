import { inStory, isOpen, lastSeen } from './campaign';
import { mark, plain, toRaw } from './text';
import type { Campaign } from './types';

/**
 * "What next" is read off the campaign's own notes by fixed rules. Nothing here invents
 * story: it points at what the DM already wrote and has not paid off yet.
 */

export type PromptTag = 'Clock' | 'Loose end' | 'Choice' | 'Gone quiet' | 'Unseen' | 'Secret' | 'Housekeeping';

export interface Prompt {
  id: string;
  tag: PromptTag;
  /** higher comes first */
  weight: number;
  text: string;
  ref?: { type: 'thread' | 'entity' | 'point'; id: string };
  /** a one-click answer: advance the thread's clock, or mark the point settled */
  act?: 'tick' | 'settle';
}

/** Sessions a thread or person can go unmentioned before the DM is reminded of them. */
export const QUIET_AFTER = 2;

const sentence = (s: string): string => (/[.!?…"”')]$/.test(s) ? s : `${s}.`);

export function whatNext(c: Campaign): Prompt[] {
  const out: Prompt[] = [];
  const seen = lastSeen(c);
  const clocked = new Set<string>();

  for (const t of c.threads) {
    if (!t.open || t.clock <= 0) continue;
    if (t.filled >= t.clock) {
      clocked.add(t.id);
      out.push({
        id: `full-${t.id}`,
        tag: 'Clock',
        weight: 100,
        text: t.strikes
          ? `The clock on ${t.title} is full: ${sentence(t.strikes)} Put it on screen this session.`
          : `The clock on ${t.title} is full. Decide what breaks loose, and put it on screen this session.`,
        ref: { type: 'thread', id: t.id },
      });
    } else if (t.filled === t.clock - 1) {
      clocked.add(t.id);
      out.push({
        id: `near-${t.id}`,
        tag: 'Clock',
        weight: 90,
        text: t.strikes
          ? `${t.title} is one tick from striking: ${sentence(t.strikes)} Foreshadow it now.`
          : `${t.title} is one tick from striking. Foreshadow it now, and decide what it strikes.`,
        ref: { type: 'thread', id: t.id },
        act: 'tick',
      });
    }
  }

  for (const p of c.points) {
    if (!isOpen(p)) continue;
    const age = Math.min(5, c.session - p.session);
    const said = sentence(plain(p.text, c));
    if (p.kind === 'loose') {
      out.push({
        id: `loose-${p.id}`,
        tag: 'Loose end',
        weight: 60 + age * 5,
        text: `Still hanging since session ${p.session}: ${said}`,
        ref: { type: 'point', id: p.id },
        act: 'settle',
      });
    } else {
      out.push({
        id: `choice-${p.id}`,
        tag: 'Choice',
        weight: 50 + age * 5,
        text: `They chose, in session ${p.session}: ${said} Show what it cost or changed.`,
        ref: { type: 'point', id: p.id },
        act: 'settle',
      });
    }
  }

  for (const t of c.threads) {
    if (!t.open || clocked.has(t.id)) continue;
    const last = seen.get(t.id) ?? t.since;
    const gap = c.session - last;
    if (gap < QUIET_AFTER) continue;
    const canTick = t.clock > 0 && t.filled < t.clock;
    out.push({
      id: `cold-${t.id}`,
      tag: 'Gone quiet',
      weight: 40 + Math.min(5, gap) * 5,
      text: `Nothing has touched ${t.title} since session ${last}. ${
        canTick ? 'Tick its clock, or put it in front of them.' : 'Put it in front of them, or let it end off screen.'
      }`,
      ref: { type: 'thread', id: t.id },
      act: canTick ? 'tick' : undefined,
    });
  }

  for (const e of c.entities) {
    if (e.gone || !e.wants.trim() || (e.kind !== 'person' && e.kind !== 'faction')) continue;
    const last = seen.get(e.id) ?? e.since;
    const gap = c.session - last;
    if (gap < QUIET_AFTER) continue;
    out.push({
      id: `unseen-${e.id}`,
      tag: 'Unseen',
      weight: 30 + Math.min(5, gap) * 4,
      text: `${e.name} has not appeared since session ${last}. They want: ${sentence(e.wants.trim())} What have they done about it?`,
      ref: { type: 'entity', id: e.id },
    });
  }

  // Nothing is overdue before the first session: a secret needs a clue only once play has begun.
  const played = c.points.some(inStory);
  const secrets: Prompt[] = [];
  for (const t of played ? c.threads : []) {
    if (!t.open || !t.truth.trim()) continue;
    if (c.points.some((p) => p.kind === 'clue' && p.threads.includes(t.id))) continue;
    secrets.push({
      id: `truth-${t.id}`,
      tag: 'Secret',
      weight: 28,
      text: `No clue points at the truth behind ${t.title} yet. Plant one.`,
      ref: { type: 'thread', id: t.id },
    });
  }
  for (const e of played ? c.entities : []) {
    if (e.gone || !e.secret.trim()) continue;
    if (c.points.some((p) => p.kind === 'clue' && p.cast.includes(e.id))) continue;
    secrets.push({
      id: `secret-${e.id}`,
      tag: 'Secret',
      weight: 25,
      text: `Nobody has a clue to the secret of ${e.name} yet. Plant one.`,
      ref: { type: 'entity', id: e.id },
    });
  }
  out.push(...secrets);

  const stubs = c.entities.filter((e) => !e.gone && !e.blurb.trim());
  if (stubs.length) {
    const names = stubs.slice(0, 4).map((e) => e.name);
    const more = stubs.length - names.length;
    out.push({
      id: 'stubs',
      tag: 'Housekeeping',
      weight: 5,
      text: `${stubs.length === 1 ? 'One name has' : `${stubs.length} names have`} no description yet: ${names.join(', ')}${
        more > 0 ? ` and ${more} more` : ''
      }.`,
      ref: { type: 'entity', id: stubs[0].id },
    });
  }

  return out.sort((a, b) => b.weight - a.weight);
}

const GENERIC = [
  'A stranger recognizes one of the party, and is not pleased to.',
  'The weather turns and closes the way back.',
  'Someone the party trusted asks to be paid.',
  'A rival group is after the same thing, and is a day ahead.',
  'A message arrives that was meant for someone else.',
  'Something the party left behind has been found.',
];

/**
 * A complication drawn at random from the campaign's own cast and threads, as typed text
 * (with `@` and `#` marks) so that keeping it links it. Shuffling, not invention.
 */
export function twist(c: Campaign, rng: () => number = Math.random): string {
  const pick = <T>(xs: T[]): T => xs[Math.min(xs.length - 1, Math.floor(rng() * xs.length))];
  const alive = c.entities.filter((e) => !e.gone);
  const people = alive.filter((e) => e.kind === 'person');
  const factions = alive.filter((e) => e.kind === 'faction');
  const places = alive.filter((e) => e.kind === 'place');
  const things = alive.filter((e) => e.kind === 'thing');
  const threads = c.threads.filter((t) => t.open);
  const choices = c.points.filter((p) => p.kind === 'choice' && !p.settled);
  const P = (): string => mark('@', pick(people).name);
  const T = (): string => mark('#', pick(threads).title);

  const makers: (() => string)[] = [];
  if (people.length && places.length) makers.push(() => `${P()} turns up in ${mark('@', pick(places).name)}, where nobody expected them.`);
  if (people.length >= 2)
    makers.push(() => {
      const a = pick(people);
      const b = pick(people.filter((x) => x.id !== a.id));
      return `${mark('@', a.name)} has been talking to ${mark('@', b.name)} behind the party's back.`;
    });
  if (people.length && threads.length) makers.push(() => `${P()} knows more about ${T()} than they have said.`);
  if (threads.length) makers.push(() => `${T()} gets worse while the party is busy elsewhere.`);
  if (factions.length && threads.length) makers.push(() => `${mark('@', pick(factions).name)} takes an interest in ${T()}.`);
  if (people.length) makers.push(() => `${P()} asks the party for a favour they cannot easily refuse.`);
  const cold = people.filter((e) => e.stance === 'hostile' || e.stance === 'wary');
  if (cold.length) makers.push(() => `${mark('@', pick(cold).name)} offers a truce. It is not free.`);
  const warm = people.filter((e) => e.stance === 'friendly' || e.stance === 'ally');
  if (warm.length) makers.push(() => `${mark('@', pick(warm).name)} is in trouble, and it is partly the party's fault.`);
  if (things.length && people.length) makers.push(() => `${P()} wants ${mark('@', pick(things).name)}, and knows who has it.`);
  if (places.length) makers.push(() => `Something has changed in ${mark('@', pick(places).name)} since the party last saw it.`);
  if (choices.length) makers.push(() => `A choice comes due: ${toRaw(pick(choices).text, c)}`);

  return makers.length ? pick(makers)() : pick(GENERIC);
}
