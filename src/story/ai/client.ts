/**
 * The one place that talks to Anthropic. It runs in the browser with the DM's own API key,
 * so there is no server of ours in between: the request goes from this page straight to
 * api.anthropic.com.
 */
import { hosted } from '../../hosted';

export type ModelId = 'claude-opus-5-5' | 'claude-sonnet-5-5' | 'claude-haiku-5-5' | 'claude-fable-5-2';

export interface ModelInfo {
  id: ModelId;
  label: string;
  note: string;
  /** US dollars per million tokens, from Anthropic's list prices as of PRICES_AS_OF */
  in: number;
  out: number;
  cacheRead: number;
  /** whether Anthropic can re-run a declined request on another model for this one */
  fallback: boolean;
}

export const PRICES_AS_OF = 'November 2026';

export const MODELS: ModelInfo[] = [
  { id: 'claude-fable-5-2', label: 'Claude Fable 5.2', note: 'The default, and the most capable.', in: 8, out: 40, cacheRead: 0.2, fallback: true },
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', note: 'Half the price of Fable.', in: 4, out: 20, cacheRead: 0.2, fallback: true },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', note: 'Quicker, at a quarter of the price of Fable.', in: 2, out: 10, cacheRead: 0.1, fallback: true },
  // Haiku's cache-read price is not in the list this was taken from; a tenth of the input price is assumed.
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', note: 'Quickest, and far the cheapest.', in: 0.1, out: 0.5, cacheRead: 0.01, fallback: false },
];

/** Fable, by the owner's choice (2026-11-28): the best answers over the lowest price. */
export const DEFAULT_MODEL: ModelId = 'claude-fable-5-2';

/**
 * How hard the model thinks before answering. "medium" is the level Anthropic's guidance
 * gives for interactive work on these models; "high" is slower and costs more per ask.
 */
export const EFFORT = 'medium' as const;

/** Effort levels an ask can choose instead. "low" is for quick answers at the table. */
export type Effort = 'low' | 'medium' | 'high';

export const modelInfo = (id: string): ModelInfo => MODELS.find((m) => m.id === id) ?? MODELS[0];

/**
 * A ceiling on one answer, thinking included. Answers here are a few hundred words, so this
 * is far above what a normal ask uses; it is a cap on what one runaway ask could cost.
 */
export const MAX_TOKENS = 16000;

export interface Usage {
  /** input tokens billed at the full price */
  input: number;
  output: number;
  /** input tokens read back from the cache, billed at the cache-read price */
  cacheRead: number;
  /** input tokens written to the cache, billed at about 1.25 times the input price */
  cacheWrite: number;
}

/** What an ask cost at list prices. An estimate: the bill is whatever Anthropic's console says. */
export function estimateCost(model: ModelId, u: Usage): number {
  const m = modelInfo(model);
  return (u.input * m.in + u.cacheWrite * m.in * 1.25 + u.cacheRead * m.cacheRead + u.output * m.out) / 1_000_000;
}

export interface Reply {
  text: string;
  usage: Usage;
  /** why the model stopped: "end_turn", "max_tokens", "refusal", … */
  stop: string | null;
  /** the model that actually answered, which differs from the one asked when a fallback ran */
  servedBy: string;
  /** set when the model declined: the category Anthropic gave, or "unspecified" */
  refused?: string;
}

export type FailKind =
  | 'stopped'
  | 'key'
  | 'permission'
  | 'model'
  | 'limit'
  | 'request'
  | 'server'
  | 'network'
  | 'login'
  | 'bridge'
  | 'other';

/** A failure in words the DM can act on. `kind` says which settings, if any, to look at. */
export class PartnerError extends Error {
  kind: FailKind;
  constructor(kind: FailKind, message: string) {
    super(message);
    this.name = 'PartnerError';
    this.kind = kind;
  }
}

export interface AskParams {
  apiKey: string;
  model: ModelId;
  /** system prompt blocks, steadiest first */
  system: string[];
  /** the conversation so far as plain text, ending with the question */
  messages: { role: 'user' | 'assistant'; text: string }[];
  /** called with the whole answer so far each time more of it arrives */
  onText: (soFar: string) => void;
  signal?: AbortSignal;
  /** a JSON Schema the answer has to fit; the reply's text is then that JSON */
  schema?: Record<string, unknown>;
  /** a ceiling on output tokens other than the usual one */
  maxTokens?: number;
  /** how hard to think, when not the usual `EFFORT` */
  effort?: Effort;
  /** tests only: stand in for the network */
  fetch?: typeof fetch;
  /** tests only: do not wait and retry */
  maxRetries?: number;
}

