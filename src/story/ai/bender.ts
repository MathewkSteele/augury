import { create } from 'zustand';
import { useLearn } from '../../learn/store';
import { useStore } from '../../store';
import { applyBend, BEND_SCHEMA, bendReview, readBend, type BendDraft, type BendReview } from '../bend';
import { planStart } from '../plan';
import { useStory } from '../store';
import { tuneSessions } from '../tune';
import type { Campaign } from '../types';
import { campaignBrief, notesBlock } from './brief';
import { askClaude, askViaClaudeCode, PartnerError } from './client';
import { routeReady, useAiSettings, useBridge, usePartner } from './partner';
import { findMonster, monsterList, PLAN_FIGHTS, PLAN_SCENES, PLAN_VOICE } from './planner';

/** The instructions for bending a plan to fit what happened. */
export function bendSystem(beginner: boolean): string {
  return [
    `You're reworking the plan of a Dungeons & Dragons 5th edition campaign partway through, after the players have played some of it. The DM runs it from an app called Augury, and the notes that come with the request are everything the app knows: what has really happened at the table, the people, places and threads, and the plan as it was written before any of that happened. Your answer has to fit the JSON schema you've been given.`,
    beginner
      ? `This DM is new and still learning to run the game, so keep every scene something they can run as written: a clear situation, people who want obvious things, and fights that won't wipe out the party.`
      : `Keep every scene something the DM can run as written, with room to improvise.`,
    `What you're doing:
- Bend the rest of the plan so it follows from what actually happened. The players' choices should show up in what comes next. People they helped or crossed remember it, what they found out changes what others do, and what they skipped doesn't just vanish.
- Anything recorded as having happened is fixed. Never contradict it.
- Anyone out of the story (dead, destroyed or gone) stays out. Don't give them a part in a scene, except as a body, a grave, a memory or something they left behind. If the notes say someone died, left or was destroyed and they aren't marked out of the story yet, put them in the cast with gone set to true.
- A thread the players ignored gets worse. Use advance to fill one or two more segments of its countdown clock, and make its next scenes harsher. A thread they dealt with can be closed (open false), or left alone with advance 0.
- Planned scenes from sessions that are already over didn't happen. If one still matters, work it into a coming session in a form that fits now.
- Keep what still works: the same central threat, the same kind of ending, and about the same number of sessions left, one more or one fewer only if the story needs it. Keep scenes that still fit, as they are or with small changes. Rewrite the ones that don't, and add what the players' actions call for.
- Each session has 3 to 6 scenes, mixes talking, exploring and fighting, and ends on a reveal or a question.`,
    `What to send back:
- sessions: every session from the first one still to be played through to the end, numbered as the request says, with all their scenes, the ones you kept as well as the new ones. Give each its act number from the plan's acts.
- changes: what you changed and why, three to ten of them, most important first. "what" is one short sentence about the plan, and "why" is one short sentence pointing at what happened at the table. The DM reads these before deciding whether to keep your version, so be specific.
- threads: only threads you're changing or adding, with existing ones under exactly the same title. Write every field out in full, copying what isn't changing.
- cast: only people, factions, places and things you're changing or adding, with existing ones under exactly the same name. Write every field out in full, copying what isn't changing. Something new has gone false.
- overview: the DM-only overview, rewritten to match: what's really going on now, and how it ends if nobody stops it.`,
    PLAN_FIGHTS,
    `Levels: keep the levels the plan already gives each session unless the story changes the pace. The party levels up about every two sessions.`,
    PLAN_SCENES,
    PLAN_VOICE,
  ].join('\n\n');
}

export interface BendRequest {
  /** what happened that the notes might not show, or where the DM wants it to go; can be empty */
  note: string;
  players: number;
}

/** The party level going into the first session still to come. */
function levelNow(c: Campaign, base: number): number {
  const s = c.plan?.sessions ?? [];
  return s.find((x) => x.n === base)?.level ?? [...s].reverse().find((x) => x.n < base)?.level ?? c.plan?.startLevel ?? 1;
}

export function bendMessage(c: Campaign, req: BendRequest): string {
  const base = planStart(c);
  const plan = c.plan;
  const last = Math.max(base, ...(plan?.sessions.map((s) => s.n) ?? [base]));
  const level = levelNow(c, base);
  const endLevel = Math.max(level, plan?.endLevel ?? level);
  const lines = [
    notesBlock(campaignBrief(c)),
    'Where things stand:',
    base > 1 ? `- Sessions 1 to ${base - 1} have been played.` : '- Nothing has been played yet.',
    base > c.session
      ? `- Session ${c.session} is still being played tonight. Its remaining planned scenes stay as they are, so start from session ${base}.`
      : '',
    `- Plan sessions ${base} to about ${last}, numbering them from ${base}.`,
    plan?.acts.length
      ? `- The plan's acts: ${plan.acts.map((a, i) => `${i + 1}. ${a.title}${a.summary ? ` (${a.summary})` : ''}`).join(' ')}`
      : '',
    `- ${req.players} players. The characters are level ${level} going into session ${base}.`,
    req.note.trim()
      ? `- The DM says, in their own words: ${req.note.trim()}`
      : '- The DM hasn’t added anything, so go by what the notes say happened.',
    '',
    `Monsters you can use (names exactly as written): ${monsterList(Math.min(30, endLevel + 3))}`,
  ];
  return lines.filter((l) => l !== '').join('\n');
}

