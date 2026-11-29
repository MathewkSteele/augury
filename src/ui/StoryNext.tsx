import { useMemo, useState } from 'react';
import { inStory, isEmpty, patchPoint, tickThread } from '../story/campaign';
import { QUIET_AFTER, twist, whatNext, type Prompt } from '../story/next';
import { recap, recapSession, recapText } from '../story/recap';
import { useStory } from '../story/store';
import { preview } from '../story/text';
import { Term } from './Term';

const FIRST = 6;

function PromptCard({ p }: { p: Prompt }) {
  const update = useStory((s) => s.update);
  const setFocus = useStory((s) => s.setFocus);
  const ref = p.ref;
  return (
    <li className={`prompt${p.tag === 'Clock' ? ' urgent' : ''}`}>
      <span className="prompt-tag">{p.tag}</span>
      <p>{p.text}</p>
      <div className="row">
        {p.act === 'tick' && ref && (
          <button className="btn small" onClick={() => update((c) => tickThread(c, ref.id))}>
            Tick the clock
          </button>
        )}
        {p.act === 'settle' && ref && (
          <button className="btn small" onClick={() => update((c) => patchPoint(c, ref.id, { settled: true }), 'Marked as dealt with')}>
            {p.tag === 'Choice' ? 'It paid off' : 'It is settled'}
          </button>
        )}
        {ref && ref.type !== 'point' && (
          <button className="btn small ghost" onClick={() => setFocus({ type: ref.type as 'thread' | 'entity', id: ref.id })}>
            Open
          </button>
        )}
      </div>
    </li>
  );
}

export function NextPanel() {
  const c = useStory((s) => s.campaign);
  const addPoint = useStory((s) => s.addPoint);
  const prompts = useMemo(() => whatNext(c), [c]);
  const [all, setAll] = useState(false);
  const [tw, setTw] = useState<string | null>(null);
  const shown = all ? prompts : prompts.slice(0, FIRST);
  const empty = isEmpty(c);
  return (
    <section className="panel">
      <h2>
        <Term id="what-next">What next</Term>
        {prompts.length > 0 && <span className="count">{prompts.length}</span>}
      </h2>
      {empty && (
        <p className="hint">
          Once you have written some points, this lists what you set up and have not paid off yet: clocks about to strike, loose
          ends, choices without consequences, threads and people gone quiet.
        </p>
      )}
      {!empty && prompts.length === 0 && <p className="hint">Nothing is overdue. Every loose end is tied and nothing has gone quiet.</p>}
      <ul className="prompts">
        {shown.map((p) => (
          <PromptCard key={p.id} p={p} />
        ))}
      </ul>
      {prompts.length > FIRST && (
        <button className="btn small ghost" style={{ marginTop: 8 }} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${prompts.length}`}
        </button>
      )}

      <div className="twist">
        <div className="section-title">
          <Term id="twist">A twist</Term>
        </div>
        {tw && <p className="twist-text">{preview(tw, c)}</p>}
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn small" onClick={() => setTw(twist(c))}>
            {tw ? 'Another' : 'Roll a twist'}
          </button>
          {tw && (
            <button
              className="btn small"
              onClick={() => {
                addPoint(tw, 'idea');
                setTw(null);
              }}
            >
              Keep it as an idea
            </button>
          )}
        </div>
        <p className="hint" style={{ marginTop: 8 }}>
          Drawn at random from your own cast and threads. It shuffles what you wrote; it does not write the story for you.
        </p>
      </div>

      <details className="fold">
        <summary>How this list is worked out</summary>
        <ul className="notes">
          <li>A clock that is full, or one tick from full, comes first.</li>
          <li>Then every open loose end and every open choice, oldest first.</li>
          <li>
            Then open threads, and people or factions with a “wants”, that no point has mentioned for {QUIET_AFTER} sessions or more.
          </li>
          <li>Then secrets that no clue points at yet, and names with no description.</li>
          <li>It reads only what you typed. It cannot tell what matters most to your table, and it knows nothing you did not write down.</li>
        </ul>
      </details>
    </section>
  );
}

export function RecapPanel() {
  const c = useStory((s) => s.campaign);
  const [picked, setPicked] = useState<number | null>(null);
  const [dm, setDm] = useState(false);
  const [copied, setCopied] = useState('');
  const withPoints = useMemo(() => c.sessions.filter((s) => c.points.some((p) => p.session === s.n && inStory(p))).map((s) => s.n), [c]);
  const session = picked !== null && withPoints.includes(picked) ? picked : recapSession(c);
  const r = useMemo(() => recap(c, session), [c, session]);
  if (!withPoints.length) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(recapText(r, dm));
      setCopied('Copied.');
    } catch {
      setCopied('Could not reach the clipboard. Select the text and copy it by hand.');
    }
    window.setTimeout(() => setCopied(''), 4000);
  };

  return (
    <section className="panel">
      <div className="section-title">
        <span role="heading" aria-level={2}>
          <Term id="recap">Last time</Term>
        </span>
        {withPoints.length > 1 && (
          <select className="field recap-pick" aria-label="Session to recap" value={session} onChange={(e) => setPicked(Number(e.target.value))}>
            {withPoints.map((n) => (
              <option key={n} value={n}>
                Session {n}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="recap">
        {r.happened.length === 0 && <p className="hint">Nothing on screen was written down for session {r.session}.</p>}
        {r.happened.length > 0 && (
          <ul>
            {r.happened.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        )}
        {r.hanging.length > 0 && (
          <>
            <div className="recap-sub">Still hanging</div>
            <ul>
              {r.hanging.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </>
        )}
        {dm && r.offscreen.length > 0 && (
          <>
            <div className="recap-sub">Off screen · not for the players</div>
            <ul>
              {r.offscreen.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>
        <button className="btn small" onClick={copy}>
          Copy the recap
        </button>
        <label className="check">
          <input type="checkbox" checked={dm} onChange={(e) => setDm(e.target.checked)} />
          <span>Include off-screen notes</span>
        </label>
      </div>
      <p className="hint" aria-live="polite" style={{ marginTop: 6, minHeight: 18 }}>
        {copied}
      </p>
    </section>
  );
}
