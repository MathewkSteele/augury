import { useEffect, useState } from 'react';
import { MONSTER_BY_ID } from '../data';
import { useStore } from '../store';
import { modelInfo } from '../story/ai/client';
import { useAiSettings } from '../story/ai/partner';
import { useBender } from '../story/ai/bender';
import { LENGTHS, TONES, usePlanner } from '../story/ai/planner';
import { canBend } from '../story/bend';
import { planStart, plannedScenes } from '../story/plan';
import { useStory } from '../story/store';
import { preview } from '../story/text';
import { SCENE_KINDS, type Point } from '../story/types';
import { Term } from './Term';

const SCENE_LABEL = Object.fromEntries(SCENE_KINDS.map((k) => [k.id, k.label]));

function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The planner: what you want, the wait, and a look at the plan before it goes in. */
export function PlannerModal() {
  const c = useStory((s) => s.campaign);
  const p = usePlanner();
  const provider = useAiSettings((s) => s.provider);
  const model = useAiSettings((s) => s.model);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (p.status !== 'running') return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [p.status]);

  if (!p.open) return null;
  const close = () => p.show(false);
  const r = p.request;
  const known = c.entities.length;
  const old = plannedScenes(c).length;
  const start = planStart(c);

  return (
    <div className="scrim" onClick={p.status === 'running' ? undefined : close}>
      <div
        className="modal wide planner"
        role="dialog"
        aria-label="Plan a campaign"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && p.status !== 'running') close();
        }}
      >
        {p.status === 'form' && (
          <>
            <div className="body stack">
              <div>
                <h3>Plan a campaign</h3>
                <p className="hint">
                  Claude writes the whole thing: the people and places, what’s really going on, and every session scene by scene, with
                  the fights already picked. It all lands in your notes, where you can change anything.
                </p>
              </div>
              <label className="lf">
                <span>What’s it about? (optional)</span>
                <textarea
                  className="field"
                  rows={3}
                  placeholder="Pirates and a cursed island. A heist in a city of thieves. Or leave it empty and let Claude pick."
                  value={r.idea}
                  onChange={(e) => p.setRequest({ idea: e.target.value.slice(0, 1500) })}
                />
              </label>
              <div className="lf">
                <span>Feel</span>
                <div className="kinds">
                  {TONES.map((t) => (
                    <button key={t} className={`chip${r.tone === t ? ' on' : ''}`} aria-pressed={r.tone === t} onClick={() => p.setRequest({ tone: t })}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="lf">
                <span>How long</span>
                <div className="seg" role="group" aria-label="How long">
                  {LENGTHS.map((l) => (
                    <button key={l.sessions} aria-pressed={r.sessions === l.sessions} onClick={() => p.setRequest({ sessions: l.sessions })}>
                      {l.label} · {l.note.replace('About ', '')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
                <div className="lf">
                  <span>Players</span>
                  <div className="stepper">
                    <button aria-label="One fewer player" onClick={() => p.setRequest({ players: Math.max(1, r.players - 1) })}>
                      −
                    </button>
                    <span>{r.players}</span>
                    <button aria-label="One more player" onClick={() => p.setRequest({ players: Math.min(8, r.players + 1) })}>
                      +
                    </button>
                  </div>
                </div>
                <label className="lf">
                  <span>
                    Starting <Term id="level">level</Term>
                  </span>
                  <select className="field" value={r.startLevel} onChange={(e) => p.setRequest({ startLevel: Number(e.target.value) })}>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <ul className="notes">
                <li>
                  {known
                    ? `It keeps the ${known} people, places and things you’ve already added, and the threads, and writes them in.`
                    : 'Add people, places or threads first if you want them in it. Otherwise Claude makes it all up.'}
                </li>
                {old > 0 && <li>It replaces the {old} planned scenes from your last plan. Anything that’s already happened stays.</li>}
                <li>The first planned session will be session {start}.</li>
                <li>
                  It uses {modelInfo(model).label}
                  {provider === 'claude-code' ? ' through Claude Code' : ' on your API key'}, and a whole campaign takes a few minutes to
                  write.
                </li>
              </ul>
            </div>
            <div className="foot">
              <button className="btn" onClick={close}>
                Cancel
              </button>
              <button className="btn primary" onClick={() => void p.run()}>
                Plan it
              </button>
            </div>
          </>
        )}

        {p.status === 'running' && (
          <div className="body planning" aria-live="polite">
            <div className="planning-mark" aria-hidden />
            <h3>Writing your campaign…</h3>
            <p className="hint">
              {p.chars ? `${p.chars.toLocaleString('en-US')} characters so far.` : 'Claude thinks it through before it writes anything.'} This
              usually takes a few minutes. {clock(now - p.startedAt)}
            </p>
            <button className="btn" onClick={p.stop}>
              Stop
            </button>
          </div>
        )}

        {p.status === 'error' && (
          <>
            <div className="body stack">
              <h3>That didn’t work</h3>
              <p className="xchg-error" role="alert">
                {p.error}
              </p>
            </div>
            <div className="foot">
              <button className="btn" onClick={close}>
                Close
              </button>
              <button className="btn primary" onClick={p.back}>
                Try again
              </button>
            </div>
          </>
        )}

        {p.status === 'review' && p.draft && (
          <>
            <div className="body stack">
              <div>
                <div className="lesson-kicker">
                  {p.draft.tone} · level {p.draft.startLevel} to {p.draft.endLevel}
                </div>
                <h3 className="plan-title">{p.draft.title}</h3>
              </div>
              {p.draft.pitch && (
                <div className="say">
                  <div className="say-label">What you tell the players</div>
                  <p>{p.draft.pitch}</p>
                </div>
              )}
              <p className="hint">
                {p.draft.sessions.length} sessions, {p.draft.sessions.reduce((n, s) => n + s.scenes.length, 0)} scenes, {p.draft.cast.length}{' '}
                people, places and things, {p.draft.threads.length} threads.
              </p>
              <ol className="plan-sessions">
                {p.draft.sessions.map((s, i) => (
                  <li key={i}>
                    <b>
                      Session {start + i}: {s.title}
                    </b>
                    <span>{s.summary}</span>
                  </li>
                ))}
              </ol>
              {(() => {
                const fights = p.draft.sessions.flatMap((s) => s.scenes.filter((sc) => sc.groups.length));
                const changed = fights.filter((f) => f.note);
                if (!fights.length) return null;
                return (
                  <div className="hint">
                    Augury ran all {fights.length} fights through the simulator for {p.request.players} players
                    {changed.length
                      ? `, and resized ${changed.length} of them so none is likely to wipe out the party and the last one is a real fight:`
                      : ', and they all came out fair.'}
                    {changed.length > 0 && (
                      <ul className="notes">
                        {changed.map((f, i) => (
                          <li key={i}>{f.note}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })()}
              {p.draft.unknownMonsters.length > 0 && (
                <p className="hint">
                  Claude used some monsters Augury doesn’t have ({p.draft.unknownMonsters.join(', ')}), so those fights don’t have
                  monsters attached. The scenes are still there.
                </p>
              )}
            </div>
            <div className="foot">
              <button className="btn" onClick={p.back}>
                Start over
              </button>
              <button className="btn primary" onClick={p.accept}>
                Add it to my campaign
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** The plan at the top of the Story screen: the pitch, the secret, and the shape of it. */
export function PlanCard() {
  const c = useStory((s) => s.campaign);
  const show = usePlanner((s) => s.show);
  const showBend = useBender((s) => s.show);
  const plan = c.plan;
  if (!plan) return null;
  const byAct = plan.acts.length ? plan.acts : [{ title: '', summary: '' }];
  return (
    <details className="plan-card" open>
      <summary>
        <span className="lesson-kicker">The plan</span>
        <span className="plan-card-title">{plan.title}</span>
        <span className="hint">
          {plan.tone} · {plan.sessions.length} {plan.sessions.length === 1 ? 'session' : 'sessions'} ·{' '}
          {plan.startLevel === plan.endLevel ? `level ${plan.startLevel}` : `level ${plan.startLevel} to ${plan.endLevel}`}
        </span>
      </summary>
      {plan.pitch && (
        <div className="say">
          <div className="say-label">Tell the players this before the first session</div>
          <p>{plan.pitch}</p>
        </div>
      )}
      {plan.overview && (
        <details className="fold">
          <summary>What’s really going on (only for you)</summary>
          <p className="plan-overview">{plan.overview}</p>
        </details>
      )}
      <details className="fold">
        <summary>The sessions</summary>
        {byAct.map((a, i) => (
          <div key={i} className="plan-act">
            {a.title && (
              <div className="rail-kind">
                Act {i + 1}: {a.title}
              </div>
            )}
            {a.summary && <p className="hint">{a.summary}</p>}
            <ol className="plan-sessions">
              {plan.sessions
                .filter((s) => !plan.acts.length || s.act === i + 1)
                .map((s) => (
                  <li key={s.n} className={s.n === c.session ? 'now' : s.n < c.session ? 'past' : ''}>
                    <b>
                      Session {s.n}: {s.title}
                    </b>
                    <span>{s.summary}</span>
                  </li>
                ))}
            </ol>
          </div>
        ))}
      </details>
      <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>
        {canBend(c) && (
          <button className="btn small" onClick={() => showBend(true)} title="Claude rewrites the sessions still to come to follow from what has happened">
            Bend it to fit what’s happened
          </button>
        )}
        <button className="btn small ghost" onClick={() => show(true)}>
          Plan it again
        </button>
        {plan.bent && <span className="hint">Last bent to fit session {plan.bent.after}.</span>}
      </div>
    </details>
  );
}

/** Under a planned scene: what kind it is, the words to read out, and the fight if there is one. */
export function SceneExtras({ p }: { p: Point }) {
  const c = useStory((s) => s.campaign);
  const loadFight = useStore((s) => s.loadFight);
  const [reading, setReading] = useState(false);
  const scene = p.plan;
  if (!scene) return null;
  const foes = scene.fight?.groups
    .map((g) => {
      const m = MONSTER_BY_ID.get(g.monsterId);
      return m ? `${g.count} × ${m.name}` : null;
    })
    .filter(Boolean)
    .join(', ');
  return (
    <div className="scene">
      <div className="scene-row">
        <span className={`scene-kind s-${scene.kind}`}>{SCENE_LABEL[scene.kind]}</span>
        {scene.readAloud && (
          <button className="btn small ghost" aria-expanded={reading} onClick={() => setReading(!reading)}>
            {reading ? 'Hide the read-aloud' : 'Read aloud'}
          </button>
        )}
        {scene.fight && foes && (
          <>
            <span className="scene-foes">{foes}</span>
            {scene.fight.tier && (
              <span className={`scene-tier t-${scene.fight.tier.toLowerCase()}`} title="How the simulator rated this fight for the party">
                <Term id="verdict">{scene.fight.tier}</Term>
              </span>
            )}
            <button
              className="btn small"
              title="Loads this fight on Plan a fight, so you can see how it's likely to go"
              onClick={() => scene.fight && loadFight(scene.fight.level, scene.fight.groups)}
            >
              Check this fight
            </button>
          </>
        )}
      </div>
      {scene.fight?.note && <p className="hint scene-note">{scene.fight.note}</p>}
      {reading && scene.readAloud && (
        <div className="say">
          <div className="say-label">Read this out</div>
          <p>{preview(scene.readAloud, c)}</p>
        </div>
      )}
    </div>
  );
}
