import { useMemo, useState } from 'react';
import { answerLines, quickAsks } from '../story/ai/brief';
import { estimateCost, modelInfo, MODELS, PRICES_AS_OF, type ModelId } from '../story/ai/client';
import { useAiSettings, usePartner, type Exchange } from '../story/ai/partner';
import { recapSession } from '../story/recap';
import { useStory } from '../story/store';
import { preview, rawSegments } from '../story/text';
import { useLearn } from '../learn/store';
import { Term } from './Term';

const KEYS_URL = 'https://platform.claude.com/settings/keys';

const count = (n: number): string => n.toLocaleString('en-US');

function money(dollars: number): string {
  if (dollars < 0.005) return 'under 1¢';
  if (dollars < 1) return `${Math.round(dollars * 100)}¢`;
  return `$${dollars.toFixed(2)}`;
}

function Settings() {
  const apiKey = useAiSettings((s) => s.apiKey);
  const model = useAiSettings((s) => s.model);
  const setKey = useAiSettings((s) => s.setKey);
  const setModel = useAiSettings((s) => s.setModel);
  const forget = useAiSettings((s) => s.forget);
  const [draft, setDraft] = useState('');
  const close = () => usePartner.getState().openSettings(false);
  const save = () => {
    if (draft.trim()) setKey(draft);
    close();
  };
  return (
    <div className="scrim" onClick={close}>
      <div
        className="modal wide"
        role="dialog"
        aria-label="Story partner settings"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') close();
        }}
      >
        <div className="body stack">
          <div>
            <h3>Story partner</h3>
            <p className="hint">
              Claude reads your campaign notes and answers from them: what could happen next, how to play a character, a recap in
              prose. It runs on your own Anthropic API key.
            </p>
          </div>
          <label className="lf">
            <span>Anthropic API key</span>
            <input
              className="field"
              type="password"
              autoComplete="off"
              spellCheck={false}
              autoFocus
              placeholder={apiKey ? 'Paste a new key to replace the saved one' : 'Paste your key'}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save();
              }}
            />
          </label>
          <p className="hint">
            {apiKey ? <>A key ending in …{apiKey.slice(-4)} is saved in this browser. </> : null}
            You make a key at{' '}
            <a href={KEYS_URL} target="_blank" rel="noreferrer">
              platform.claude.com/settings/keys
            </a>
            . That is Anthropic's developer console. It has its own billing, separate from a Claude subscription, and needs credit on
            it before a key will work.
          </p>
          <label className="lf">
            <span>Model</span>
            <select className="field" value={model} onChange={(e) => setModel(e.target.value as ModelId)}>
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} · ${m.in} in, ${m.out} out per million tokens
                </option>
              ))}
            </select>
          </label>
          <p className="hint">
            {modelInfo(model).note} Prices are Anthropic's list prices as of {PRICES_AS_OF} and may have changed since.
          </p>
          <ul className="notes">
            <li>
              <b>What is sent.</b> Each time you ask, your campaign notes (threads, people, secrets, points, ideas) and the
              conversation in the panel go to Anthropic. Nothing is sent at any other time.
            </li>
            <li>
              <b>What it costs.</b> Every ask is billed to your key. The panel shows the tokens used and an estimate after each
              answer; Anthropic's console has the real figure.
            </li>
            <li>
              <b>Where the key is kept.</b> In this browser's storage on this computer, not encrypted, so you do not paste it every
              time. It is left out of backup files and exports. Anyone who can use this browser profile could read it.
            </li>
            <li>
              <b>If Claude declines.</b> On every model but Haiku, Anthropic may answer with its recommended fallback model
              instead. The panel says when that happened.
            </li>
          </ul>
        </div>
        <div className="foot">
          {apiKey && (
            <button
              className="btn ghost danger"
              style={{ marginRight: 'auto' }}
              onClick={() => {
                forget();
                setDraft('');
              }}
            >
              Forget the key
            </button>
          )}
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn primary" onClick={save}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function Marked({ raw }: { raw: string }) {
  const c = useStory((s) => s.campaign);
  const setFocus = useStory((s) => s.setFocus);
  return (
    <>
      {rawSegments(raw, c).map((s, i) =>
        s.type === 'text' ? (
          <span key={i}>{s.value}</span>
        ) : s.known ? (
          <button key={i} className={`mention ${s.type}`} title="Show only the points about this" onClick={() => setFocus({ type: s.type, id: s.id })}>
            {s.type === 'thread' ? `#${s.value}` : s.value}
          </button>
        ) : (
          <span key={i} className="mention new" title="Not in your campaign yet. Keeping the line adds it.">
            {s.value}
          </span>
        ),
      )}
    </>
  );
}

