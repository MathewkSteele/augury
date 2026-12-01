import { create } from 'zustand';
import { MONSTERS } from '../../data';
import { crLabel } from '../../engine/rules';
import { useLearn } from '../../learn/store';
import { applyPlan, PLAN_SCHEMA, planStart, readPlan, type PlanDraft } from '../plan';
import { tuneDraft } from '../tune';
import { useStory } from '../store';
import type { Campaign } from '../types';
import { campaignBrief, notesBlock } from './brief';
import { askClaude, askViaClaudeCode, PartnerError } from './client';
import { routeReady, useAiSettings, useBridge, usePartner } from './partner';

/** What the DM asks for when planning a campaign. */
export interface PlanRequest {
  /** what kind of story, in their own words; can be empty */
  idea: string;
  tone: string;
  sessions: number;
  players: number;
  startLevel: number;
}

export const LENGTHS = [
  { sessions: 3, label: 'Short', note: 'About 3 sessions' },
  { sessions: 6, label: 'Medium', note: 'About 6 sessions' },
  { sessions: 10, label: 'Long', note: 'About 10 sessions' },
];

export const TONES = ['Heroic adventure', 'Spooky mystery', 'Funny and light', 'Dark and dangerous', 'Political intrigue', 'Wilderness survival'];

/** How to pick and size fights. Shared by planning a campaign and bending one. */
export const PLAN_FIGHTS = `Fights:
- Use only monsters from the list in the request, with their names written exactly as listed. Never make up a monster or use one from outside the list.
- Size each fight for the number of players and the session's level. Most fights should be comfortable or fair. Save one hard fight for a climax. Session 1's fight should be easy.
- Remember that four weak monsters can be deadlier than one strong one for low-level characters, because each gets its own turn.
- A scene that isn't a fight has an empty monsters list. A fight scene says in its text why the fight happens and how it might be avoided or end early (they run, they surrender, they bargain).`;

/** How to write a scene. */
export const PLAN_SCENES = `Writing each scene:
- text is one or two sentences saying what's going on and what the players can do about it. It's notes for the DM, so be concrete: who, where, what they want.
- In text, write the name of anything from the cast as @[Name] and a thread as #[Title], with the brackets and exactly the same spelling. Augury turns those into links. Don't use @ or # for anything else.
- readAloud is for the first scene of every session and for big reveals: two to four sentences the DM reads out, spoken to the players as "you", in the present tense. Leave it as an empty string otherwise. Never put a secret or a truth in readAloud.`;

export const PLAN_VOICE = `How to write: plain, the way someone who has run a lot of games would explain it to a friend. Contractions, ordinary words, specific details. No slogans, no grand speeches, and no lines that sound like a film trailer.`;

/** The planner's instructions. Long, because a whole campaign is a lot to get right in one go. */
export function plannerSystem(beginner: boolean): string {
  const lines = [
    `You're planning a whole Dungeons & Dragons 5th edition campaign for a dungeon master (DM) who runs it from an app called Augury. Augury will turn what you write into the DM's notes: a cast of people, places, factions and things, a few plot threads, and a list of scenes for each session that the DM marks as they happen at the table. Your answer has to fit the JSON schema you've been given.`,
    beginner
      ? `This DM is new. They haven't run a game before and have barely played one. Plan something they can actually run: a clear situation in every scene, people who want obvious things, fights that won't wipe out a new party, and no puzzle that only works if the players guess one particular answer.`
      : `Plan something the DM can run as written, with room to improvise.`,
    `What makes a campaign work at the table:
- Session 1 starts with something already happening, and its first scene pulls the characters in.
- There's one central threat. It wants something, and it gets closer to having it whether the players act or not. Give that threat a thread with a countdown clock (6 or 8) and say what happens when the clock fills.
- Two to four threads in all. Write each title as the question the players will be asking, like "Who's paying the smugglers?" Give each a truth (what's really going on). Only the central threat and maybe one other need a clock; the rest get 0.
- A cast of 8 to 16: people, a faction or two, a few places, and an object or two that matter. Every person and faction wants something specific. The important ones have a secret. Set their stance toward the party.
- Every truth and secret that matters can be found out in at least three different scenes, so one bad roll never stalls the story.
- Each session has 3 to 6 scenes and mixes talking, exploring and fighting. End every session on a reveal or a question, not a rest.
- Decisions matter. Put real choices in, and have later scenes say what changes depending on what the party chose ("If they sold the map to the Guild, ...").
- It builds to a final session where the central threat comes to a head, and the players' earlier choices change how that goes.`,
    `Using what the DM already has:
- The DM's notes come with the request. Keep every person, place, faction, thing and thread in them, with the same name, and give them real parts in the plan. Don't contradict anything they wrote. Things already marked as happened are fixed.
- If you add detail to something the DM already has, include it in the cast or threads with exactly the same name. You don't have to repeat ones you're not changing.
- Scenes marked "planned for session N" in the notes come from an earlier plan, and your plan replaces them. Carry over the ones worth keeping, in your own sessions.
- The DM's other ideas stay in their notes as they are. Work them in where they fit, but don't copy them out as new scenes.
- If the notes are empty, make it all up.`,
    PLAN_FIGHTS,
    `Levels: the party starts at the level in the request and levels up at milestones, about every two sessions. Give each session the level the characters will be during it.`,
    `${PLAN_SCENES}
- pitch is what the DM tells the players before session 1: three or four sentences, no secrets.
- overview is for the DM only: what's really going on, what the threat is after, and how it ends if nobody stops it.
- Make up your own world and names. Don't use places, people or gods from published D&D settings.`,
    PLAN_VOICE,
  ];
  return lines.join('\n\n');
}

