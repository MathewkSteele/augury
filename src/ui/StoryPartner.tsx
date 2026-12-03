import { useEffect, useMemo, useState } from 'react';
import { hosted } from '../hosted';
import { answerLines, quickAsks } from '../story/ai/brief';
import { estimateCost, modelInfo, MODELS, PRICES_AS_OF, type BridgeStatus, type ModelId } from '../story/ai/client';
import { routeReady, useAiSettings, useBridge, usePartner, type Exchange, type Provider } from '../story/ai/partner';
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

/** One line saying whether Claude Code can be used right now, and if not, what to do. */
function bridgeLine(status: BridgeStatus | null, checking: boolean): { ok: boolean; text: string } {
  if (!status) return { ok: false, text: checking ? 'Looking for Claude Code…' : 'Not checked yet.' };
  if (!status.available) {
    return { ok: false, text: status.reason ?? 'Claude Code isn’t available. Open Augury from its shortcut, and make sure Claude Code is installed.' };
  }
  if (status.loggedIn === false) return { ok: false, text: 'Claude Code is installed but isn’t signed in. Open a terminal and run claude auth login.' };
  const plan = status.plan ? status.plan[0].toUpperCase() + status.plan.slice(1) : '';
  return { ok: true, text: `Ready${plan ? `. Claude Code is signed in on the ${plan} plan` : ''}.` };
}