export async function askClaude(p: AskParams): Promise<Reply> {
  // Loaded on the first ask, so a DM who never uses the partner never downloads the SDK.
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const info = modelInfo(p.model);
  const client = new Anthropic({
    apiKey: p.apiKey,
    // The key is the DM's own, typed into their own browser on their own machine.
    dangerouslyAllowBrowser: true,
    ...(p.fetch ? { fetch: p.fetch } : {}),
    ...(p.maxRetries !== undefined ? { maxRetries: p.maxRetries } : {}),
  });

  try {
    const stream = client.beta.messages.stream(
      {
        model: p.model,
        max_tokens: p.maxTokens ?? MAX_TOKENS,
        thinking: { type: 'adaptive' },
        output_config: p.schema
          ? { effort: p.effort ?? EFFORT, format: { type: 'json_schema' as const, schema: p.schema } }
          : { effort: p.effort ?? EFFORT },
        // Cache everything up to the newest message, so a follow-up re-reads the notes cheaply.
        cache_control: { type: 'ephemeral' },
        system: p.system.map((text) => ({ type: 'text' as const, text })),
        // Earlier answers go back as plain text, with no thinking blocks. That is deliberate:
        // the notes in the system prompt change between asks, and thinking blocks are only
        // valid for the exact conversation that produced them.
        messages: p.messages.map((m) => ({ role: m.role, content: m.text })),
        // If the model's safety checks decline, let Anthropic re-run the ask on its recommended fallback.
        ...(info.fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      },
      { signal: p.signal },
    );

    // A fallback keeps what the first model had written and starts again after it, so only
    // the text after the last switch is the answer.
    let soFar = '';
    stream.on('streamEvent', (event) => {
      if (event.type === 'content_block_start' && event.content_block.type === 'fallback') {
        soFar = '';
        p.onText(soFar);
      } else if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        soFar += event.delta.text;
        p.onText(soFar);
      }
    });

    const final = await stream.finalMessage();
    const lastSwitch = final.content.map((b) => b.type).lastIndexOf('fallback');
    const text = final.content
      .slice(lastSwitch + 1)
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('')
      .trim();
    const reply: Reply = {
      text,
      usage: {
        input: final.usage.input_tokens,
        output: final.usage.output_tokens,
        cacheRead: final.usage.cache_read_input_tokens ?? 0,
        cacheWrite: final.usage.cache_creation_input_tokens ?? 0,
      },
      stop: final.stop_reason,
      servedBy: final.model,
    };
    if (final.stop_reason === 'refusal') reply.refused = final.stop_details?.category ?? 'unspecified';
    return reply;
  } catch (err) {
    if (err instanceof PartnerError) throw err;
    if (err instanceof Anthropic.APIUserAbortError) throw new PartnerError('stopped', 'Stopped.');
    if (err instanceof Anthropic.AuthenticationError) {
      throw new PartnerError('key', 'Anthropic did not accept that API key. Check it in the partner settings.');
    }
    if (err instanceof Anthropic.PermissionDeniedError) {
      throw new PartnerError('permission', `This API key is not allowed to do that. Anthropic said: ${err.message}`);
    }
    if (err instanceof Anthropic.NotFoundError) {
      throw new PartnerError('model', `This API key cannot use ${info.label}. Choose another model in the partner settings.`);
    }
    if (err instanceof Anthropic.RateLimitError) {
      throw new PartnerError('limit', 'Anthropic is limiting this key: too many requests just now, or the account has hit its spending cap. Wait a minute and try again.');
    }
    if (err instanceof Anthropic.BadRequestError) {
      throw new PartnerError('request', `Anthropic rejected the request. It said: ${err.message}`);
    }
    if (err instanceof Anthropic.InternalServerError) {
      throw new PartnerError('server', `Anthropic's service is having trouble (status ${err.status}). Try again shortly.`);
    }
    if (err instanceof Anthropic.APIConnectionError) {
      throw new PartnerError('network', 'Could not reach api.anthropic.com. Check the internet connection and try again.');
    }
    if (err instanceof Anthropic.APIError) {
      throw new PartnerError('other', `Anthropic returned an error${err.status ? ` (status ${err.status})` : ''}: ${err.message}`);
    }
    throw new PartnerError('other', err instanceof Error ? err.message : 'Something went wrong asking the partner.');
  }
}

// ---------- the other route: Claude Code on this computer ----------

export interface BridgeStatus {
  available: boolean;
  version?: string;
  loggedIn?: boolean;
  plan?: string;
  reason?: string;
}

const BRIDGE = '/api/claude';

/** Whether the dev server's Claude Code bridge is there, and whether Claude Code is signed in. */
export async function bridgeStatus(f: typeof fetch = fetch): Promise<BridgeStatus> {
  if (hosted()) {
    return {
      available: false,
      reason: 'This copy of Augury is a website, so it can’t use Claude Code. That only works in the app on your own computer. Use an API key instead.',
    };
  }
  try {
    const r = await f(`${BRIDGE}/status`, { headers: { 'x-augury': '1' } });
    if (!r.ok) return { available: false, reason: 'The app isn’t running with the Claude Code helper. Open Augury from its shortcut, or run npm run dev.' };
    const j = (await r.json()) as BridgeStatus;
    return typeof j.available === 'boolean' ? j : { available: false };
  } catch {
    return { available: false, reason: 'Couldn’t reach the Claude Code helper.' };
  }
}

