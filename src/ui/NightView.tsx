import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { MONSTER_BY_ID } from '../data';
import { die, tableRng } from '../engine/rng';
import { useStore } from '../store';
import { answerLines } from '../story/ai/brief';
import { modelInfo } from '../story/ai/client';
import { useOffScript, type OffScriptAnswer } from '../story/ai/offscript';
import { useAiSettings } from '../story/ai/partner';
import { addEntity, canStartSession, happened, tickThread } from '../story/campaign';
import { freshNames, personName, signName } from '../story/names';
import { addNpc, addPlace, endNight, sceneCast, tonight, type Tonight } from '../story/night';
import { useBender } from '../story/ai/bender';
import { canBend } from '../story/bend';
import { playing } from '../story/party';
import { useStory } from '../story/store';
import { preview, rawSegments, segments, type Segment } from '../story/text';
import { ENTITY_KINDS, SCENE_KINDS, type Campaign, type Entity, type Point, type Thread } from '../story/types';
import { HeroesPanel } from './HeroSheet';
import { KindIcon } from './icons';
import { StartDialog } from './PlanView';
import { Capture } from './StoryView';
import { Term } from './Term';
import { TvPanel, TvSend } from './TvControls';

const SCENE_LABEL = Object.fromEntries(SCENE_KINDS.map((k) => [k.id, k.label]));
const KIND_NAME = Object.fromEntries(ENTITY_KINDS.map((k) => [k.id, k.label]));

/** Text with the campaign's people, places and threads picked out. Nothing here is clickable: at the table, a stray click shouldn't move you off the screen. */
function Names({ parts }: { parts: Segment[] }) {
  return (
    <>
      {parts.map((s, i) =>
        s.type === 'text' || !s.known ? (
          <span key={i}>{s.value}</span>
        ) : (
          <b key={i} className={`name ${s.type}`}>
            {s.type === 'thread' ? `#${s.value}` : s.value}
          </b>
        ),
      )}
    </>
  );
}

const stored = (text: string, c: Campaign) => <Names parts={segments(text, c)} />;
const written = (raw: string, c: Campaign) => <Names parts={rawSegments(raw, c)} />;