function Settings() {
  const provider = useAiSettings((s) => s.provider);
  const apiKey = useAiSettings((s) => s.apiKey);
  const model = useAiSettings((s) => s.model);
  const setProvider = useAiSettings((s) => s.setProvider);
  const setKey = useAiSettings((s) => s.setKey);
  const setModel = useAiSettings((s) => s.setModel);
  const forget = useAiSettings((s) => s.forget);
  const status = useBridge((s) => s.status);
  const checking = useBridge((s) => s.checking);
  const [draft, setDraft] = useState('');
  useEffect(() => {
    void useBridge.getState().check(true);
  }, []);
  const close = () => usePartner.getState().openSettings(false);
  const save = () => {
    if (provider === 'api' && draft.trim()) setKey(draft);
    close();
  };
  const line = bridgeLine(status, checking);
  const pick = (p: Provider) => (
    <button
      className={`route${provider === p ? ' on' : ''}`}
      role="radio"
      aria-checked={provider === p}
      onClick={() => setProvider(p)}
    >
      <b>{p === 'claude-code' ? 'Claude Code on this computer' : 'An Anthropic API key'}</b>
      <span>
        {p === 'claude-code'
          ? 'Uses the Claude account Claude Code is already signed in with. No key, and nothing billed per question.'
          : 'Billed to the key, a few cents a question. Works anywhere the app runs.'}
      </span>
    </button>
  );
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
              Claude reads your campaign notes before it answers, so you can ask it what might happen next, how to play someone, or
              for a recap.{hosted() ? '' : ' Pick how it should get its answers.'}
            </p>
          </div>
          {hosted() ? (
            <p className="hint">
              This copy of Augury runs on a website, so it can’t use a Claude login the way the app on your own computer can. It needs
              an Anthropic API key, and each question is billed to that key.
            </p>
          ) : (
            <div className="routes" role="radiogroup" aria-label="Where answers come from">
              {pick('claude-code')}
              {pick('api')}
            </div>
          )}

          {provider === 'claude-code' ? (
            <>
              <p className={`route-status${line.ok ? ' ok' : ''}`} role="status">
                {line.text}
              </p>
              <ul className="notes">
                <li>
                  Augury asks Claude Code to answer, through the little helper that runs with the app on this computer. So it works here,
                  while Augury is open, and nowhere else.
                </li>
                <li>
                  Claude Code runs with every tool switched off and from an empty folder, so it can only send text back. It can’t read or
                  change your files.
                </li>
                <li>
                  It uses the allowance on that Claude account. If you hit your plan’s limit, the partner stops until it resets, and you
                  can switch to an API key.
                </li>
              </ul>
            </>
          ) : (
            <>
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
                Get a key at{' '}
                <a href={KEYS_URL} target="_blank" rel="noreferrer">
                  platform.claude.com/settings/keys
                </a>
                . That’s Anthropic’s developer site. It’s billed separately from a Claude subscription, and you’ll need to add some
                credit there before the key works.
              </p>
            </>
          )}

          <label className="lf">
            <span>Model</span>
            <select className="field" value={model} onChange={(e) => setModel(e.target.value as ModelId)}>
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {provider === 'api' ? `${m.label} · $${m.in} in, $${m.out} out per million tokens` : m.label}
                </option>
              ))}
            </select>
          </label>
          <p className="hint">
            {modelInfo(model).note}
            {provider === 'api'
              ? ` Those are Anthropic’s list prices from ${PRICES_AS_OF}, so check they haven’t changed.`
              : ' Your plan has to include the model you pick, or you’ll get an error saying so.'}
          </p>
          <ul className="notes">
            <li>
              Every time you ask something, your campaign notes go to Anthropic, secrets and all, along with the conversation in the
              panel. Nothing’s sent at any other time.
            </li>
            {provider === 'api' && (
              <>
                <li>
                  Each question is billed to your key. You’ll see the tokens used and a rough cost after every answer, and Anthropic’s
                  site has the exact figure.
                </li>
                <li>
                  The key’s saved in this browser so you don’t have to paste it again. It isn’t encrypted and it’s left out of backup
                  files. Anyone who can use this browser could read it.
                </li>
                <li>
                  If Claude declines to answer something, Anthropic may pass the question to another of its models, and the panel will
                  tell you when that’s happened. That doesn’t apply to Haiku.
                </li>
              </>
            )}
          </ul>
        </div>
        <div className="foot">
          {provider === 'api' && apiKey && (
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
                  title="Saves this line as an idea. It isn’t part of the story until you say it happened."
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
      {x.usage && x.via === 'api' && (
        <p className="xchg-meta">
          {count(x.usage.input + x.usage.cacheRead + x.usage.cacheWrite)} tokens in
          {x.usage.cacheRead > 0 ? ` (${count(x.usage.cacheRead)} re-read from cache at a lower price)` : ''} · {count(x.usage.output)} out ·
          about {money(estimateCost(x.model, x.usage))} at {info.label} list prices
          {x.servedBy ? `. Answered by ${x.servedBy} after ${info.label} declined, so the real price differs` : ''}.
        </p>
      )}
      {x.usage && x.via === 'claude-code' && (
        <p className="xchg-meta">
          {count(x.usage.input + x.usage.cacheRead + x.usage.cacheWrite)} tokens in · {count(x.usage.output)} out · through Claude Code,
          so it comes out of your plan’s allowance and nothing’s billed to a key
          {x.servedBy ? `. Answered by ${x.servedBy} rather than ${info.label}` : ''}.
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
  const provider = useAiSettings((s) => s.provider);
  const apiKey = useAiSettings((s) => s.apiKey);
  const bridge = useBridge((s) => s.status);
  const checking = useBridge((s) => s.checking);
  const hasKey = routeReady(provider, apiKey, bridge);
  const model = useAiSettings((s) => s.model);
  useEffect(() => {
    if (provider === 'claude-code') void useBridge.getState().check();
  }, [provider]);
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
            Ask Claude about your campaign. It reads your notes first, so it can suggest what might happen next, help you play a
            character, or write a recap for you.
          </p>
          <p className="hint" style={{ margin: '8px 0 10px' }}>
            {provider === 'claude-code'
              ? checking && !bridge
                ? 'Looking for Claude Code on this computer…'
                : bridgeLine(bridge, checking).text
              : 'It needs your own Anthropic API key, and each question costs a few cents on that account. The panel shows what each answer cost. Nothing’s sent until you ask.'}
          </p>
          <button className="btn primary" onClick={() => openSettings(true)}>
            {provider === 'claude-code' ? 'Set it up' : 'Set it up with your key'}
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
          Each question sends your campaign notes to Anthropic, secrets included
          {provider === 'api' ? ', and is billed to your key' : ', through Claude Code on this computer'}. Answers come from{' '}
          {modelInfo(model).label}. They’re only suggestions, and nothing goes into your story unless you keep it.
        </p>
      )}

      {settingsOpen && <Settings />}
    </section>
  );
}
