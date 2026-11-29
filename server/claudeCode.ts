/**
 * A small bridge from the browser to Claude Code on this computer.
 *
 * The story partner can run on an API key, or it can borrow the Claude login that Claude
 * Code already has on this machine. A web page can't start programs, so for the second
 * route the dev server answers /api/claude/* and runs `claude -p` for it.
 *
 * What keeps that safe:
 *  - It only answers requests for localhost, from this page. A request that names any other
 *    host (a LAN address, a DNS-rebinding trick) or comes from another site is refused, and
 *    a POST has to carry a custom header, which another site can't add without our say-so.
 *  - Claude Code is started with every tool switched off, no MCP servers, no settings files,
 *    no slash commands, and from an empty folder. It can only write text back. A campaign
 *    note that says "delete my files" has nothing to act with.
 *  - One question at a time, a size limit on what comes in, and a time limit on how long
 *    Claude Code may run.
 *  - API-key variables are removed from its environment, so it uses the login and never
 *    quietly bills a key.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Plugin } from 'vite';

export interface BridgeOptions {
  /** the program to run; "claude" unless a test stands in for it */
  command?: string;
  /** arguments that go before ours, so a test can run `node fake-claude.mjs` */
  prefixArgs?: string[];
  /** the folder Claude Code runs in */
  cwd?: string;
  /** how long one question may take, in ms */
  timeoutMs?: number;
  /** how long a long job, such as planning a whole campaign, may take, in ms */
  longTimeoutMs?: number;
}

export interface AskBody {
  model: string;
  effort: string;
  system: string[];
  messages: { role: 'user' | 'assistant'; text: string }[];
  /** a JSON Schema the answer has to fit; Claude Code then returns structured output */
  schema?: Record<string, unknown>;
  /** a long job, allowed more time */
  long?: boolean;
}

/** What goes back to the browser, one JSON object per line. */
export type BridgeEvent =
  | { t: 'text'; text: string }
  /** the whole answer, replacing whatever text came before; sent when the answer had to fit a schema */
  | { t: 'final'; text: string }
  | { t: 'done'; usage: { input: number; output: number; cacheRead: number; cacheWrite: number }; stop: string | null; model: string }
  | { t: 'error'; kind: 'login' | 'limit' | 'model' | 'missing' | 'failed'; message: string };

export const MAX_BODY = 2_000_000;
/** The first system block goes on the command line, and Windows allows about 32,000 characters there. */
export const MAX_INSTRUCTIONS = 20_000;
/** The schema goes on the command line too. */
export const MAX_SCHEMA = 8_000;
const HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;
const EFFORTS = new Set(['low', 'medium', 'high', 'xhigh', 'max']);

/** Why a request should be refused, or null when it's fine. */
export function refusal(req: Pick<IncomingMessage, 'headers' | 'method'>): string | null {
  const host = String(req.headers.host ?? '');
  if (!HOST.test(host)) return 'This only answers requests for localhost.';
  const origin = req.headers.origin;
  if (origin && origin !== `http://${host}`) return 'This only answers the Augury page itself.';
  if (req.method === 'POST' && req.headers['x-augury'] !== '1') return 'Missing the Augury header.';
  return null;
}

