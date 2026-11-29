import { useRef, useState, type ReactNode } from 'react';
import { TERM_BY_ID } from '../learn/glossary';
import { LESSON_BY_ID } from '../learn/lessons';
import { useLearn } from '../learn/store';
import { useStore } from '../store';

/**
 * A game word that explains itself. With "Explain terms" on, it shows a dotted underline and
 * opens a short definition when clicked. With it off, it is just the word.
 */
export function Term({ id, children, always }: { id: string; children?: ReactNode; always?: boolean }) {
  const explain = useLearn((s) => s.explain);
  const openLesson = useLearn((s) => s.open);
  const setTab = useStore((s) => s.setTab);
  const [open, setOpen] = useState(false);
  const [flip, setFlip] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const t = TERM_BY_ID.get(id);
  const label = children ?? t?.term ?? id;
  if (!t || (!explain && !always)) return <>{label}</>;
  const lesson = t.lesson ? LESSON_BY_ID.get(t.lesson) : undefined;

  const toggle = () => {
    if (!open && ref.current) {
      const r = ref.current.getBoundingClientRect();
      setFlip(r.left + 320 > window.innerWidth - 12);
    }
    setOpen(!open);
  };

  return (
    <span
      className="term-wrap"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        ref={ref}
        type="button"
        className="term"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
      >
        {label}
      </button>
      {open && (
        <>
          <span className="pop-back" onClick={() => setOpen(false)} />
          <span className={`term-pop${flip ? ' flip' : ''}`} role="note">
            <b>{t.term}</b>
            <span>{t.short}</span>
            {t.more && <span className="more">{t.more}</span>}
            {lesson && (
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  setOpen(false);
                  openLesson(lesson.id);
                  setTab('learn');
                }}
              >
                Lesson: {lesson.title}
              </button>
            )}
          </span>
        </>
      )}
    </span>
  );
}
