import { useMemo, useState } from 'react';
import { GLOSSARY, TERM_BY_ID } from '../learn/glossary';
import { LESSON_BY_ID, LESSONS, PARTS, type Block, type Lesson, type Try } from '../learn/lessons';
import { starterCampaign } from '../learn/starter';
import { useLearn } from '../learn/store';
import { useStore } from '../store';
import { isEmpty } from '../story/campaign';
import { exampleCampaign } from '../story/example';
import { useStory } from '../story/store';
import { Term } from './Term';

export const GLOSSARY_PAGE = 'glossary';

const lowerFirst = (s: string): string => (s ? s[0].toLowerCase() + s.slice(1) : s);
/** Terms whose names read wrongly in the middle of a sentence unless left as they are. */
const KEEP_CASE = new Set(['dm', 'pc', 'npc', 'ac', 'hp', 'cr', 'dc', 'xp', 'tpk']);

/** Lesson prose: [[term]] and [[term|shown words]] explain themselves, **words** are bold. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\[\[[^\]]+\]\]|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((s, i) => {
        if (s.startsWith('[[')) {
          const [id, shown] = s.slice(2, -2).split('|');
          const t = TERM_BY_ID.get(id);
          return (
            <Term key={i} id={id} always>
              {shown ?? (t ? (KEEP_CASE.has(id) ? t.term : lowerFirst(t.term)) : id)}
            </Term>
          );
        }
        if (s.startsWith('**')) {
          return (
            <b key={i}>
              <Rich text={s.slice(2, -2)} />
            </b>
          );
        }
        return <span key={i}>{s}</span>;
      })}
    </>
  );
}

function TryIt({ t, onCommand }: { t: Try; onCommand: () => void }) {
  const setTab = useStore((s) => s.setTab);
  const loadFight = useStore((s) => s.loadFight);

  const run = () => {
    if (t.kind === 'go') setTab(t.tab);
    else if (t.kind === 'command') onCommand();
    else if (t.kind === 'fight') loadFight(t.level, t.groups);
    else {
      const story = useStory.getState();
      const next = t.kind === 'starter' ? starterCampaign() : exampleCampaign();
      const fine =
        isEmpty(story.campaign) ||
        window.confirm(`Replace “${story.campaign.name}” with “${next.name}”? You can undo this on the Story screen straight afterwards.`);
      if (!fine) return;
      story.update(() => next, t.kind === 'starter' ? 'Loaded the first adventure' : 'Loaded the example');
      setTab('story');
    }
  };

  return (
    <div className="try">
      <div className="try-label">Try it</div>
      <button className="btn primary" onClick={run}>
        {t.label}
      </button>
      {t.note && <p className="hint">{t.note}</p>}
    </div>
  );
}

function BlockView({ b, onCommand }: { b: Block; onCommand: () => void }) {
  if ('p' in b) {
    return (
      <p>
        <Rich text={b.p} />
      </p>
    );
  }
  if ('h' in b) return <h3>{b.h}</h3>;
  if ('list' in b) {
    return (
      <ul>
        {b.list.map((x, i) => (
          <li key={i}>
            <Rich text={x} />
          </li>
        ))}
      </ul>
    );
  }
  if ('steps' in b) {
    return (
      <ol>
        {b.steps.map((x, i) => (
          <li key={i}>
            <Rich text={x} />
          </li>
        ))}
      </ol>
    );
  }
  if ('say' in b) {
    return (
      <div className="say">
        <div className="say-label">{b.label ?? 'Things you might say'}</div>
        {b.say.map((x, i) => (
          <p key={i}>{x}</p>
        ))}
      </div>
    );
  }
  if ('box' in b) {
    return (
      <div className="box">
        <div className="box-title">{b.title}</div>
        {b.box.map((x, i) => (
          <p key={i}>
            <Rich text={x} />
          </p>
        ))}
      </div>
    );
  }
  if ('table' in b) {
    return (
      <div className="table-scroll">
        <table className="plain">
          <thead>
            <tr>
              {b.table.head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>
                    <Rich text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return <TryIt t={b.tryIt} onCommand={onCommand} />;
}

function LessonPage({ lesson, onCommand }: { lesson: Lesson; onCommand: () => void }) {
  const done = useLearn((s) => s.done.includes(lesson.id));
  const setDone = useLearn((s) => s.setDone);
  const open = useLearn((s) => s.open);
  const at = LESSONS.indexOf(lesson);
  const prev = LESSONS[at - 1];
  const next = LESSONS[at + 1];
  const part = PARTS.find((p) => p.id === lesson.part);

  const go = (id: string) => {
    open(id);
    window.scrollTo({ top: 0 });
  };

  return (
    <article className="panel lesson">
      <div className="lesson-kicker">
        {part?.title} · lesson {at + 1} of {LESSONS.length} · about {lesson.minutes} minutes
      </div>
      <h2 className="lesson-title">{lesson.title}</h2>
      <p className="gist">{lesson.gist}</p>
      {lesson.blocks.map((b, i) => (
        <BlockView key={i} b={b} onCommand={onCommand} />
      ))}
      <div className="lesson-foot">
        <label className="check">
          <input type="checkbox" checked={done} onChange={(e) => setDone(lesson.id, e.target.checked)} />
          <span>I have read this</span>
        </label>
        <span className="spacer" />
        {prev && (
          <button className="btn" onClick={() => go(prev.id)}>
            Back
          </button>
        )}
        {next ? (
          <button
            className="btn primary"
            onClick={() => {
              setDone(lesson.id, true);
              go(next.id);
            }}
          >
            Next: {next.title}
          </button>
        ) : (
          <button
            className="btn primary"
            onClick={() => {
              setDone(lesson.id, true);
              go(GLOSSARY_PAGE);
            }}
          >
            Finish, and browse the words
          </button>
        )}
      </div>
    </article>
  );
}

function GlossaryPage() {
  const [q, setQ] = useState('');
  const open = useLearn((s) => s.open);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const all = [...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term));
    if (!needle) return all;
    return all.filter((t) => [t.term, ...(t.also ?? []), t.short].some((s) => s.toLowerCase().includes(needle)));
  }, [q]);
  return (
    <article className="panel lesson">
      <div className="lesson-kicker">{GLOSSARY.length} words</div>
      <h2 className="lesson-title">Every word, in plain language</h2>
      <p className="gist">All the game’s jargon, and Augury’s own words too. You can also press Ctrl+K anywhere and type one.</p>
      <input className="field" placeholder="Search the words" aria-label="Search the words" value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.length === 0 && <p className="hint">No word matches that.</p>}
      <dl className="words">
        {shown.map((t) => {
          const lesson = t.lesson ? LESSON_BY_ID.get(t.lesson) : undefined;
          return (
            <div key={t.id}>
              <dt>{t.term}</dt>
              <dd>
                {t.short}
                {t.more ? ` ${t.more}` : ''}
                {lesson && (
                  <>
                    {' '}
                    <button className="linkish" onClick={() => open(lesson.id)}>
                      Lesson: {lesson.title}
                    </button>
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </article>
  );
}

function Outline() {
  const current = useLearn((s) => s.current);
  const done = useLearn((s) => s.done);
  const open = useLearn((s) => s.open);
  const explain = useLearn((s) => s.explain);
  const setExplain = useLearn((s) => s.setExplain);
  const read = LESSONS.filter((l) => done.includes(l.id)).length;

  return (
    <nav className="panel outline" aria-label="Lessons">
      <div className="section-title">
        <span role="heading" aria-level={2}>
          Learn to run the game
        </span>
      </div>
      <div className="progress" role="img" aria-label={`${read} of ${LESSONS.length} lessons read`}>
        <i style={{ width: `${(read / LESSONS.length) * 100}%` }} />
      </div>
      <p className="hint" style={{ margin: '6px 0 4px' }}>
        {read === 0 ? 'Start at the top. Each lesson is a few minutes.' : `${read} of ${LESSONS.length} read`}
      </p>
      {PARTS.map((part) => (
        <div key={part.id} className="outline-part">
          <div className="rail-kind" title={part.about}>
            {part.title}
          </div>
          {LESSONS.filter((l) => l.part === part.id).map((l) => (
            <button key={l.id} className={`outline-item${l.id === current ? ' on' : ''}`} aria-current={l.id === current ? 'page' : undefined} onClick={() => open(l.id)}>
              <span className={`tick${done.includes(l.id) ? ' done' : ''}`} aria-hidden>
                {done.includes(l.id) ? '✓' : ''}
              </span>
              <span>
                {l.title}
                {done.includes(l.id) && <span className="sr-only"> (read)</span>}
              </span>
            </button>
          ))}
        </div>
      ))}
      <div className="outline-part">
        <div className="rail-kind">Reference</div>
        <button className={`outline-item${current === GLOSSARY_PAGE ? ' on' : ''}`} onClick={() => open(GLOSSARY_PAGE)}>
          <span className="tick" aria-hidden />
          <span>Every word, in plain language</span>
        </button>
      </div>
      <label className="check" style={{ marginTop: 14 }}>
        <input type="checkbox" checked={explain} onChange={(e) => setExplain(e.target.checked)} />
        <span>
          Explain game words on every screen
          <span className="hint"> · words with a dotted underline open a short explanation</span>
        </span>
      </label>
    </nav>
  );
}

export function LearnView({ onCommand }: { onCommand: () => void }) {
  const current = useLearn((s) => s.current);
  const lesson = LESSON_BY_ID.get(current);
  return (
    <main className="learn">
      <Outline />
      {current === GLOSSARY_PAGE || !lesson ? <GlossaryPage /> : <LessonPage key={lesson.id} lesson={lesson} onCommand={onCommand} />}
    </main>
  );
}