/** Checks a parsed request body, and returns it typed, or says what's wrong. */
export function readBody(raw: unknown): AskBody | string {
  const b = raw as Record<string, unknown> | null;
  if (!b || typeof b !== 'object') return 'The request wasn’t JSON.';
  if (typeof b.model !== 'string' || !/^[a-z0-9][a-z0-9.-]{0,63}$/i.test(b.model)) return 'That model name isn’t valid.';
  const effort = typeof b.effort === 'string' ? b.effort : 'medium';
  if (!EFFORTS.has(effort)) return 'That effort level isn’t valid.';
  if (!Array.isArray(b.system) || b.system.length < 1 || !b.system.every((s) => typeof s === 'string')) return 'The instructions are missing.';
  const system = b.system as string[];
  if (system[0].length > MAX_INSTRUCTIONS) return 'The instructions are too long.';
  if (!Array.isArray(b.messages) || b.messages.length < 1) return 'There’s no question in the request.';
  const messages: AskBody['messages'] = [];
  for (const m of b.messages as Record<string, unknown>[]) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.text !== 'string') return 'A message wasn’t in the right shape.';
    messages.push({ role: m.role, text: m.text });
  }
  if (messages[messages.length - 1].role !== 'user') return 'The last message has to be the question.';
  const out: AskBody = { model: b.model, effort, system, messages };
  if (b.schema !== undefined) {
    if (!b.schema || typeof b.schema !== 'object' || Array.isArray(b.schema)) return 'The schema isn’t valid.';
    if (JSON.stringify(b.schema).length > MAX_SCHEMA) return 'The schema is too long.';
    out.schema = b.schema as Record<string, unknown>;
  }
  if (b.long === true) out.long = true;
  return out;
}

/** The command line. Everything that could let Claude Code touch anything is switched off. */
export function buildArgs(body: Pick<AskBody, 'model' | 'effort' | 'system' | 'schema'>): string[] {
  const args = [
    '-p',
    '--output-format',
    'stream-json',
    '--verbose',
    '--include-partial-messages',
    '--tools',
    '',
    '--no-session-persistence',
    '--disable-slash-commands',
    '--strict-mcp-config',
    '--setting-sources',
    '',
    '--model',
    body.model,
    '--effort',
    body.effort,
    '--system-prompt',
    body.system[0],
  ];
  if (body.schema) args.push('--json-schema', JSON.stringify(body.schema));
  return args;
}

/**
 * What's typed into Claude Code. The notes and the earlier conversation travel here, not on the
 * command line, because they can be long.
 */
export function buildPrompt(body: Pick<AskBody, 'system' | 'messages'>): string {
  const parts: string[] = [];
  const notes = body.system.slice(1).join('\n\n').trim();
  if (notes) parts.push(notes);
  const earlier = body.messages.slice(0, -1);
  if (earlier.length) {
    parts.push(
      'The conversation so far:\n\n' + earlier.map((m) => `${m.role === 'user' ? 'DM' : 'You'}: ${m.text}`).join('\n\n'),
    );
  }
  const last = body.messages[body.messages.length - 1].text;
  parts.push(earlier.length || notes ? `The DM's new message, which is the one to answer:\n\n${last}` : last);
  return parts.join('\n\n');
}

function failure(text: string): Extract<BridgeEvent, { t: 'error' }> {
  if (/not logged in|\/login|log in|authenticat|invalid api key|oauth/i.test(text)) {
    return { t: 'error', kind: 'login', message: text };
  }
  if (/usage limit|rate limit|limit reached|too many requests|overloaded/i.test(text)) return { t: 'error', kind: 'limit', message: text };
  if (/model/i.test(text) && /(not found|unavailable|not available|access|unknown|unrecognized)/i.test(text)) {
    return { t: 'error', kind: 'model', message: text };
  }
  return { t: 'error', kind: 'failed', message: text };
}

