import { useEffect, useState } from 'react';
import { modelInfo } from '../story/ai/client';
import { useBender } from '../story/ai/bender';
import { useAiSettings } from '../story/ai/partner';
import { planStart } from '../story/plan';
import { useStory } from '../story/store';
import type { BendReview, FieldChange } from '../story/bend';

function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Claude writes names as @[Name] and #[Title]; on the review they're just names. */
const plain = (s: string) => s.replace(/[@#]\[([^\]]+)\]/g, '$1');

function Field({ f }: { f: FieldChange }) {
  return (
    <li>
      <i>{f.label}</i>{' '}
      {f.from && (
        <>
          <s>{plain(f.from)}</s> →{' '}
        </>
      )}
      {plain(f.to)}
    </li>
  );
}

function Review({ r }: { r: BendReview }) {
  const draft = useBender((s) => s.draft);
  const players = useBender((s) => s.request.players);
  if (!draft) return null;
  const fights = draft.sessions.flatMap((s) => s.scenes.filter((sc) => sc.groups.length));
  const resized = fights.filter((f) => f.note);
  return (
    <div className="body stack bend-review">
      <div>
        <div className="lesson-kicker">The plan from session {r.base} on</div>
        <h3>What Claude would change</h3>
      </div>

      {draft.changes.length > 0 && (
        <ol className="bend-changes">
          {draft.changes.map((ch, i) => (
            <li key={i}>
              <b>{plain(ch.what)}</b>
              {ch.why && <span> {plain(ch.why)}</span>}
            </li>
          ))}
        </ol>
      )}

      {r.warnings.length > 0 && (
        <ul className="notes bend-warn">
          {r.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}

      <div>
        <div className="rail-kind">The sessions</div>
        <ol className="plan-sessions">
          {r.sessions.map((s) => (
            <li key={s.n}>
              <b>
                Session {s.n}: {s.title}
              </b>
              {s.was && <span className="hint"> Was “{s.was}”.</span>}
              <span>{plain(s.summary)}</span>
              <span className="hint">
                {s.scenes} {s.scenes === 1 ? 'scene' : 'scenes'}
                {s.fights ? `, ${s.fights} ${s.fights === 1 ? 'fight' : 'fights'}` : ''}, level {s.level}
              </span>
            </li>
          ))}
        </ol>
        {r.dropped.length > 0 && (
          <p className="hint">The new plan is shorter. It drops {r.dropped.map((d) => `session ${d.n} (“${d.title}”)`).join(', ')}.</p>
        )}
        <p className="hint">
          {r.scenesBefore} planned {r.scenesBefore === 1 ? 'scene' : 'scenes'} would be replaced by {r.scenesAfter}. Nothing that has
          happened changes.
        </p>
      </div>

      {r.cast.length > 0 && (
        <div>
          <div className="rail-kind">People, places and things</div>
          <ul className="bend-list">
            {r.cast.map((e) => (
              <li key={e.name}>
                <b>{e.name}</b>{' '}
                <span className={`bend-tag ${e.change}`}>
                  {e.change === 'new' ? 'new' : e.change === 'gone' ? 'out of the story' : 'changed'}
                </span>
                {e.fields.length > 0 && (
                  <ul>
                    {e.fields.map((f) => (
                      <Field key={f.label} f={f} />
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.threads.length > 0 && (
        <div>
          <div className="rail-kind">Threads</div>
          <ul className="bend-list">
            {r.threads.map((t) => (
              <li key={t.title}>
                <b>#{t.title}</b> <span className={`bend-tag ${t.change}`}>{t.change === 'new' ? 'new' : 'changed'}</span>
                {t.fields.length > 0 && (
                  <ul>
                    {t.fields.map((f) => (
                      <Field key={f.label} f={f} />
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {fights.length > 0 && (
        <p className="hint">
          Augury ran all {fights.length} fights through the simulator for {players} players
          {resized.length
            ? ` and resized ${resized.length} of them, so none is likely to wipe out the party.`
            : ', and they all came out fair.'}
        </p>
      )}
      {draft.unknownMonsters.length > 0 && (
        <p className="hint">
          Claude used some monsters Augury doesn’t have ({draft.unknownMonsters.join(', ')}), so those fights don’t have monsters attached.
          The scenes are still there.
        </p>
      )}
    </div>
  );
}

/** Bending the plan to fit what happened: what to tell Claude, the wait, every change, and keeping it. */
export function BendModal() {
  const c = useStory((s) => s.campaign);
  const undo = useStory((s) => s.undo);
  const undoLabel = useStory((s) => s.undoLabel);
  const b = useBender();
  const provider = useAiSettings((s) => s.provider);
  const model = useAiSettings((s) => s.model);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (b.status !== 'running') return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [b.status]);

  if (!b.open) return null;
  const close = () => b.show(false);
  const base = planStart(c);

  return (
    <div className="scrim" onClick={b.status === 'running' || b.status === 'review' ? undefined : close}>
      <div
        className="modal wide planner bend"
        role="dialog"
        aria-label="Bend the plan to fit what happened"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && b.status !== 'running') close();
        }}
      >
        {b.status === 'form' && (
          <>
            <div className="body stack">
              <div>
                <h3>Bend the plan to fit what happened</h3>
                <p className="hint">
                  Claude reads what you wrote down at the table and rewrites the sessions still to come so they follow from it. Whoever the
                  party killed stays dead, choices come back around, and a thread they ignored gets worse. You see every change before
                  anything’s kept.
                </p>
              </div>
              <label className="lf">
                <span>Anything it should know? (optional)</span>
                <textarea
                  className="field"
                  rows={4}
                  autoFocus
                  placeholder="Things you didn’t write down, or where you’d like it to go. “They’re sure the captain is behind it all.” “One of them lives for the fights, so more of those.”"
                  value={b.request.note}
                  onChange={(e) => b.setRequest({ note: e.target.value.slice(0, 2000) })}
                />
              </label>
              <div className="lf">
                <span>Players</span>
                <div className="stepper">
                  <button
                    aria-label="One fewer player"
                    onClick={() =>
                      b.setRequest({
                        players: Math.max(1, b.request.players - 1),
                      })
                    }
                  >
                    −
                  </button>
                  <span>{b.request.players}</span>
                  <button
                    aria-label="One more player"
                    onClick={() =>
                      b.setRequest({
                        players: Math.min(8, b.request.players + 1),
                      })
                    }
                  >
                    +
                  </button>
                </div>
              </div>
              <ul className="notes">
                <li>It rewrites session {base} onward. Sessions already played aren’t touched.</li>
                <li>
                  It uses {modelInfo(model).label}
                  {provider === 'claude-code' ? ' through Claude Code' : ' on your API key'}, and takes a few minutes.
                </li>
              </ul>
            </div>
            <div className="foot">
              <button className="btn" onClick={close}>
                Cancel
              </button>
              <button className="btn primary" onClick={() => void b.run()}>
                Bend it
              </button>
            </div>
          </>
        )}

        {b.status === 'running' && (
          <div className="body planning" aria-live="polite">
            <div className="planning-mark" aria-hidden />
            <h3>Reworking the plan…</h3>
            <p className="hint">
              {b.chars
                ? `${b.chars.toLocaleString('en-US')} characters so far.`
                : 'Claude reads everything that happened before it writes.'}{' '}
              This usually takes a few minutes. {clock(now - b.startedAt)}
            </p>
            <button className="btn" onClick={b.stop}>
              Stop
            </button>
          </div>
        )}

        {b.status === 'error' && (
          <>
            <div className="body stack">
              <h3>That didn’t work</h3>
              <p className="xchg-error" role="alert">
                {b.error}
              </p>
            </div>
            <div className="foot">
              <button className="btn" onClick={close}>
                Close
              </button>
              <button className="btn primary" onClick={b.back}>
                Try again
              </button>
            </div>
          </>
        )}

        {b.status === 'review' && b.review && (
          <>
            <Review r={b.review} />
            <div className="foot">
              <button
                className="btn ghost"
                onClick={() => {
                  b.back();
                  close();
                }}
              >
                Leave the plan as it was
              </button>
              <button className="btn" onClick={b.back}>
                Try again
              </button>
              <button className="btn primary" onClick={b.keep}>
                Keep these changes
              </button>
            </div>
          </>
        )}

        {b.status === 'kept' && (
          <>
            <div className="body stack">
              <h3>The plan’s bent</h3>
              <p className="hint">The coming sessions are in your notes now, and Game night will lay them out when you get there.</p>
            </div>
            <div className="foot">
              {undoLabel.startsWith('Bent the plan') && (
                <button
                  className="btn ghost"
                  onClick={() => {
                    undo();
                    b.back();
                  }}
                >
                  Undo it
                </button>
              )}
              <button
                className="btn primary"
                autoFocus
                onClick={() => {
                  b.back();
                  close();
                }}
              >
                Done
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
