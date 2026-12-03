import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useStory } from '../store';
import { uid } from '../text';
import { hosted } from '../../hosted';
import { useLearn } from '../../learn/store';
import { campaignBrief, instructionsFor, notesBlock } from './brief';
import { askClaude, askViaClaudeCode, bridgeStatus, DEFAULT_MODEL, MODELS, PartnerError, type BridgeStatus, type ModelId, type Usage } from './client';

/** Where answers come from: Claude Code on this computer (the Claude login), or an API key. */
export type Provider = 'claude-code' | 'api';

/**
 * Which route to use, the API key, and the model. Kept in this browser's storage, in its own
 * slot, so that none of it rides along in a campaign backup or export.
 */
interface SettingsState {
  provider: Provider;
  apiKey: string;
  model: ModelId;
  setProvider: (provider: Provider) => void;
  setKey: (key: string) => void;
  setModel: (model: ModelId) => void;
  forget: () => void;
}

export const useAiSettings = create<SettingsState>()(
  persist(
    (set) => ({
      provider: hosted() ? 'api' : 'claude-code',
      apiKey: '',
      model: DEFAULT_MODEL,
      // A website copy has no Claude Code helper behind it, so the key is the only way.
      setProvider: (provider) => set({ provider: hosted() ? 'api' : provider }),
      setKey: (key) => set({ apiKey: key.trim() }),
      setModel: (model) => set({ model: MODELS.some((m) => m.id === model) ? model : DEFAULT_MODEL }),
      forget: () => set({ apiKey: '' }),
    }),
    {
      name: 'augury-ai',
      version: 3,
      // Version 2 made Fable the model; version 3 added the Claude Code route, which is the default
      // unless a key was already saved, in which case that choice is kept.
      migrate: (saved, version) => {
        if (!saved || typeof saved !== 'object') return saved;
        let next = saved as Record<string, unknown>;
        if (version < 2) next = { ...next, model: DEFAULT_MODEL };
        if (version < 3) next = { ...next, provider: next.apiKey ? 'api' : 'claude-code' };
        return next;
      },
      merge: (saved, current) => {
        const next = { ...current, ...(saved as Partial<SettingsState>) };
        return hosted() ? { ...next, provider: 'api' as const } : next;
      },
    },
  ),
);

/** Whether the dev server's Claude Code helper is there. Looked up when the panel opens, then kept for a bit. */
interface BridgeState {
  status: BridgeStatus | null;
  checking: boolean;
  checkedAt: number;
  check: (force?: boolean) => Promise<BridgeStatus>;
}

export const useBridge = create<BridgeState>()((set, get) => ({
  status: null,
  checking: false,
  checkedAt: 0,
  check: async (force = false) => {
    const { status, checkedAt, checking } = get();
    if (status && !force && Date.now() - checkedAt < 20_000) return status;
    if (checking && status) return status;
    set({ checking: true });
    const fresh = await bridgeStatus();
    set({ status: fresh, checking: false, checkedAt: Date.now() });
    return fresh;
  },
}));

/** True when the chosen route is ready to be asked something, as far as can be told without asking. */
export function routeReady(provider: Provider, apiKey: string, status: BridgeStatus | null): boolean {
  if (provider === 'api') return !!apiKey;
  return !!status?.available && status.loggedIn !== false;
}

export interface Exchange {
  id: string;
  /** which route answered */
  via: Provider;
  /** shown above the answer: the button's words, or the question itself */
  label: string;
  question: string;
  answer: string;
  state: 'thinking' | 'writing' | 'done' | 'stopped' | 'error';
  error?: string;
  /** something the DM should know about a finished answer */
  note?: string;
  model: ModelId;
  /** the model that answered, when it was not the one asked */
  servedBy?: string;
  usage?: Usage;
  /** story points sent in full, of how many */
  sent: number;
  total: number;
}

/** Earlier exchanges sent back with a new question, so that "make the second one darker" works. */
export const HISTORY = 6;

interface PartnerState {
  exchanges: Exchange[];
  busy: boolean;
  settingsOpen: boolean;
  ask: (question: string, label?: string) => Promise<void>;
  stop: () => void;
  clear: () => void;
  openSettings: (open: boolean) => void;
}

let controller: AbortController | null = null;

/** The conversation with the partner. Held in memory only: it is gone on reload. */
export const usePartner = create<PartnerState>()((set, get) => {
  const patch = (id: string, change: Partial<Exchange>) =>
    set({ exchanges: get().exchanges.map((e) => (e.id === id ? { ...e, ...change } : e)) });

  return {
    exchanges: [],
    busy: false,
    settingsOpen: false,

    ask: async (question, label) => {
      const text = question.trim();
      if (!text || get().busy) return;
      const { apiKey, model, provider } = useAiSettings.getState();
      if (provider === 'claude-code') {
        const status = await useBridge.getState().check();
        if (!routeReady(provider, apiKey, status)) {
          set({ settingsOpen: true });
          return;
        }
      } else if (!apiKey) {
        set({ settingsOpen: true });
        return;
      }
      const brief = campaignBrief(useStory.getState().campaign);
      const earlier = get()
        .exchanges.filter((e) => e.state === 'done' && e.answer)
        .slice(-HISTORY);
      const id = uid();
      controller = new AbortController();
      set({
        busy: true,
        exchanges: [
          ...get().exchanges,
          { id, via: provider, label: label ?? text, question: text, answer: '', state: 'thinking', model, sent: brief.sent, total: brief.total },
        ],
      });
      try {
        const request = {
          model,
          system: [instructionsFor(useLearn.getState().explain), notesBlock(brief)],
          messages: [
            ...earlier.flatMap((e) => [
              { role: 'user' as const, text: e.question },
              { role: 'assistant' as const, text: e.answer },
            ]),
            { role: 'user' as const, text },
          ],
          signal: controller.signal,
          onText: (soFar: string) => patch(id, { answer: soFar, state: soFar ? 'writing' : 'thinking' }),
        };
        const reply = provider === 'claude-code' ? await askViaClaudeCode(request) : await askClaude({ ...request, apiKey });
        const servedBy = reply.servedBy && reply.servedBy !== model ? reply.servedBy : undefined;
        if (reply.refused) {
          patch(id, {
            answer: reply.text,
            state: 'error',
            usage: reply.usage,
            servedBy,
            error: `Claude declined this one (safety category: ${reply.refused}). Try asking it another way.`,
          });
        } else if (!reply.text) {
          patch(id, { state: 'error', usage: reply.usage, servedBy, error: 'The answer came back empty. Try again.' });
        } else {
          patch(id, {
            answer: reply.text,
            state: 'done',
            usage: reply.usage,
            servedBy,
            note: reply.stop === 'max_tokens' ? 'Cut off at the length limit before it finished.' : undefined,
          });
        }
      } catch (err) {
        if (err instanceof PartnerError && err.kind === 'stopped') patch(id, { state: 'stopped' });
        else patch(id, { state: 'error', error: err instanceof Error ? err.message : 'Something went wrong.' });
      } finally {
        controller = null;
        set({ busy: false });
      }
    },

    stop: () => controller?.abort(),
    clear: () => {
      controller?.abort();
      set({ exchanges: [] });
    },
    openSettings: (settingsOpen) => set({ settingsOpen }),
  };
});

// Development builds only: a handle for showing the panel with a canned exchange, so its
// layout can be checked without a key and without a call. It holds the conversation, not the key.
if (import.meta.env?.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__auguryPartner = usePartner;
}
