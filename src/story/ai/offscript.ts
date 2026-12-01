/**
 * Quick help at the table, for when the players go somewhere nobody planned. Same notes and
 * the same model as the story partner, but each ask is short and thinks less, because the
 * players are waiting. One answer at a time, held in memory only.
 */
import { create } from 'zustand';
import { useLearn } from '../../learn/store';
import { offScriptAsk, readNpc, readPlace, type Npc, type OffScriptKind, type Place } from '../night';
import { useStory } from '../store';
import type { Point } from '../types';
import { campaignBrief, instructionsFor, notesBlock } from './brief';
import { askClaude, askViaClaudeCode, PartnerError } from './client';
import { routeReady, useAiSettings, useBridge, usePartner } from './partner';

export interface OffScriptAnswer {
  kind: OffScriptKind;
  label: string;
  state: 'thinking' | 'writing' | 'done' | 'error' | 'stopped';
  text: string;
  npc?: Npc;
  place?: Place;
  error?: string;
  /** when it was asked and answered, epoch ms */
  asked: number;
  answered?: number;
}

interface OffScriptState {
  answer: OffScriptAnswer | null;
  busy: boolean;
  ask: (kind: OffScriptKind, scene: Point | null, question?: string) => Promise<void>;
  stop: () => void;
  clear: () => void;
}

let controller: AbortController | null = null;

export const useOffScript = create<OffScriptState>()((set, get) => {
  const patch = (change: Partial<OffScriptAnswer>) => {
    const a = get().answer;
    if (a) set({ answer: { ...a, ...change } });
  };

  return {
    answer: null,
    busy: false,

    ask: async (kind, scene, question = '') => {
      if (get().busy || (kind === 'ask' && !question.trim())) return;
      const { apiKey, model, provider } = useAiSettings.getState();
      if (provider === 'claude-code') {
        const status = await useBridge.getState().check();
        if (!routeReady(provider, apiKey, status)) {
          set({ answer: { kind, label: '', state: 'error', text: '', asked: Date.now(), error: status.reason ?? 'Claude Code isn’t ready. Open the story partner’s settings on the Story screen.' } });
          return;
        }
      } else if (!apiKey) {
        usePartner.getState().openSettings(true);
        set({ answer: { kind, label: '', state: 'error', text: '', asked: Date.now(), error: 'There’s no API key yet. Add one in the story partner’s settings on the Story screen.' } });
        return;
      }

      const c = useStory.getState().campaign;
      const q = offScriptAsk(kind, scene, c, question);
      controller = new AbortController();
      set({ busy: true, answer: { kind, label: q.label, state: 'thinking', text: '', asked: Date.now() } });
      try {
        const request = {
          model,
          effort: 'low' as const,
          // The same two blocks as the story partner, so the API can reuse what it read last time.
          system: [instructionsFor(useLearn.getState().explain), notesBlock(campaignBrief(c))],
          messages: [{ role: 'user' as const, text: q.prompt }],
          schema: q.schema,
          signal: controller.signal,
          // Structured answers arrive as JSON, which is no use to read half-written.
          onText: (soFar: string) => (q.schema ? undefined : patch({ text: soFar, state: soFar ? 'writing' : 'thinking' })),
        };
        const reply = provider === 'claude-code' ? await askViaClaudeCode(request) : await askClaude({ ...request, apiKey, maxTokens: 4000 });
        const answered = Date.now();
        if (reply.refused) {
          patch({ state: 'error', answered, error: 'Claude declined this one. Try asking it another way.' });
        } else if (q.schema) {
          const npc = kind === 'person' ? readNpc(reply.text) : null;
          const place = kind === 'place' ? readPlace(reply.text) : null;
          if (npc || place) patch({ state: 'done', answered, npc: npc ?? undefined, place: place ?? undefined });
          else patch({ state: 'error', answered, error: 'The answer didn’t come back in a shape Augury could read. Try again.' });
        } else if (!reply.text) {
          patch({ state: 'error', answered, error: 'The answer came back empty. Try again.' });
        } else {
          patch({ state: 'done', answered, text: reply.text });
        }
      } catch (err) {
        if (err instanceof PartnerError && err.kind === 'stopped') patch({ state: 'stopped' });
        else patch({ state: 'error', error: err instanceof Error ? err.message : 'Something went wrong.' });
      } finally {
        controller = null;
        set({ busy: false });
      }
    },

    stop: () => controller?.abort(),
    clear: () => {
      controller?.abort();
      set({ answer: null });
    },
  };
});