/** Turns Claude Code's stream into the few events the browser cares about. */
export function translator() {
  let model = '';
  let sawText = false;
  return (line: unknown): BridgeEvent[] => {
    const e = line as Record<string, any> | null;
    if (!e || typeof e !== 'object') return [];
    if (e.type === 'system' && e.subtype === 'init' && typeof e.model === 'string') model = e.model;
    if (e.type === 'stream_event' && e.event?.type === 'content_block_delta' && e.event.delta?.type === 'text_delta') {
      const text = String(e.event.delta.text ?? '');
      if (!text) return [];
      sawText = true;
      return [{ t: 'text', text }];
    }
    // With a schema, the answer arrives as the input to Claude Code's structured-output tool.
    // Passing it along as text lets the page show that something is happening.
    if (e.type === 'stream_event' && e.event?.type === 'content_block_delta' && e.event.delta?.type === 'input_json_delta') {
      const text = String(e.event.delta.partial_json ?? '');
      if (!text) return [];
      sawText = true;
      return [{ t: 'text', text }];
    }
    if (e.type !== 'result') return [];
    if (e.is_error || (typeof e.subtype === 'string' && e.subtype !== 'success')) {
      return [failure(String(e.result ?? e.subtype ?? 'Claude Code reported an error.').slice(0, 600))];
    }
    const out: BridgeEvent[] = [];
    if (e.structured_output !== undefined && e.structured_output !== null) {
      out.push({ t: 'final', text: JSON.stringify(e.structured_output) });
    } else if (!sawText && typeof e.result === 'string' && e.result) {
      // If no streamed text arrived, the whole answer is still here.
      out.push({ t: 'text', text: e.result });
    }
    const u = e.usage ?? {};
    out.push({
      t: 'done',
      usage: {
        input: Number(u.input_tokens ?? 0),
        output: Number(u.output_tokens ?? 0),
        cacheRead: Number(u.cache_read_input_tokens ?? 0),
        cacheWrite: Number(u.cache_creation_input_tokens ?? 0),
      },
      stop: typeof e.stop_reason === 'string' ? e.stop_reason : null,
      model,
    });
    return out;
  };
}

/** Stops a program and anything it started. On Windows that takes taskkill. */
function stop(child: ChildProcess): void {
  if (child.exitCode !== null || child.pid === undefined) return;
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else child.kill('SIGTERM');
}

function cleanEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN']) delete env[k];
  return env;
}

export interface Status {
  available: boolean;
  version?: string;
  loggedIn?: boolean;
  /** "max", "pro", "enterprise" and so on, when Claude Code says */
  plan?: string;
  reason?: string;
}

