import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addPoint, emptyCampaign } from './campaign';
import { createAutosave } from './disk';
import type { Campaign, PointKind } from './types';

export type Focus = { type: 'thread' | 'entity'; id: string } | null;

interface StoryState {
  campaign: Campaign;
  /** the campaign as it was before the last change that can be undone */
  before: Campaign | null;
  /** what the last undoable change was, in a few words */
  undoLabel: string;
  /** the thread, person or place the chronicle is narrowed to */
  focus: Focus;

  /** Change the campaign. Pass a label to make the change undoable. */
  update: (fn: (c: Campaign) => Campaign, undoLabel?: string) => void;
  addPoint: (raw: string, kind?: PointKind) => void;
  undo: () => void;
  dismissUndo: () => void;
  setFocus: (focus: Focus) => void;
}

/**
 * The campaign has its own saved slot, apart from the fight tracker's, so that a busy
 * combat log never rewrites the story.
 */
export const useStory = create<StoryState>()(
  persist(
    (set, get) => ({
      campaign: emptyCampaign(),
      before: null,
      undoLabel: '',
      focus: null,

      update: (fn, undoLabel) => {
        const current = get().campaign;
        const next = fn(current);
        if (next === current) return;
        set(undoLabel ? { campaign: next, before: current, undoLabel } : { campaign: next });
      },
      addPoint: (raw, kind = 'beat') => get().update((c) => addPoint(c, raw, kind)),
      undo: () => {
        const before = get().before;
        if (before) set({ campaign: before, before: null, undoLabel: '', focus: null });
      },
      dismissUndo: () => set({ before: null, undoLabel: '' }),
      setFocus: (focus) => set({ focus }),
    }),
    { name: 'augury-story', version: 1, partialize: (s) => ({ campaign: s.campaign }) },
  ),
);

/** Starts writing the campaign to a file on this computer after every change (see disk.ts). */
export function startAutosave(): () => void {
  return createAutosave({
    campaign: () => useStory.getState().campaign,
    subscribe: (changed) =>
      useStory.subscribe((s, prev) => {
        if (s.campaign !== prev.campaign) changed();
      }),
  });
}
