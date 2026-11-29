import { useMemo, useState } from 'react';
import { addEntity, addThread, countFor, lastSeen, patchEntity, patchThread, removeEntity, removeThread, tickThread } from '../story/campaign';
import { useStory } from '../story/store';
import { ENTITY_KINDS, STANCES, type Campaign, type Entity, type EntityKind, type Thread } from '../story/types';
import { ClockDial } from './icons';
import { Term } from './Term';

const CLOCK_SIZES = [0, 4, 6, 8];

/** A name box that changes the campaign only when you leave it, and snaps back if the name is refused. */
function NameField({ value, label, commit }: { value: string; label: string; commit: (next: string) => boolean }) {
  const [v, setV] = useState(value);
  return (
    <input
      className="field"
      aria-label={label}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        if (v.trim() === value || !commit(v)) setV(value);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}

function Clock({ t }: { t: Thread }) {
  const update = useStory((s) => s.update);
  const full = t.filled >= t.clock;
  return (
    <span className="pips" role="group" aria-label={`Clock: ${t.filled} of ${t.clock} filled`}>
      {Array.from({ length: t.clock }, (_, i) => (
        <button
          key={i}
          className={`pip${i < t.filled ? ' full' : ''}${full ? ' fail' : ''}`}
          aria-label={`Set the clock to ${t.filled === i + 1 ? i : i + 1} of ${t.clock}`}
          title={t.strikes ? `When it fills: ${t.strikes}` : 'Click to fill or empty the clock'}
          onClick={() => update((c) => patchThread(c, t.id, { filled: t.filled === i + 1 ? i : i + 1 }))}
        />
      ))}
    </span>
  );
}

function ThreadEditor({ t }: { t: Thread }) {
  const update = useStory((s) => s.update);
  const setFocus = useStory((s) => s.setFocus);
  const patch = (p: Partial<Thread>) => update((c) => patchThread(c, t.id, p));
  return (
    <div className="editor">
      <label className="lf">
        <span>Title</span>
        <NameField
          key={t.title}
          value={t.title}
          label="Thread title"
          commit={(next) => {
            patch({ title: next });
            return useStory.getState().campaign.threads.find((x) => x.id === t.id)?.title !== t.title;
          }}
        />
      </label>
      <label className="lf">
        <span>What is really going on · your eyes only</span>
        <textarea className="field" rows={3} value={t.truth} onChange={(e) => patch({ truth: e.target.value })} />
      </label>
      <div className="lf">
        <span>
          <Term id="clock">Countdown clock</Term>
        </span>
        <div className="seg" role="group" aria-label="Clock size">
          {CLOCK_SIZES.map((n) => (
            <button key={n} aria-pressed={t.clock === n} onClick={() => patch({ clock: n })}>
              {n === 0 ? 'None' : n}
            </button>
          ))}
        </div>
      </div>
      {t.clock > 0 && (
        <div className="lf">
          <span>Segments filled · click one to set it</span>
          <Clock t={t} />
        </div>
      )}
      {t.clock > 0 && (
        <label className="lf">
          <span>When the clock fills</span>
          <input className="field" value={t.strikes} placeholder="What happens" onChange={(e) => patch({ strikes: e.target.value })} />
        </label>
      )}
      <div className="row">
        <button className="btn small" onClick={() => patch({ open: !t.open })}>
          {t.open ? 'Mark resolved' : 'Reopen'}
        </button>
        <button
          className="btn small ghost danger"
          onClick={() => {
            setFocus(null);
            update((c) => removeThread(c, t.id), `Deleted the thread “${t.title}”`);
          }}
        >
          Delete
        </button>
      </div>
    </div>
  );
}

function ThreadRow({ t, c, seen }: { t: Thread; c: Campaign; seen: Map<string, number> }) {
  const on = useStory((s) => s.focus?.type === 'thread' && s.focus.id === t.id);
  const setFocus = useStory((s) => s.setFocus);
  const update = useStory((s) => s.update);
  const tick = (id: string) => update((x) => tickThread(x, id));
  const n = countFor(c, t.id);
  return (
    <div className={`rail-item${on ? ' on' : ''}${t.open ? '' : ' closed'}`}>
      <button className="rail-name" aria-expanded={on} onClick={() => setFocus(on ? null : { type: 'thread', id: t.id })}>
        {t.title}
      </button>
      <div className="rail-meta">
        {t.clock > 0 && (
          <button
            className="dial-btn"
            disabled={t.filled >= t.clock}
            aria-label={`Clock: ${t.filled} of ${t.clock} filled. ${t.filled >= t.clock ? 'It’s full.' : 'Fill the next segment.'}`}
            title={t.filled >= t.clock ? `Full${t.strikes ? `: ${t.strikes}` : ''}` : `${t.filled} of ${t.clock}. Click to fill the next segment.`}
            onClick={() => tick(t.id)}
          >
            <ClockDial filled={t.filled} of={t.clock} />
          </button>
        )}
        <span className="hint">
          {t.open ? '' : 'Resolved · '}
          {n === 0 ? 'no points yet' : `${n} ${n === 1 ? 'point' : 'points'} · last in session ${seen.get(t.id) ?? t.since}`}
        </span>
      </div>
      {on && <ThreadEditor t={t} />}
    </div>
  );
}

export function ThreadsPanel() {
  const c = useStory((s) => s.campaign);
  const update = useStory((s) => s.update);
  const [title, setTitle] = useState('');
  const [showDone, setShowDone] = useState(false);
  const seen = useMemo(() => lastSeen(c), [c]);
  const open = c.threads.filter((t) => t.open);
  const done = c.threads.filter((t) => !t.open);
  return (
    <section className="panel">
      <h2>
        <Term id="thread">Threads</Term>
        {c.threads.length > 0 && <span className="count">{open.length} open</span>}
      </h2>
      {!c.threads.length && (
        <p className="hint" style={{ marginBottom: 10 }}>
          A thread is a plot line you want to keep hold of. Add one here, or type <b>#name</b> in a point. Give it a clock when
          something’s counting down.
        </p>
      )}
      {open.map((t) => (
        <ThreadRow key={t.id} t={t} c={c} seen={seen} />
      ))}
      {done.length > 0 && (
        <button className="btn small ghost" style={{ margin: '6px 0' }} onClick={() => setShowDone(!showDone)}>
          {showDone ? 'Hide' : 'Show'} {done.length} resolved
        </button>
      )}
      {showDone && done.map((t) => <ThreadRow key={t.id} t={t} c={c} seen={seen} />)}
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          update((x) => addThread(x, title));
          setTitle('');
        }}
      >
        <input className="field" placeholder="New thread" aria-label="New thread title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn small" disabled={!title.trim()}>
          Add
        </button>
      </form>
    </section>
  );
}