/** Monsters to choose from, cut down to the ones that make sense for the levels in play. */
export function monsterList(maxCr: number): string {
  return MONSTERS.filter((m) => m.cr <= maxCr)
    .map((m) => `${m.name} (CR ${crLabel(m.cr)})`)
    .join('; ');
}

export function plannerMessage(c: Campaign, req: PlanRequest): string {
  const endLevel = Math.min(20, req.startLevel + Math.floor(req.sessions / 2));
  const maxCr = Math.min(30, endLevel + 3);
  const start = planStart(c);
  const lines = [
    notesBlock(campaignBrief(c)),
    'What the DM wants:',
    `- A campaign of about ${req.sessions} sessions. Number them 1 to ${req.sessions}; Augury will place them starting at session ${start} of the notes.`,
    `- ${req.players} players, starting at level ${req.startLevel}.`,
    req.tone ? `- Tone: ${req.tone}.` : '',
    req.idea.trim() ? `- In their own words: ${req.idea.trim()}` : '- They haven’t said what it should be about, so pick something that suits the tone and what’s in the notes.',
    '',
    `Monsters you can use (names exactly as written): ${monsterList(maxCr)}`,
  ];
  return lines.filter((l) => l !== '').join('\n');
}

/** Finds a monster by the name Claude wrote: exact, then without a plural "s", then by id. */
export function findMonster(name: string): string | null {
  const n = name.trim().toLowerCase();
  const byName = (x: string) => MONSTERS.find((m) => m.name.toLowerCase() === x)?.id ?? null;
  return byName(n) ?? (n.endsWith('s') ? byName(n.slice(0, -1)) : null) ?? MONSTERS.find((m) => m.id === n.replace(/\s+/g, '-'))?.id ?? null;
}

interface PlannerState {
  open: boolean;
  status: 'form' | 'running' | 'review' | 'error';
  chars: number;
  startedAt: number;
  draft: PlanDraft | null;
  error: string;
  request: PlanRequest;
  show: (open: boolean) => void;
  setRequest: (patch: Partial<PlanRequest>) => void;
  run: () => Promise<void>;
  stop: () => void;
  accept: () => void;
  back: () => void;
}

let controller: AbortController | null = null;

/** Planning a campaign: the form, the wait, and the plan to look over before it's added. Held in memory only. */
export const usePlanner = create<PlannerState>()((set, get) => ({
  open: false,
  status: 'form',
  chars: 0,
  startedAt: 0,
  draft: null,
  error: '',
  request: { idea: '', tone: TONES[0], sessions: 6, players: 4, startLevel: 1 },

  show: (open) => {
    if (!open) controller?.abort();
    set(open ? { open, status: get().draft ? 'review' : 'form' } : { open });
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
    set({ status: 'running', chars: 0, startedAt: Date.now(), error: '', draft: null });
    const request = {
      model,
      system: [plannerSystem(useLearn.getState().explain)],
      messages: [{ role: 'user' as const, text: plannerMessage(c, get().request) }],
      signal: controller.signal,
      schema: PLAN_SCHEMA as unknown as Record<string, unknown>,
      onText: (soFar: string) => set({ chars: soFar.length }),
    };
    try {
      const reply =
        provider === 'claude-code'
          ? await askViaClaudeCode({ ...request, long: true })
          : await askClaude({ ...request, apiKey, maxTokens: 32000 });
      if (reply.refused) throw new Error('Claude declined to plan this one. Try describing it differently.');
      if (reply.stop === 'max_tokens') throw new Error('The plan was too long and got cut off. Try a shorter campaign.');
      let parsed: unknown;
      try {
        parsed = JSON.parse(reply.text);
      } catch {
        throw new Error('The plan came back garbled. Try again.');
      }
      const read = readPlan(parsed, findMonster);
      if (typeof read === 'string') throw new Error(read);
      // Claude picks the monsters; the simulator decides how many.
      const draft = tuneDraft(read, get().request.players);
      set({ status: 'review', draft });
    } catch (err) {
      if (err instanceof PartnerError && err.kind === 'stopped') set({ status: 'form' });
      else set({ status: 'error', error: err instanceof Error ? err.message : 'Something went wrong.' });
    } finally {
      controller = null;
    }
  },

  stop: () => controller?.abort(),

  accept: () => {
    const draft = get().draft;
    if (!draft) return;
    useStory.getState().update((c) => applyPlan(c, draft), 'Added the campaign plan');
    set({ open: false, status: 'form', draft: null });
  },

  back: () => set({ status: 'form', draft: null, error: '' }),
}));
