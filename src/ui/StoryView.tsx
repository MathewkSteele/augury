import { useMemo, useRef, useState } from 'react';
import {
  canStartSession,
  editPoint,
  emptyCampaign,
  happened,
  isEmpty,
  isOpen,
  lastSeen,
  patchPoint,
  readCampaign,
  readPrefix,
  removePoint,
  startSession,
} from '../story/campaign';
import { exampleCampaign } from '../story/example';
import { toMarkdown } from '../story/recap';
import { useStory } from '../story/store';
import { openSaved, revealFolder, useDisk } from '../story/disk';
import { complete, completionAt, link, plain, segments, toRaw } from '../story/text';
import { KIND_LABEL, OPEN_KINDS, POINT_KINDS, type Campaign, type Point, type PointKind } from '../story/types';
import { NextPanel, RecapPanel } from './StoryNext';
import { KindIcon, Quill } from './icons';
import { PartnerPanel } from './StoryPartner';
import { PlanCard, PlannerModal, SceneExtras } from './StoryPlanner';
import { usePlanner } from '../story/ai/planner';
import { scenesBySession } from '../story/plan';
import { Term } from './Term';
import { CastPanel, ThreadsPanel } from './StoryRail';

/** The box you type into while the game is running. Enter adds the point. */
export function Capture() {
  const c = useStory((s) => s.campaign);
  const addPoint = useStory((s) => s.addPoint);
  const [raw, setRaw] = useState('');
  const [caret, setCaret] = useState(0);
  const [kind, setKind] = useState<PointKind>('beat');
  const [pick, setPick] = useState(0);
  const [closed, setClosed] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const seen = useMemo(() => lastSeen(c), [c]);
  const comp = closed ? null : completionAt(raw, caret, c, seen);
  const read = readPrefix(raw, kind);
  const fresh = useMemo(() => link(read.raw, c), [read.raw, c]);
  const added = [
    ...fresh.newEntities.map((e) => e.name),
    ...fresh.newThreads.map((t) => `the thread “${t.title}”`),
  ];

  const choose = (name: string) => {
    if (!comp) return;
    const done = complete(raw, caret, comp, name);
    setRaw(done.raw);
    setCaret(done.caret);
    setPick(0);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(done.caret, done.caret);
    });
  };

  const submit = () => {
    if (!raw.trim()) return;
    addPoint(raw, kind);
    setRaw('');
    setCaret(0);
    setKind('beat');
  };

  return (
    <div className="capture">
      <div className="capture-box">
        <span className="quill" aria-hidden>
          <Quill />
        </span>
        <input
          ref={input}
          className="capture-input"
          placeholder="What just happened?"
          aria-label="Add a point to the story"
          aria-autocomplete="list"
          autoComplete="off"
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setCaret(e.target.selectionStart ?? e.target.value.length);
            setClosed(false);
            setPick(0);
          }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? raw.length)}
          onKeyDown={(e) => {
            if (comp) {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const n = comp.options.length;
                setPick((p) => (p + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
                return;
              }
              if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                choose(comp.options[Math.min(pick, comp.options.length - 1)]);
                return;
              }
              if (e.key === 'Escape') {
                setClosed(true);
                return;
              }
            }
            if (e.key === 'Enter') submit();
          }}
        />
        <button className="btn small primary capture-add" disabled={!raw.trim()} onClick={submit}>
          Add <kbd>Enter</kbd>
        </button>
        {comp && (
          <div className="complete" role="listbox" aria-label={comp.sigil === '@' ? 'People and places' : 'Threads'}>
            {comp.options.map((name, i) => (
              <button
                key={name}
                role="option"
                aria-selected={i === pick}
                className={`complete-item${i === pick ? ' active' : ''}`}
                onMouseEnter={() => setPick(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(name);
                }}
              >
                <span className="sigil">{comp.sigil}</span>
                {name}
              </button>
            ))}
            <div className="complete-foot">Enter or Tab to pick · Esc to keep typing a new name</div>
          </div>
        )}
      </div>
      <div className="kinds" role="group" aria-label="Kind of point">
        {POINT_KINDS.map((k) => (
          <button key={k.id} className={`chip${read.kind === k.id ? ' on' : ''}`} aria-pressed={read.kind === k.id} title={k.hint} onClick={() => setKind(k.id)}>
            <KindIcon kind={k.id} />
            {k.label}
          </button>
        ))}
      </div>
      <p className="hint capture-hint" aria-live="polite">
        {added.length ? (
          <>
            New: <b>{added.join(', ')}</b>. Added when you press Enter.
          </>
        ) : (
          <>
            <b>@name</b> tags a person or place · <b>#thread</b> ties it to a plot line · start with <b>?</b> for a loose end or <b>!</b> for a choice
          </>
        )}
      </p>
    </div>
  );
}