function EntityEditor({ e }: { e: Entity }) {
  const update = useStory((s) => s.update);
  const setFocus = useStory((s) => s.setFocus);
  const patch = (p: Partial<Entity>) => update((c) => patchEntity(c, e.id, p));
  const social = e.kind === 'person' || e.kind === 'faction';
  return (
    <div className="editor">
      <label className="lf">
        <span>Name</span>
        <NameField
          key={e.name}
          value={e.name}
          label="Name"
          commit={(next) => {
            patch({ name: next });
            return useStory.getState().campaign.entities.find((x) => x.id === e.id)?.name !== e.name;
          }}
        />
      </label>
      <div className="seg" role="group" aria-label="Kind">
        {ENTITY_KINDS.map((k) => (
          <button key={k.id} aria-pressed={e.kind === k.id} onClick={() => patch({ kind: k.id })}>
            {k.label}
          </button>
        ))}
      </div>
      <label className="lf">
        <span>Who or what, in a line</span>
        <input className="field" value={e.blurb} onChange={(ev) => patch({ blurb: ev.target.value })} />
      </label>
      {social && (
        <label className="lf">
          <span>
            <Term id="want">Wants</Term>
          </span>
          <input className="field" value={e.wants} placeholder="What they’re after" onChange={(ev) => patch({ wants: ev.target.value })} />
        </label>
      )}
      <label className="lf">
        <span>
          <Term id="secret">Secret</Term> · what the party doesn’t know
        </span>
        <textarea className="field" rows={2} value={e.secret} onChange={(ev) => patch({ secret: ev.target.value })} />
      </label>
      {social && (
        <label className="lf">
          <span>
            <Term id="stance">Toward the party</Term>
          </span>
          <select className="field" value={e.stance} onChange={(ev) => patch({ stance: ev.target.value as Entity['stance'] })}>
            {STANCES.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="check">
        <input type="checkbox" checked={e.gone} onChange={(ev) => patch({ gone: ev.target.checked })} />
        <span>Out of the story (dead, destroyed or gone)</span>
      </label>
      <div className="row">
        <button
          className="btn small ghost danger"
          onClick={() => {
            setFocus(null);
            update((c) => removeEntity(c, e.id), `Deleted “${e.name}”`);
          }}
        >
          Delete
        </button>
      </div>
    </div>
  );
}

function EntityRow({ e, c, seen }: { e: Entity; c: Campaign; seen: Map<string, number> }) {
  const on = useStory((s) => s.focus?.type === 'entity' && s.focus.id === e.id);
  const setFocus = useStory((s) => s.setFocus);
  const n = countFor(c, e.id);
  const social = e.kind === 'person' || e.kind === 'faction';
  return (
    <div className={`rail-item${on ? ' on' : ''}${e.gone ? ' closed' : ''}`}>
      <button className="rail-name" aria-expanded={on} onClick={() => setFocus(on ? null : { type: 'entity', id: e.id })}>
        {e.name}
      </button>
      {e.blurb && !on && <div className="rail-blurb">{e.blurb}</div>}
      <div className="rail-meta">
        {social && e.stance !== 'neutral' && <span className="chip">{e.stance}</span>}
        {e.gone && <span className="chip">gone</span>}
        <span className="hint">{n === 0 ? 'not mentioned yet' : `last in session ${seen.get(e.id) ?? e.since}`}</span>
      </div>
      {on && <EntityEditor e={e} />}
    </div>
  );
}

export function CastPanel() {
  const c = useStory((s) => s.campaign);
  const update = useStory((s) => s.update);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<EntityKind>('person');
  const seen = useMemo(() => lastSeen(c), [c]);
  return (
    <section className="panel">
      <h2>
        <Term id="npc">People &amp; places</Term>
        {c.entities.length > 0 && <span className="count">{c.entities.length}</span>}
      </h2>
      {!c.entities.length && (
        <p className="hint" style={{ marginBottom: 10 }}>
          Everyone and everything worth remembering. Type <b>@name</b> in a point and they’re added here. Fill in what they want
          afterwards.
        </p>
      )}
      {ENTITY_KINDS.map((k) => {
        const of = c.entities.filter((e) => e.kind === k.id);
        if (!of.length) return null;
        return (
          <div key={k.id} className="rail-group">
            <div className="rail-kind">{k.plural}</div>
            {of.map((e) => (
              <EntityRow key={e.id} e={e} c={c} seen={seen} />
            ))}
          </div>
        );
      })}
      <form
        className="add-row"
        onSubmit={(ev) => {
          ev.preventDefault();
          update((x) => addEntity(x, name, kind));
          setName('');
        }}
      >
        <input className="field" placeholder="New name" aria-label="New name" value={name} onChange={(ev) => setName(ev.target.value)} />
        <select className="field kind" aria-label="Kind" value={kind} onChange={(ev) => setKind(ev.target.value as EntityKind)}>
          {ENTITY_KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <button className="btn small" disabled={!name.trim()}>
          Add
        </button>
      </form>
    </section>
  );
}