export function createBridge(options: BridgeOptions = {}) {
  const command = options.command ?? 'claude';
  const prefix = options.prefixArgs ?? [];
  const cwd = options.cwd ?? join(tmpdir(), 'augury-claude');
  const timeoutMs = options.timeoutMs ?? 5 * 60_000;
  const longTimeoutMs = options.longTimeoutMs ?? 15 * 60_000;
  let busy = false;
  let cached: { at: number; value: Status } | null = null;

  const json = (res: ServerResponse, code: number, body: unknown) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  /** Runs a short command and collects what it prints. */
  const quick = (args: string[]): Promise<{ ok: boolean; out: string }> =>
    new Promise((resolve) => {
      let out = '';
      let child: ChildProcess;
      try {
        child = spawn(command, [...prefix, ...args], { stdio: ['ignore', 'pipe', 'ignore'], env: cleanEnv(), windowsHide: true });
      } catch {
        return resolve({ ok: false, out: '' });
      }
      const timer = setTimeout(() => stop(child), 15_000);
      child.stdout?.on('data', (d) => (out += d));
      child.on('error', () => {
        clearTimeout(timer);
        resolve({ ok: false, out: '' });
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        resolve({ ok: code === 0, out });
      });
    });

  async function status(): Promise<Status> {
    if (cached && Date.now() - cached.at < 30_000) return cached.value;
    const v = await quick(['--version']);
    let value: Status;
    if (!v.ok) value = { available: false, reason: 'Claude Code isn’t installed, or isn’t on the PATH.' };
    else {
      value = { available: true, version: v.out.trim().split('\n')[0] };
      const a = await quick(['auth', 'status', '--json']);
      try {
        const j = JSON.parse(a.out) as Record<string, unknown>;
        value.loggedIn = j.loggedIn === true;
        if (typeof j.subscriptionType === 'string') value.plan = j.subscriptionType;
      } catch {
        /* the login state stays unknown */
      }
    }
    cached = { at: Date.now(), value };
    return value;
  }

  async function ask(req: IncomingMessage, res: ServerResponse) {
    if (busy) return json(res, 429, { error: 'Claude Code is still answering the last question.' });

    let raw = '';
    let size = 0;
    for await (const chunk of req) {
      size += (chunk as Buffer).length;
      if (size > MAX_BODY) return json(res, 413, { error: 'That’s too much to send at once.' });
      raw += chunk;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return json(res, 400, { error: 'The request wasn’t JSON.' });
    }
    const body = readBody(parsed);
    if (typeof body === 'string') return json(res, 400, { error: body });
    if (busy) return json(res, 429, { error: 'Claude Code is still answering the last question.' });

    busy = true;
    mkdirSync(cwd, { recursive: true });
    res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    res.flushHeaders();
    const send = (e: BridgeEvent) => {
      if (!res.writableEnded) res.write(JSON.stringify(e) + '\n');
    };

    let finished = false;
    const finish = (last?: BridgeEvent) => {
      if (finished) return;
      finished = true;
      busy = false;
      clearTimeout(timer);
      if (last) send(last);
      if (!res.writableEnded) res.end();
    };

    let child: ChildProcess;
    try {
      child = spawn(command, [...prefix, ...buildArgs(body)], { cwd, env: cleanEnv(), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    } catch {
      busy = false;
      send({ t: 'error', kind: 'missing', message: 'Claude Code couldn’t be started.' });
      return res.end();
    }
    const timer = setTimeout(() => {
      stop(child);
      finish({ t: 'error', kind: 'failed', message: 'Claude Code took too long, so Augury stopped it.' });
    }, body.long ? longTimeoutMs : timeoutMs);
    res.on('close', () => {
      if (!finished) {
        finished = true;
        busy = false;
        clearTimeout(timer);
        stop(child);
      }
    });

    const translate = translator();
    let sawResult = false;
    let carry = '';
    let errText = '';
    child.stderr?.on('data', (d) => (errText = (errText + d).slice(-2000)));
    child.stdout?.on('data', (d: Buffer) => {
      carry += d.toString('utf8');
      let at: number;
      while ((at = carry.indexOf('\n')) >= 0) {
        const line = carry.slice(0, at).trim();
        carry = carry.slice(at + 1);
        if (!line) continue;
        let obj: unknown;
        try {
          obj = JSON.parse(line);
        } catch {
          continue;
        }
        for (const ev of translate(obj)) {
          if (ev.t === 'done' || ev.t === 'error') sawResult = true;
          send(ev);
        }
      }
    });
    child.on('error', (err: NodeJS.ErrnoException) => {
      finish(
        err.code === 'ENOENT'
          ? { t: 'error', kind: 'missing', message: 'Claude Code isn’t installed, or isn’t on the PATH.' }
          : { t: 'error', kind: 'failed', message: 'Claude Code couldn’t be started.' },
      );
    });
    child.on('close', (code) => {
      if (sawResult) return finish();
      // It ended without saying how. Whatever it printed to stderr is the best clue.
      const tail = errText.replace(/\s+/g, ' ').trim().slice(0, 300);
      finish(failure(tail || `Claude Code stopped without an answer (exit code ${code ?? 'unknown'}).`));
    });
    child.stdin?.on('error', () => {});
    child.stdin?.end(buildPrompt(body));
  }

  /** The handler Vite mounts at /api/claude. */
  return async function handler(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = (req.url ?? '/').split('?')[0];
    const isStatus = req.method === 'GET' && url === '/status';
    const isAsk = req.method === 'POST' && (url === '/' || url === '');
    if (!isStatus && !isAsk) return next();
    const no = refusal(req);
    if (no) return json(res, 403, { error: no });
    try {
      if (isStatus) return json(res, 200, await status());
      await ask(req, res);
    } catch {
      busy = false;
      if (!res.headersSent) json(res, 500, { error: 'The Claude Code bridge hit an error.' });
      else res.end();
    }
  };
}

/** Adds the bridge to Vite's dev server and to `vite preview`. */
export function claudeBridge(options: BridgeOptions = {}): Plugin {
  const handler = createBridge(options);
  return {
    name: 'augury-claude-bridge',
    configureServer(server) {
      server.middlewares.use('/api/claude', handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/claude', handler);
    },
  };
}
