import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LESSON_BY_ID, LESSONS } from './lessons';

interface LearnState {
  /** lessons the DM has marked as read */
  done: string[];
  /** the lesson open on the Learn screen */
  current: string;
  /** show plain-language explanations of game words across the app */
  explain: boolean;

  open: (id: string) => void;
  setDone: (id: string, done: boolean) => void;
  setExplain: (on: boolean) => void;
}

/** Progress through the course, and whether the app explains its words. Saved in the browser. */
export const useLearn = create<LearnState>()(
  persist(
    (set, get) => ({
      done: [],
      current: LESSONS[0].id,
      explain: true,

      // "glossary" is the reference page at the end of the outline.
      open: (id) => {
        if (LESSON_BY_ID.has(id) || id === 'glossary') set({ current: id });
      },
      setDone: (id, done) => {
        const rest = get().done.filter((x) => x !== id);
        set({ done: done ? [...rest, id] : rest });
      },
      setExplain: (explain) => set({ explain }),
    }),
    { name: 'augury-learn', version: 1 },
  ),
);