function PointText({ p, c }: { p: Point; c: Campaign }) {
  const setFocus = useStory((s) => s.setFocus);
  return (
    <>
      {segments(p.text, c).map((s, i) =>
        s.type === 'text' || !s.known ? (
          <span key={i}>{s.value}</span>
        ) : (
          <button key={i} className={`mention ${s.type}`} title="Show only the points about this" onClick={() => setFocus({ type: s.type, id: s.id })}>
            {s.type === 'thread' ? `#${s.value}` : s.value}
          </button>
        ),
      )}
    </>
  );
}

function PointRow({ p, c }: { p: Point; c: Campaign }) {
  const update = useStory((s) => s.update);
  const [draft, setDraft] = useState<string | null>(null);
  const obligation = OPEN_KINDS.includes(p.kind);

  if (draft !== null) {
    const save = () => {
      update((x) => editPoint(x, p.id, draft));
      setDraft(null);
    };
    return (
      <li className="pt editing">
        <select className="field" aria-label="Kind" value={p.kind} onChange={(e) => update((x) => patchPoint(x, p.id, { kind: e.target.value as PointKind }))}>
          {POINT_KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <input
          className="field"
          aria-label="Edit this point"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            else if (e.key === 'Escape') setDraft(null);
          }}
        />
        <div className="pt-ops">
          <button className="btn small" onClick={save}>
            Save
          </button>
          <button className="btn small ghost" onClick={() => setDraft(null)}>
            Cancel
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className={`pt k-${p.kind}${p.settled ? ' settled' : ''}`}>
      <div className="pt-kind">
        <KindIcon kind={p.kind} />
        <div>
          {p.kind !== 'beat' && <span>{KIND_LABEL[p.kind]}</span>}
          {obligation && <span className={p.settled ? 'pt-done' : 'pt-open'}>{p.settled ? 'settled' : 'open'}</span>}
        </div>
      </div>
      <div className="pt-text">
        <PointText p={p} c={c} />
        <SceneExtras p={p} />
      </div>
      <div className="pt-ops">
        {obligation && (
          <button className="btn small ghost" onClick={() => update((x) => patchPoint(x, p.id, { settled: !p.settled }))}>
            {p.settled ? 'Reopen' : p.kind === 'choice' ? 'Paid off' : 'Settled'}
          </button>
        )}
        {p.kind === 'idea' && (
          <button
            className="btn small ghost"
            title="Move it into the story, as the latest thing in the current session"
            onClick={() => update((x) => happened(x, p.id), 'Moved an idea into the story')}
          >
            It happened
          </button>
        )}
        <button className="btn small ghost" onClick={() => setDraft(toRaw(p.text, c))}>
          Edit
        </button>
        <button className="x" aria-label="Delete this point" title="Delete" onClick={() => update((x) => removePoint(x, p.id), 'Deleted a point')}>
          ×
        </button>
      </div>
    </li>
  );
}

function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'campaign'
  );
}

