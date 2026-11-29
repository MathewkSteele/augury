import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useStory } from '../store';
import { uid } from '../text';
import { useLearn } from '../../learn/store';
import { campaignBrief, instructionsFor, notesBlock } from './brief';
import { askClaude, DEFAULT_MODEL, MODELS, PartnerError, type ModelId, type Usage } from './client';

/**
 * The API key and model choice. Kept in this browser's storage, in its own slot, so that it
 * never rides along in a campaign backup or export.
 */
interface SettingsState {
  apiKey: string;
  model: ModelId;
  setKey: (key: string) => void;
  setModel: (model: ModelId) => void;
  forget: () => void;
}

export const useAiSettings = create<SettingsState>()(
  persist(
    (set) => ({
      apiKey: '',
      model: DEFAULT_MODEL,
      setKey: (key) => set({ apiKey: key.trim() }),
      setModel: (model) => set({ model: MODELS.some((m) => m.id === model) ? model : DEFAULT_MODEL }),
      forget: () => set({ apiKey: '' }),
    }),
    {
      name: 'augury-ai',
      version: 2,
      // Version 2 made Fable the model. A saved key carries over; the earlier default model does not.
      migrate: (saved, version) => (version < 2 && saved && typeof saved === 'object' ? { ...saved, model: DEFAULT_MODEL } : saved),
    },
  ),
);

export interface Exchange {
  id: string;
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
      const { apiKey, model } = useAiSettings.getState();
      if (!apiKey) {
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
          { id, label: label ?? text, question: text, answer: '', state: 'thinking', model, sent: brief.sent, total: brief.total },
        ],
      });
      try {
        const reply = await askClaude({
          apiKey,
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
          onText: (soFar) => patch(id, { answer: soFar, state: soFar ? 'writing' : 'thinking' }),
        });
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