/** Before the first scene: the pitch for session one, or what happened last time. */
function Opening({ t }: { t: Tonight }) {
  if (t.pitch) {
    return (
      <div className="say night-say">
        <div className="say-top">
          <div className="say-label">Before you start, tell the players this</div>
          <TvSend text={t.pitch} />
        </div>
        <p>{t.pitch}</p>
      </div>
    );
  }
  if (!t.last || (!t.last.happened.length && !t.last.hanging.length)) return null;
  return (
    <details className="panel night-last" open={!t.written.length}>
      <summary>
        <span className="lesson-kicker">Start with a reminder</span>
        <span className="hint">What happened in session {t.last.session}, to sum up for the players in your own words</span>
      </summary>
      <ul>
        {t.last.happened.slice(-8).map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
      {t.last.hanging.length > 0 && (
        <>
          <div className="night-label">Still hanging</div>
          <ul>
            {t.last.hanging.slice(0, 5).map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}

function CastCard({ e }: { e: Entity }) {
  const social = e.kind === 'person' || e.kind === 'faction';
  return (
    <div className={`night-who k-${e.kind}`}>
      <div className="night-who-name">
        {e.name}
        <span>
          {KIND_NAME[e.kind]}
          {social && e.stance !== 'neutral' ? `, ${e.stance}` : ''}
          {e.gone ? ', gone' : ''}
        </span>
      </div>
      {e.blurb && <p>{e.blurb}</p>}
      {e.wants && (
        <p>
          <i>Wants</i> {e.wants}
        </p>
      )}
      {e.secret && (
        <p className="secret">
          <i>Only you know</i> {e.secret}
        </p>
      )}
    </div>
  );
}

function ThreadChip({ t }: { t: Thread }) {
  const update = useStory((s) => s.update);
  const full = t.clock > 0 && t.filled >= t.clock;
  return (
    <div className="night-thread">
      <b>#{t.title}</b>
      {t.clock > 0 && (
        <>
          <span className="hint">
            <Term id="clock">Clock</Term> {t.filled} of {t.clock}
            {full ? ', full' : ''}
          </span>
          <button
            className="btn small ghost"
            disabled={full}
            title={t.strikes ? `When it fills: ${t.strikes}` : undefined}
            onClick={() => update((x) => tickThread(x, t.id), `Filled a segment of “${t.title}”`)}
          >
            Fill one
          </button>
        </>
      )}
    </div>
  );
}

function SceneCard({ p, n, of, go }: { p: Point; n: number; of: number; go: (step: -1 | 1) => void }) {
  const c = useStory((s) => s.campaign);
  const update = useStory((s) => s.update);
  const loadFight = useStore((s) => s.loadFight);
  const running = useStore((s) => !!s.combat);
  const setTab = useStore((s) => s.setTab);
  const [starting, setStarting] = useState(false);
  const scene = p.plan;
  if (!scene) return null;
  const { entities, threads } = sceneCast(p, c);
  const foes = scene.fight?.groups
    .map((g) => {
      const m = MONSTER_BY_ID.get(g.monsterId);
      return m ? `${g.count} × ${m.name}` : null;
    })
    .filter(Boolean)
    .join(', ');

  return (
    <article className="panel night-scene" aria-label={`Scene ${n} of ${of}`}>
      <div className="night-scene-top">
        <span className="lesson-kicker">
          Scene {n} of {of}
        </span>
        <span className={`scene-kind s-${scene.kind}`}>{SCENE_LABEL[scene.kind]}</span>
        <span className="spacer" />
        <button className="btn small ghost" disabled={n === 1} onClick={() => go(-1)}>
          Back
        </button>
        <button className="btn small ghost" disabled={n === of} onClick={() => go(1)}>
          Skip ahead
        </button>
      </div>

      {scene.readAloud && (
        <div className="say night-say">
          <div className="say-top">
            <div className="say-label">
              <Term id="read-aloud">Read this out</Term>
            </div>
            <TvSend text={preview(scene.readAloud, c)} />
          </div>
          <p>{preview(scene.readAloud, c)}</p>
        </div>
      )}

      <div className="night-label">How to run it</div>
      <p className="night-text">{stored(p.text, c)}</p>

      {scene.fight && foes && (
        <div className="night-fight">
          <div>
            <div className="night-label">The fight</div>
            <b>{foes}</b>
            {scene.fight.tier && (
              <span className={`scene-tier t-${scene.fight.tier.toLowerCase()}`} title="How the simulator rated this fight for the party">
                <Term id="verdict">{scene.fight.tier}</Term>
              </span>
            )}
            {scene.fight.note && <p className="hint">{scene.fight.note}</p>}
          </div>
          {running ? (
            <button className="btn" onClick={() => setTab('table')}>
              Back to the fight
            </button>
          ) : (
            <button
              className="btn primary"
              title="Rolls initiative and puts the fight on the table. When it ends you come back here."
              onClick={() => {
                if (!scene.fight) return;
                loadFight(scene.fight.level, scene.fight.groups, 'night');
                setStarting(true);
              }}
            >
              Start this fight
            </button>
          )}
        </div>
      )}

      {entities.length > 0 && (
        <>
          <div className="night-label">Who and where</div>
          <div className="night-cast">
            {entities.map((e) => (
              <CastCard key={e.id} e={e} />
            ))}
          </div>
        </>
      )}

      {threads.length > 0 && (
        <div className="night-threads">
          {threads.map((t) => (
            <ThreadChip key={t.id} t={t} />
          ))}
        </div>
      )}

      <div className="night-scene-foot">
        <span className="hint">Done with it? It goes into tonight’s story, and the next scene comes up.</span>
        <button className="btn primary" onClick={() => update((x) => happened(x, p.id), 'Played a scene')}>
          It happened
        </button>
      </div>
      {starting && <StartDialog onClose={() => setStarting(false)} returnTo="night" />}
    </article>
  );
}

function NoScenes({ t }: { t: Tonight }) {
  const c = useStory((s) => s.campaign);
  const setTab = useStore((s) => s.setTab);
  const later = c.points.some((p) => p.kind === 'idea' && p.plan && p.plan.session > t.session);
  return (
    <section className="panel empty night-empty">
      <h3>{t.written.length && (t.title || c.plan) ? 'That’s every scene planned for tonight' : `Nothing planned for session ${t.session}`}</h3>
      <p>
        {t.written.length && (t.title || c.plan)
          ? 'Keep playing from here. Write down what happens on the right, and if you get stuck, the off-script help is there.'
          : c.plan
            ? later
              ? 'The plan has scenes for later sessions but none for this one. Play it loose, and use the help on the right when you need something.'
              : 'The plan doesn’t go this far. You can plan again from the Story screen, or play it loose and write down what happens.'
            : 'Plan a campaign on the Story screen and every session comes with its scenes laid out here. Or just play, and write down what happens on the right.'}
      </p>
      {!c.plan && (
        <button className="btn primary" style={{ marginTop: 12 }} onClick={() => setTab('story')}>
          Go to the Story screen
        </button>
      )}
    </section>
  );
}

function EndNight({ t }: { t: Tonight }) {
  const c = useStory((s) => s.campaign);
  const update = useStory((s) => s.update);
  const [open, setOpen] = useState(false);
  const [carry, setCarry] = useState(true);
  const [ended, setEnded] = useState(0);
  const showBend = useBender((s) => s.show);
  const can = canStartSession(c);

  if (ended && ended === c.session) {
    return (
      <section className="panel night-ended" role="status">
        <p className="hint">
          Session {ended - 1} is done. Next time, this screen opens on session {ended}. The story partner on the Story screen can write a
          recap of it to read out at the start.
        </p>
        {canBend(c) && (
          <div className="night-bend">
            <p>
              Did it go off the plan? Claude can rewrite the sessions still to come so they follow from what happened tonight. You see
              every change before it’s kept.
            </p>
            <button className="btn primary" onClick={() => showBend(true)}>
              Bend the plan to fit
            </button>
          </div>
        )}
      </section>
    );
  }
  if (!open) {
    return (
      <div className="night-end">
        <button className="btn" onClick={() => setOpen(true)}>
          We’re done for tonight
        </button>
      </div>
    );
  }
  return (
    <section className="panel night-end-box">
      <h3>End session {t.session}</h3>
      {can ? (
        <>
          <p>
            You wrote down {t.written.length} {t.written.length === 1 ? 'thing' : 'things'} tonight.
          </p>
          {t.scenes.length > 0 && (
            <label className="check">
              <input type="checkbox" checked={carry} onChange={(e) => setCarry(e.target.checked)} />
              Move the {t.scenes.length === 1 ? 'scene' : `${t.scenes.length} scenes`} you didn’t get to into session {t.session + 1}
            </label>
          )}
        </>
      ) : (
        <p className="hint">
          Nothing’s written down for session {t.session} yet. Write at least one thing that happened, on the right, and then you can end
          it.
        </p>
      )}
      <div className="row" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
        <button className="btn ghost" onClick={() => setOpen(false)}>
          Not yet
        </button>
        <button
          className="btn primary"
          disabled={!can}
          onClick={() => {
            update((x) => endNight(x, carry), `Ended session ${t.session}`);
            setEnded(t.session + 1);
            setOpen(false);
          }}
        >
          End session {t.session}
        </button>
      </div>
    </section>
  );
}

function Tonights({ t }: { t: Tonight }) {
  const c = useStory((s) => s.campaign);
  if (!t.written.length) return <p className="hint">Nothing written yet tonight.</p>;
  const recent = [...t.written].reverse().slice(0, 10);
  return (
    <ul className="night-written">
      {recent.map((p) => (
        <li key={p.id}>
          <KindIcon kind={p.kind} />
          <span>{stored(p.text, c)}</span>
        </li>
      ))}
      {t.written.length > recent.length && <li className="hint">and {t.written.length - recent.length} earlier, on the Story screen</li>}
    </ul>
  );
}

function seconds(a: OffScriptAnswer, now: number): number {
  return Math.max(0, Math.round(((a.answered ?? now) - a.asked) / 1000));
}

function Answer({ a, scene }: { a: OffScriptAnswer; scene: Point | null }) {
  const c = useStory((s) => s.campaign);
  const update = useStory((s) => s.update);
  const addPoint = useStory((s) => s.addPoint);
  const { ask, stop, busy } = useOffScript();
  const [done, setDone] = useState<Record<string, string>>({});
  const [now, setNow] = useState(Date.now());
  const live = a.state === 'thinking' || a.state === 'writing';
  const lines = useMemo(() => answerLines(a.text), [a.text]);

  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [live]);

  const mark = (key: string, label: string) => setDone((d) => ({ ...d, [key]: label }));

  return (
    <div className="offscript-answer" aria-busy={live}>
      {a.label && <div className="xchg-q">{a.label}</div>}

      {a.npc && (
        <div className="night-who k-person">
          <div className="night-who-name">
            {a.npc.name}
            <span>someone new</span>
          </div>
          {a.npc.look && <p>{a.npc.look}</p>}
          {a.npc.voice && (
            <p>
              <i>How they come across</i> {a.npc.voice}
            </p>
          )}
          {a.npc.line && <p className="night-line">“{a.npc.line.replace(/^["“]|["”]$/g, '')}”</p>}
          {a.npc.wants && (
            <p>
              <i>Wants</i> {a.npc.wants}
            </p>
          )}
          {a.npc.secret && (
            <p className="secret">
              <i>Only you know</i> {a.npc.secret}
            </p>
          )}
          <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
            <button
              className="btn small"
              disabled={!!done.npc}
              onClick={() => {
                const npc = a.npc;
                if (!npc) return;
                update((x) => addNpc(x, npc));
                mark('npc', 'Added');
              }}
            >
              {done.npc ?? 'Add to the cast'}
            </button>
            <button className="btn small ghost" disabled={busy} onClick={() => void ask('person', scene)}>
              Someone else
            </button>
          </div>
        </div>
      )}

      {a.place && (
        <div className="night-who k-place">
          <div className="night-who-name">
            {a.place.name}
            <span>somewhere new</span>
          </div>
          {a.place.first && (
            <div className="say night-say small">
              <div className="say-top">
                <div className="say-label">Read this out</div>
                <TvSend text={a.place.first} title={a.place.name} />
              </div>
              <p>{a.place.first}</p>
            </div>
          )}
          {a.place.who && (
            <p>
              <i>Who’s there</i> {a.place.who}
            </p>
          )}
          {a.place.trouble && (
            <p className="secret">
              <i>What could go wrong</i> {a.place.trouble}
            </p>
          )}
          <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
            <button
              className="btn small"
              disabled={!!done.place}
              onClick={() => {
                const place = a.place;
                if (!place) return;
                update((x) => addPlace(x, place));
                mark('place', 'Added');
              }}
            >
              {done.place ?? 'Add to places'}
            </button>
            <button className="btn small ghost" disabled={busy} onClick={() => void ask('place', scene)}>
              Somewhere else
            </button>
          </div>
        </div>
      )}

      {!a.npc && !a.place && lines.length > 0 && (
        <div className="xchg-a">
          {lines.map((l, i) =>
            l.kind === 'para' ? (
              <p key={i}>{written(l.raw, c)}</p>
            ) : (
              <div key={i} className="item">
                <div>{written(l.raw, c)}</div>
                {a.state === 'done' && (
                  <div className="offscript-keep">
                    <button
                      className="btn small"
                      disabled={!!done[i]}
                      title="Adds it to tonight’s story"
                      onClick={() => {
                        addPoint(l.raw, 'beat');
                        mark(String(i), 'In the story');
                      }}
                    >
                      {done[i] ?? 'It happened'}
                    </button>
                    {!done[i] && (
                      <button
                        className="btn small ghost"
                        title="Keeps it as an idea, out of the story until you use it"
                        onClick={() => {
                          addPoint(l.raw, 'idea');
                          mark(String(i), 'Kept for later');
                        }}
                      >
                        Later
                      </button>
                    )}
                  </div>
                )}
              </div>
            ),
          )}
        </div>
      )}

      {live && (
        <p className="hint">
          {a.state === 'thinking' ? 'Thinking' : 'Writing'}… {seconds(a, now)}s{' '}
          <button className="btn small ghost" onClick={stop}>
            Stop
          </button>
        </p>
      )}
      {a.state === 'stopped' && <p className="hint">Stopped.</p>}
      {a.state === 'error' && (
        <p className="xchg-error" role="alert">
          {a.error}
        </p>
      )}
      {a.state === 'done' && <p className="xchg-meta">Took {seconds(a, now)} seconds.</p>}
    </div>
  );
}

/** Help for when the players go somewhere nobody planned. */
function OffScript({ scene }: { scene: Point | null }) {
  const c = useStory((s) => s.campaign);
  const update = useStory((s) => s.update);
  const model = useAiSettings((s) => s.model);
  const { answer, busy, ask, clear } = useOffScript();
  const [q, setQ] = useState('');
  const taken = c.entities.map((e) => e.name);
  const make = () => ({ people: freshNames(personName, 5, taken), signs: freshNames(signName, 2, taken) });
  const [names, setNames] = useState<{ people: string[]; signs: string[] } | null>(null);
  const [added, setAdded] = useState<string[]>([]);

  return (
    <section className="panel offscript">
      <h2>They went off script</h2>
      <p className="hint">
        Quick help from {modelInfo(model).label}, built from your notes and the scene you’re on. It takes a few seconds. Names are
        instant.
      </p>
      <div className="offscript-btns">
        <button className="btn" disabled={busy} onClick={() => void ask('person', scene)}>
          Someone new
        </button>
        <button className="btn" disabled={busy} onClick={() => void ask('place', scene)}>
          A place
        </button>
        <button className="btn" disabled={busy} onClick={() => void ask('next', scene)}>
          What happens now?
        </button>
        <button
          className="btn"
          onClick={() => {
            setNames(make());
            setAdded([]);
          }}
        >
          Just a name
        </button>
      </div>
      <form
        className="offscript-ask"
        onSubmit={(e) => {
          e.preventDefault();
          if (!q.trim()) return;
          void ask('ask', scene, q);
          setQ('');
        }}
      >
        <input
          className="field"
          aria-label="What do the players want to do?"
          placeholder="They want to… bribe the guard, swim for it"
          value={q}
          onChange={(e) => setQ(e.target.value.slice(0, 400))}
        />
        <button className="btn" disabled={busy || !q.trim()}>
          Ask
        </button>
      </form>

      {names && (
        <div className="offscript-names">
          <div className="night-label">People</div>
          <div className="offscript-name-row">
            {names.people.map((n) => (
              <button
                key={n}
                className="chip"
                disabled={added.includes(n)}
                title="Add them to the cast"
                onClick={() => {
                  update((x) => addEntity(x, n, 'person'));
                  setAdded([...added, n]);
                }}
              >
                {n} {added.includes(n) ? '✓' : '+'}
              </button>
            ))}
          </div>
          <div className="night-label">Inns, shops and boats</div>
          <div className="offscript-name-row">
            {names.signs.map((n) => (
              <span key={n} className="chip static">
                {n}
              </span>
            ))}
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn small ghost" onClick={() => setNames(make())}>
              More names
            </button>
            <button className="btn small ghost" onClick={() => setNames(null)}>
              Close
            </button>
          </div>
        </div>
      )}

      {answer && (
        <>
          <Answer key={answer.asked} a={answer} scene={scene} />
          {!busy && (
            <button className="btn small ghost" onClick={clear}>
              Clear
            </button>
          )}
        </>
      )}
    </section>
  );
}

function QuickDice() {
  const [last, setLast] = useState<{ sides: number; value: number; at: number } | null>(null);
  return (
    <section className="panel quick-dice">
      <h2>Roll</h2>
      <div className="quick-dice-row">
        {[20, 12, 10, 8, 6, 4].map((s) => (
          <button key={s} className="btn small" onClick={() => setLast({ sides: s, value: die(tableRng, s), at: Date.now() })}>
            d{s}
          </button>
        ))}
      </div>
      {last && (
        <div className="quick-dice-result" key={last.at} role="status">
          <span>d{last.sides}</span>
          <b>{last.value}</b>
          {last.sides === 20 && last.value === 20 && <span>a natural 20</span>}
          {last.sides === 20 && last.value === 1 && <span>a natural 1</span>}
        </div>
      )}
      <p className="hint">The Dice button at the top does more: several dice at once, advantage, adding a bonus.</p>
    </section>
  );
}

/**
 * Which scene is up, kept outside the screen so it survives a trip to Run a fight and back.
 * `order` is the scene list as last seen, to find the one after a scene that's just been played.
 */
const useSceneAt = create<{ id: string | null; order: string[] }>(() => ({ id: null, order: [] }));

/** One screen for running tonight's session, from the first thing you say to ending it. */
export function NightView() {
  const c = useStory((s) => s.campaign);
  const t = useMemo(() => tonight(c), [c]);
  const currentId = useSceneAt((s) => s.id);
  const setCurrentId = (id: string | null) => useSceneAt.setState({ id });
  const found = t.scenes.findIndex((p) => p.id === currentId);
  const idx = found >= 0 ? found : 0;
  const scene = t.scenes[idx] ?? null;
  const go = (step: -1 | 1) => setCurrentId(t.scenes[Math.max(0, Math.min(t.scenes.length - 1, idx + step))]?.id ?? null);

  // When a scene is played it leaves the list; the one after it comes up, not the first.
  useEffect(() => {
    const ids = t.scenes.map((p) => p.id);
    const { id, order } = useSceneAt.getState();
    if (id && !ids.includes(id)) {
      const after = order.slice(order.indexOf(id) + 1).find((x) => ids.includes(x));
      useSceneAt.setState({ id: after ?? ids[ids.length - 1] ?? null });
    }
    useSceneAt.setState({ order: ids });
  }, [t.scenes]);

  return (
    <main className="night">
      <section className="night-main">
        <header className="panel night-head">
          <div className="lesson-kicker">
            Game night · Session {t.session}
            {t.level ? ` · level ${t.level}` : ''}
          </div>
          <h2 className="night-title">{t.title || c.name}</h2>
          {t.summary && <p className="night-summary">{t.summary}</p>}
          {t.scenes.length > 0 && (
            <ol className="night-steps" aria-label="Tonight’s scenes">
              {t.scenes.map((p, i) => (
                <li key={p.id}>
                  <button
                    className={`night-step${i === idx ? ' on' : ''}`}
                    aria-current={i === idx ? 'step' : undefined}
                    onClick={() => setCurrentId(p.id)}
                    title={p.plan ? SCENE_LABEL[p.plan.kind] : undefined}
                  >
                    {i + 1}
                    {p.plan?.fight ? ' ⚔' : ''}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </header>

        <Opening t={t} />

        <HeroesPanel open={t.session === 1 && !t.written.length && !playing(c).length} />

        {scene ? <SceneCard key={scene.id} p={scene} n={idx + 1} of={t.scenes.length} go={go} /> : <NoScenes t={t} />}

        <EndNight t={t} />
      </section>

      <aside className="night-side">
        <section className="panel">
          <h2>What happened</h2>
          <Capture />
          <Tonights t={t} />
        </section>
        <OffScript scene={scene} />
        <TvPanel />
        <QuickDice />
      </aside>
    </main>
  );
}