/** Backup, restore, export and the example campaign. */
function CampaignMenu({ say }: { say: (text: string) => void }) {
  const c = useStory((s) => s.campaign);
  const folder = useDisk((s) => s.folder);
  const update = useStory((s) => s.update);
  const [open, setOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  const save = () => {
    const body = JSON.stringify({ app: 'augury', version: 1, saved: new Date().toISOString(), campaign: c }, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug(c.name)}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    say('Backup file saved to your downloads.');
  };

  const load = async (f: File) => {
    try {
      const next = readCampaign(JSON.parse(await f.text()));
      if (!next) return say('That file isn’t an Augury campaign backup.');
      const ok =
        isEmpty(c) ||
        window.confirm(`Replace “${c.name}” with “${next.name}” (${next.points.length} points)? You can undo this straight afterwards.`);
      if (!ok) return;
      update(() => next, 'Opened a backup');
      say(`Opened “${next.name}”.`);
    } catch {
      say('That file could not be read as a backup.');
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toMarkdown(c));
      say('Copied the whole campaign as Markdown. It includes your secrets.');
    } catch {
      say('Could not reach the clipboard.');
    }
  };

  const replace = (next: () => Campaign, question: string, label: string) => {
    if (!isEmpty(c) && !window.confirm(question)) return;
    update(next, label);
  };

  return (
    <div className="pop">
      <button className="btn small" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        Campaign ▾
      </button>
      {open && (
        <>
          <div className="pop-back" onClick={() => setOpen(false)} />
          <div className="pop-menu list" role="menu">
            <button role="menuitem" className="menu-item" onClick={run(save)}>
              Save a backup file
            </button>
            <button role="menuitem" className="menu-item" onClick={run(() => file.current?.click())}>
              Open a backup file…
            </button>
            <button role="menuitem" className="menu-item" onClick={run(copy)}>
              Copy everything as Markdown
            </button>
            {typeof folder === 'string' && (
              <button
                role="menuitem"
                className="menu-item"
                onClick={run(async () => {
                  if (!(await revealFolder())) say('Couldn’t open the folder.');
                })}
              >
                Show the saved files
              </button>
            )}
            <div className="sep" />
            <button
              role="menuitem"
              className="menu-item"
              onClick={run(() =>
                replace(() => exampleCampaign(), `Replace “${c.name}” with the example campaign? You can undo this straight afterwards.`, 'Loaded the example'),
              )}
            >
              Load the example campaign
            </button>
            <button
              role="menuitem"
              className="menu-item"
              onClick={run(() => replace(() => emptyCampaign(), `Clear “${c.name}” and start empty? You can undo this straight afterwards.`, 'Cleared the campaign'))}
            >
              Start an empty campaign
            </button>
          </div>
        </>
      )}
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void load(f);
        }}
      />
    </div>
  );
}

function clock(ms: number): string {
  const d = new Date(ms);
  const today = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return today ? time : `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${time}`;
}

/** Where the campaign is saved, said plainly, and whether the last save to disk worked. */
function DiskNote() {
  const c = useStory((s) => s.campaign);
  const { folder, file, saved, error } = useDisk();
  const tail = ' Nothing leaves this computer unless you ask the story partner a question.';
  if (typeof folder !== 'string') {
    return (
      <p className="hint saved">
        This is saved in your browser and nowhere else, so clearing the browser’s data would wipe it. Save a backup from the Campaign
        menu now and then.{tail}
      </p>
    );
  }
  const sep = folder.includes('\\') ? '\\' : '/';
  if (error) {
    return (
      <p className="hint saved warn" role="status">
        Couldn’t save the file in {folder}: {error} It’s still saved in the app, and Augury will keep trying.
      </p>
    );
  }
  if (isEmpty(c)) {
    return <p className="hint saved">Once there’s something written, it’s saved as you go, in the app and as a file in {folder}.{tail}</p>;
  }
  return (
    <p className="hint saved">
      Saved as you go, in the app and as a file: {file ? `${folder}${sep}${file}` : folder}
      {saved ? `, last at ${clock(saved)}` : ''}. A copy from each earlier hour you worked is kept in the Older copies folder next to
      it.{tail}
    </p>
  );
}