function ExchangeCard({ x }: { x: Exchange }) {
  const c = useStory((s) => s.campaign);
  const addPoint = useStory((s) => s.addPoint);
  const [kept, setKept] = useState<number[]>([]);
  const [copied, setCopied] = useState('');
  const lines = useMemo(() => answerLines(x.answer), [x.answer]);
  const live = x.state === 'thinking' || x.state === 'writing';
  const info = modelInfo(x.model);

  const copy = async () => {
    const text = lines.map((l) => (l.kind === 'item' ? '- ' : '') + preview(l.raw, c)).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied('Copied.');
    } catch {
      setCopied('Could not reach the clipboard.');
    }
    window.setTimeout(() => setCopied(''), 3000);
  };

  return (
    <article className="xchg" aria-busy={live}>
      <div className="xchg-q">{x.label}</div>
      <div className="xchg-a">
        {lines.map((l, i) =>
          l.kind === 'para' ? (
            <p key={i}>
              <Marked raw={l.raw} />
            </p>
          ) : (
            <div key={i} className="item">
              <div>
                <Marked raw={l.raw} />
              </div>
              {x.state === 'done' && (
                <button
                  className="btn small"
                  disabled={kept.includes(i)}
                  title="Save this line as an idea. It is not part of the story until you say it happened."
                  onClick={() => {
                    addPoint(l.raw, 'idea');
                    setKept([...kept, i]);
                  }}
                >
                  {kept.includes(i) ? 'Kept' : 'Keep'}
                </button>
              )}
            </div>
          ),
        )}
        {x.state === 'thinking' && <p className="hint">Thinking…</p>}
        {x.state === 'stopped' && <p className="hint">Stopped{x.answer ? ' here' : ' before it answered'}.</p>}
        {x.state === 'error' && (
          <p className="xchg-error" role="alert">
            {x.error}
          </p>
        )}
        {x.note && <p className="hint">{x.note}</p>}
      </div>
      {x.state === 'done' && (
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn small ghost" onClick={copy}>
            Copy
          </button>
          <span className="hint" aria-live="polite">
            {copied}
          </span>
        </div>
      )}
      {x.usage && (
        <p className="xchg-meta">
          {count(x.usage.input + x.usage.cacheRead + x.usage.cacheWrite)} tokens in
          {x.usage.cacheRead > 0 ? ` (${count(x.usage.cacheRead)} re-read from cache at a lower price)` : ''} · {count(x.usage.output)} out ·
          about {money(estimateCost(x.model, x.usage))} at {info.label} list prices
          {x.servedBy ? `. Answered by ${x.servedBy} after ${info.label} declined, so the real price differs` : ''}.
        </p>
      )}
      {x.total > x.sent && (
        <p className="xchg-meta">
          Sent the latest {count(x.sent)} of {count(x.total)} points in full, plus whatever is still open from before them.
        </p>
      )}
    </article>
  );
}

export function PartnerPanel() {
  const c = useStory((s) => s.campaign);
  const focus = useStory((s) => s.focus);
  const hasKey = useAiSettings((s) => !!s.apiKey);
  const model = useAiSettings((s) => s.model);
  const exchanges = usePartner((s) => s.exchanges);
  const busy = usePartner((s) => s.busy);
  const settingsOpen = usePartner((s) => s.settingsOpen);
  const ask = usePartner((s) => s.ask);
  const stop = usePartner((s) => s.stop);
  const clear = usePartner((s) => s.clear);
  const openSettings = usePartner((s) => s.openSettings);
  const [q, setQ] = useState('');
  const beginner = useLearn((s) => s.explain);
  const asks = useMemo(() => quickAsks(c, recapSession(c), focus, beginner), [c, focus, beginner]);

  const send = () => {
    if (!q.trim() || busy) return;
    void ask(q);
    setQ('');
  };

  return (
    <section className="panel partner">
      <div className="section-title">
        <span role="heading" aria-level={2}>
          <Term id="story-partner">Story partner</Term>
        </span>
        <button className="btn small ghost" onClick={() => openSettings(true)}>
          {hasKey ? 'Settings' : 'Set up'}
        </button>
      </div>

      {!hasKey ? (
        <div>
          <p className="partner-pitch">
            Ask Claude what could happen next. It reads your notes and answers from them: developments that grow out of your open
            threads, how to play a character, a recap in prose.
          </p>
          <p className="hint" style={{ margin: '8px 0 10px' }}>
            It runs on your own Anthropic API key, and each ask is billed to it: cents, not dollars, and the panel shows what each answer
            cost. Nothing is sent until you ask.
          </p>
          <button className="btn primary" onClick={() => openSettings(true)}>
            Set it up with your key
          </button>
        </div>
      ) : (
        <>
          <div className="asks">
            {asks.map((a) => (
              <button key={a.id} className="chip" disabled={busy} onClick={() => void ask(a.prompt, a.label)}>
                {a.label}
              </button>
            ))}
          </div>
          <div className="ask-box">
            <textarea
              className="field"
              rows={2}
              placeholder={beginner ? 'Ask about your campaign, a rule, or how to handle something at the table' : 'Ask about your campaign, or follow up on the last answer'}
              aria-label="Ask the story partner"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            {busy ? (
              <button className="btn" onClick={stop}>
                Stop
              </button>
            ) : (
              <button className="btn primary" disabled={!q.trim()} onClick={send}>
                Ask
              </button>
            )}
          </div>
        </>
      )}

      {[...exchanges].reverse().map((x) => (
        <ExchangeCard key={x.id} x={x} />
      ))}

      {exchanges.length > 0 && (
        <button className="btn small ghost" style={{ marginTop: 10 }} onClick={clear}>
          Clear the conversation
        </button>
      )}

      {hasKey && (
        <p className="hint" style={{ marginTop: 12 }}>
          Each ask sends your campaign notes, secrets included, to Anthropic and is billed to your key. Answers come from{' '}
          {modelInfo(model).label}; they are suggestions, and nothing enters the story unless you keep it.
        </p>
      )}

      {settingsOpen && <Settings />}
    </section>
  );
}