/** How many players there are: the party the DM has picked, or the fight screen's, or four. */
export function partySize(c: Campaign): number {
  const n = c.party?.length || useStore.getState().party.length || 4;
  return Math.max(1, Math.min(8, n));
}

interface BenderState {
  open: boolean;
  status: 'form' | 'running' | 'review' | 'kept' | 'error';
  request: BendRequest;
  startedAt: number;
  chars: number;
  draft: BendDraft | null;
  review: BendReview | null;
  error: string;
  show: (open: boolean) => void;
  setRequest: (patch: Partial<BendRequest>) => void;
  run: () => Promise<void>;
  stop: () => void;
  keep: () => void;
  back: () => void;
}

let controller: AbortController | null = null;

/** Bending the plan: what to tell Claude, the wait, the changes to look over, keeping them. In memory only. */
export const useBender = create<BenderState>()((set, get) => ({
  open: false,
  status: 'form',
  request: { note: '', players: 4 },
  startedAt: 0,
  chars: 0,
  draft: null,
  review: null,
  error: '',

  show: (open) => {
    if (!open) {
      controller?.abort();
      const keepDraft = get().status === 'review';
      set({
        open,
        ...(keepDraft ? {} : { status: 'form', draft: null, review: null }),
      });
      return;
    }
    const status = get().status === 'review' && get().draft ? 'review' : 'form';
    set({
      open,
      status,
      request: {
        ...get().request,
        players: partySize(useStory.getState().campaign),
      },
    });
  },
  setRequest: (patch) => set({ request: { ...get().request, ...patch } }),

  run: async () => {
    if (get().status === 'running') return;
    const { provider, apiKey, model } = useAiSettings.getState();
    const status = provider === 'claude-code' ? await useBridge.getState().check() : null;
    if (!routeReady(provider, apiKey, status)) {
      set({ open: false });
      usePartner.getState().openSettings(true);
      return;
    }
    const c = useStory.getState().campaign;
    controller = new AbortController();
    set({
      status: 'running',
      chars: 0,
      startedAt: Date.now(),
      error: '',
      draft: null,
      review: null,
    });
    const request = {
      model,
      system: [bendSystem(useLearn.getState().explain)],
      messages: [{ role: 'user' as const, text: bendMessage(c, get().request) }],
      signal: controller.signal,
      schema: BEND_SCHEMA as unknown as Record<string, unknown>,
      onText: (soFar: string) => set({ chars: soFar.length }),
    };
    try {
      const reply =
        provider === 'claude-code'
          ? await askViaClaudeCode({ ...request, long: true })
          : await askClaude({ ...request, apiKey, maxTokens: 32000 });
      if (reply.refused) throw new Error('Claude declined to rework this one. Try adding a note about what happened.');
      if (reply.stop === 'max_tokens') throw new Error('The new plan was too long and got cut off. Try again.');
      let parsed: unknown;
      try {
        parsed = JSON.parse(reply.text);
      } catch {
        throw new Error('The new plan came back garbled. Try again.');
      }
      const read = readBend(parsed, findMonster, c.plan?.startLevel ?? 1);
      if (typeof read === 'string') throw new Error(read);
      // Claude picks the monsters; the simulator decides how many.
      const draft = {
        ...read,
        sessions: tuneSessions(read.sessions, get().request.players),
      };
      // The campaign may have changed while Claude was writing, so the review is worked out now.
      set({
        status: 'review',
        draft,
        review: bendReview(useStory.getState().campaign, draft),
      });
    } catch (err) {
      if (err instanceof PartnerError && err.kind === 'stopped') set({ status: 'form' });
      else
        set({
          status: 'error',
          error: err instanceof Error ? err.message : 'Something went wrong.',
        });
    } finally {
      controller = null;
    }
  },

  stop: () => controller?.abort(),

  keep: () => {
    const draft = get().draft;
    if (!draft) return;
    useStory.getState().update((c) => applyBend(c, draft), 'Bent the plan to fit what happened');
    set({ status: 'kept', draft: null, review: null });
  },

  back: () => set({ status: 'form', draft: null, review: null, error: '' }),
}));