/** When the app has no campaign (its browser data was cleared, say), offer the ones saved on this computer. */
function SavedOffer() {
  const campaigns = useDisk((s) => s.campaigns);
  const update = useStory((s) => s.update);
  const [problem, setProblem] = useState('');
  if (!campaigns.length) return null;
  const open = async (file: string) => {
    const next = await openSaved(file);
    if (!next) return setProblem('That file couldn’t be read as a campaign.');
    update(() => next, 'Opened a saved campaign');
  };
  return (
    <div className="saved-offer">
      <p>
        {campaigns.length === 1
          ? 'Your campaign is saved on this computer. Open it to carry on where you left off.'
          : 'These campaigns are saved on this computer. Open one to carry on where you left off.'}
      </p>
      <div className="row" style={{ marginTop: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        {campaigns.slice(0, 4).map((s) => (
          <button key={s.file} className="btn primary" onClick={() => void open(s.file)}>
            {s.name}
            <span className="when">changed {clock(s.saved)}</span>
          </button>
        ))}
      </div>
      {problem && <p className="hint">{problem}</p>}
    </div>
  );
}

function when(started: number): string {
  return started ? new Date(started).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

export function StoryView() {
  const c = useStory((s) => s.campaign);
  const openPlanner = usePlanner((s) => s.show);
  const focus = useStory((s) => s.focus);
  const setFocus = useStory((s) => s.setFocus);
  const update = useStory((s) => s.update);
  const undoLabel = useStory((s) => (s.before ? s.undoLabel : ''));
  const undo = useStory((s) => s.undo);
  const dismissUndo = useStory((s) => s.dismissUndo);
  const [query, setQuery] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [status, setStatus] = useState('');
  const timer = useRef(0);

  const say = (text: string) => {
    setStatus(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus(''), 6000);
  };

  const focused =
    focus?.type === 'thread'
      ? c.threads.find((t) => t.id === focus.id)?.title
      : focus
        ? c.entities.find((e) => e.id === focus.id)?.name
        : undefined;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return c.points.filter(
      (p) =>
        (!focus || (focus.type === 'thread' ? p.threads : p.cast).includes(focus.id)) &&
        (!openOnly || isOpen(p)) &&
        (!q || plain(p.text, c).toLowerCase().includes(q)),
    );
  }, [c, focus, openOnly, query]);

  const filtered = !!focus || openOnly || !!query.trim();
  const openCount = c.points.filter(isOpen).length;
  const sessions = [...c.sessions].reverse();
  const ideas = shown.filter((p) => p.kind === 'idea' && !p.plan).reverse();
  const shownIds = new Set(shown.map((p) => p.id));
  const planned = scenesBySession(c)
    .map((g) => ({ ...g, points: g.points.filter((p) => shownIds.has(p.id)) }))
    .filter((g) => g.points.length);

  return (
    <main className="story">
      <div className="story-rail">
        <ThreadsPanel />
        <CastPanel />
      </div>

      <section className="panel chronicle">
        <div className="chron-head">
          <input
            className="campaign-name"
            aria-label="Campaign name"
            value={c.name}
            placeholder="Name this campaign"
            onChange={(e) => update((x) => ({ ...x, name: e.target.value.slice(0, 120) }))}
          />
          <button
            className="btn small"
            disabled={!canStartSession(c)}
            title={canStartSession(c) ? undefined : `Nothing is written in session ${c.session} yet`}
            onClick={() => update((x) => startSession(x))}
          >
            Start session {c.session + 1}
          </button>
          <button className="btn small" onClick={() => openPlanner(true)}>
            {c.plan ? 'Plan again' : 'Plan a campaign'}
          </button>
          <CampaignMenu say={say} />
        </div>

        {undoLabel && (
          <div className="undo" role="status">
            <span>{undoLabel}.</span>
            <button className="btn small" onClick={undo}>
              Undo
            </button>
            <button className="x" aria-label="Dismiss" onClick={dismissUndo}>
              ×
            </button>
          </div>
        )}
        {status && (
          <p className="hint status" role="status">
            {status}
          </p>
        )}

        <Capture />

        {isEmpty(c) ? (
          <div className="empty">
            <SavedOffer />
            <h3>Nothing written yet</h3>
            <p>
              Type what happens as it happens, a line at a time. Augury keeps track of who’s who and what’s still unresolved, and
              reminds you before the next session.
            </p>
            <div className="row" style={{ marginTop: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="btn primary" onClick={() => openPlanner(true)}>
                Plan a campaign for me
              </button>
              <button className="btn" onClick={() => update(() => exampleCampaign(), 'Loaded the example')}>
                Look at an example campaign
              </button>
            </div>
            <p className="hint" style={{ marginTop: 10 }}>
              Want your own people or places in it? Add them on the left first, then plan, and they’ll be written in.
            </p>
          </div>
        ) : (
          <>
            <div className="filters">
              <input className="field" placeholder="Search the story" aria-label="Search the story" value={query} onChange={(e) => setQuery(e.target.value)} />
              <button className={`chip${openOnly ? ' on' : ''}`} aria-pressed={openOnly} onClick={() => setOpenOnly(!openOnly)}>
                Open only · {openCount}
              </button>
              {focus && focused && (
                <button className="chip on" onClick={() => setFocus(null)} title="Show everything again">
                  Only: {focused} ×
                </button>
              )}
            </div>

            {filtered && shown.length === 0 && <p className="hint" style={{ marginTop: 14 }}>No points match.</p>}

            {!filtered && <PlanCard />}

            {planned.map((g, i) => {
              const info = c.plan?.sessions.find((s) => s.n === g.session);
              return (
                <details className="sess planned" key={`plan-${g.session}`} open={i === 0 || filtered}>
                  <summary className="sess-head">
                    <h3>
                      Session {g.session}
                      {info?.title ? `: ${info.title}` : ''}
                    </h3>
                    <span className="hint">
                      planned · {g.points.length} {g.points.length === 1 ? 'scene' : 'scenes'}
                      {info ? ` · level ${info.level}` : ''}
                    </span>
                  </summary>
                  {info?.summary && <p className="plan-summary">{info.summary}</p>}
                  <ul className="pts">
                    {g.points.map((p) => (
                      <PointRow key={p.id} p={p} c={c} />
                    ))}
                  </ul>
                </details>
              );
            })}

            {ideas.length > 0 && (
              <div className="sess ideas">
                <div className="sess-head">
                  <h3>
                    <Term id="idea">Ideas</Term>
                  </h3>
                  <span className="hint">
                    not part of the story yet · {ideas.length} {ideas.length === 1 ? 'idea' : 'ideas'}
                  </span>
                </div>
                <ul className="pts">
                  {ideas.map((p) => (
                    <PointRow key={p.id} p={p} c={c} />
                  ))}
                </ul>
              </div>
            )}

            {sessions.map((s) => {
              const of = shown.filter((p) => p.session === s.n && p.kind !== 'idea').reverse();
              const current = s.n === c.session;
              if (!of.length && (filtered || !current)) return null;
              return (
                <div className="sess" key={s.n}>
                  <div className="sess-head">
                    <h3>Session {s.n}</h3>
                    <span className="hint">
                      {[when(s.started), current ? 'in play' : '', of.length ? `${of.length} ${of.length === 1 ? 'point' : 'points'}` : ''].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  {of.length === 0 ? (
                    <p className="hint" style={{ padding: '10px 0' }}>
                      Nothing yet this session.
                    </p>
                  ) : (
                    <ul className="pts">
                      {of.map((p) => (
                        <PointRow key={p.id} p={p} c={c} />
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </>
        )}

        <DiskNote />
      </section>

      <div className="story-next">
        <PartnerPanel />
        <NextPanel />
        <RecapPanel />
      </div>
      <PlannerModal />
    </main>
  );
}