export interface AskViaClaudeCodeParams {
  model: ModelId;
  system: string[];
  messages: { role: 'user' | 'assistant'; text: string }[];
  onText: (soFar: string) => void;
  signal?: AbortSignal;
  /** a JSON Schema the answer has to fit; the reply's text is then that JSON */
  schema?: Record<string, unknown>;
  /** a long job, which the helper allows more time */
  long?: boolean;
  /** how hard to think, when not the usual `EFFORT` */
  effort?: Effort;
  /** tests only */
  fetch?: typeof fetch;
}

/**
 * Asks through Claude Code instead of the API. The dev server runs `claude -p` and streams
 * back one JSON object per line: pieces of text, then a closing line with the token counts.
 */
export async function askViaClaudeCode(p: AskViaClaudeCodeParams): Promise<Reply> {
  const f = p.fetch ?? fetch;
  let res: Response;
  try {
    res = await f(BRIDGE, {
      method: 'POST',
      // The custom header is what the helper checks to be sure the request came from this page.
      headers: { 'content-type': 'application/json', 'x-augury': '1' },
      body: JSON.stringify({
        model: p.model,
        effort: p.effort ?? EFFORT,
        system: p.system,
        messages: p.messages,
        ...(p.schema ? { schema: p.schema } : {}),
        ...(p.long ? { long: true } : {}),
      }),
      signal: p.signal,
    });
  } catch (err) {
    if (p.signal?.aborted) throw new PartnerError('stopped', 'Stopped.');
    void err;
    throw new PartnerError('bridge', 'Couldn’t reach the Claude Code helper. Close Augury and open it again from its shortcut.');
  }
  if (!res.ok || !res.body) {
    let why = '';
    try {
      why = ((await res.json()) as { error?: string }).error ?? '';
    } catch {
      /* no detail */
    }
    if (res.status === 429) throw new PartnerError('limit', why || 'Claude Code is still busy with the last question.');
    throw new PartnerError('bridge', why || 'The Claude Code helper isn’t running. Close Augury and open it again from its shortcut.');
  }

  let soFar = '';
  let done: { usage: Usage; stop: string | null; model: string } | null = null;
  let failed: PartnerError | null = null;
  const handle = (line: string) => {
    let e: { t?: string; [k: string]: unknown };
    try {
      e = JSON.parse(line);
    } catch {
      return;
    }
    if (e.t === 'text' && typeof e.text === 'string') {
      soFar += e.text;
      p.onText(soFar);
    } else if (e.t === 'final' && typeof e.text === 'string') {
      soFar = e.text;
      p.onText(soFar);
    } else if (e.t === 'done') {
      const u = (e.usage ?? {}) as Partial<Usage>;
      done = {
        usage: { input: u.input ?? 0, output: u.output ?? 0, cacheRead: u.cacheRead ?? 0, cacheWrite: u.cacheWrite ?? 0 },
        stop: typeof e.stop === 'string' ? e.stop : null,
        model: typeof e.model === 'string' ? e.model : p.model,
      };
    } else if (e.t === 'error') {
      const message = typeof e.message === 'string' ? e.message : 'Claude Code reported an error.';
      const kind = e.kind === 'login' ? 'login' : e.kind === 'limit' ? 'limit' : e.kind === 'model' ? 'model' : e.kind === 'missing' ? 'bridge' : 'other';
      failed = new PartnerError(
        kind,
        kind === 'login'
          ? 'Claude Code isn’t signed in. Open a terminal, run claude auth login, then try again.'
          : kind === 'limit'
            ? `Your Claude plan says it’s out of room for now: ${message}`
            : kind === 'model'
              ? `Your Claude plan can’t use ${modelInfo(p.model).label}: ${message}`
              : kind === 'bridge'
                ? 'Claude Code isn’t installed on this computer, or isn’t on the PATH.'
                : `Claude Code said: ${message}`,
      );
    }
  };

  try {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let carry = '';
    for (;;) {
      const { value, done: end } = await reader.read();
      if (end) break;
      carry += decoder.decode(value, { stream: true });
      let at: number;
      while ((at = carry.indexOf('\n')) >= 0) {
        const line = carry.slice(0, at).trim();
        carry = carry.slice(at + 1);
        if (line) handle(line);
      }
    }
    if (carry.trim()) handle(carry.trim());
  } catch {
    if (p.signal?.aborted) throw new PartnerError('stopped', 'Stopped.');
    throw new PartnerError('bridge', 'The connection to the Claude Code helper dropped part-way through.');
  }
  if (failed) throw failed;
  if (!done) throw new PartnerError('bridge', 'The Claude Code helper stopped without finishing the answer.');
  const finished = done as { usage: Usage; stop: string | null; model: string };
  const reply: Reply = { text: soFar.trim(), usage: finished.usage, stop: finished.stop, servedBy: finished.model };
  if (finished.stop === 'refusal') reply.refused = 'unspecified';
  return reply;
}
