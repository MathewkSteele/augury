import { existsSync, readFileSync, rmSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildArgs, buildPrompt, createBridge, MAX_INSTRUCTIONS, readBody, refusal, translator, type BridgeEvent } from './claudeCode';

const FAKE = fileURLToPath(new URL('./fake-claude.mjs', import.meta.url));
const PIDFILE = join(tmpdir(), `augury-fake-pid-${process.pid}.txt`);
const CWD = join(tmpdir(), `augury-claude-test-${process.pid}`);

const body = (over: Record<string, unknown> = {}) => ({
  model: 'claude-fable-5-2',
  effort: 'medium',
  system: ['INSTRUCTIONS HERE', 'NOTES HERE'],
  messages: [{ role: 'user', text: 'What next?' }],
  ...over,
});

describe('who the bridge answers', () => {
  const ok = { headers: { host: 'localhost:5820', 'x-augury': '1' }, method: 'POST' };

  it('answers this page on localhost, and nothing else', () => {
    expect(refusal(ok)).toBeNull();
    expect(refusal({ headers: { host: '127.0.0.1:5820', 'x-augury': '1' }, method: 'POST' })).toBeNull();
    expect(refusal({ headers: { host: '[::1]:5820', 'x-augury': '1' }, method: 'POST' })).toBeNull();
    expect(refusal({ headers: { host: 'localhost:5820', origin: 'http://localhost:5820', 'x-augury': '1' }, method: 'POST' })).toBeNull();
    expect(refusal({ headers: { host: 'localhost:5820' }, method: 'GET' })).toBeNull();
  });

  it('refuses a request that names another host, such as a LAN address or a rebinding trick', () => {
    for (const host of ['192.168.1.20:5820', 'evil.example', 'localhost.evil.example', 'localhost:5820.evil.example', '', 'localhost:abc']) {
      expect(refusal({ ...ok, headers: { ...ok.headers, host } }), host).toMatch(/localhost/);
    }
  });

  it('refuses another site, and a POST without the header only this page adds', () => {
    expect(refusal({ ...ok, headers: { ...ok.headers, origin: 'https://evil.example' } })).toMatch(/Augury page/);
    expect(refusal({ headers: { host: 'localhost:5820' }, method: 'POST' })).toMatch(/header/);
  });
});

describe('what a request has to look like', () => {
  it('accepts a good one', () => {
    expect(readBody(body())).toMatchObject({ model: 'claude-fable-5-2', effort: 'medium', system: ['INSTRUCTIONS HERE', 'NOTES HERE'] });
    expect(readBody(body({ effort: undefined }))).toMatchObject({ effort: 'medium' });
  });

  it.each([
    [null],
    ['text'],
    [body({ model: '--dangerously-skip-permissions' })],
    [body({ model: 'a b' })],
    [body({ model: 'x'.repeat(80) })],
    [body({ effort: 'ludicrous' })],
    [body({ system: [] })],
    [body({ system: [7] })],
    [body({ system: ['x'.repeat(MAX_INSTRUCTIONS + 1)] })],
    [body({ messages: [] })],
    [body({ messages: [{ role: 'system', text: 'hi' }] })],
    [body({ messages: [{ role: 'assistant', text: 'the last one has to be the question' }] })],
  ])('refuses a bad one (%#)', (bad) => {
    expect(typeof readBody(bad)).toBe('string');
  });
});

describe('how Claude Code is started', () => {
  const args = buildArgs({ model: 'claude-fable-5-2', effort: 'medium', system: ['THE INSTRUCTIONS', 'notes'] });
  const next = (flag: string) => args[args.indexOf(flag) + 1];

  it('switches off everything that could touch the computer', () => {
    expect(next('--tools')).toBe('');
    expect(args).toContain('--strict-mcp-config');
    expect(args).toContain('--disable-slash-commands');
    expect(args).toContain('--no-session-persistence');
    expect(next('--setting-sources')).toBe('');
    for (const loose of ['--dangerously-skip-permissions', '--allow-dangerously-skip-permissions', '--add-dir', '--permission-mode']) {
      expect(args).not.toContain(loose);
    }
  });

  it('streams, names the model, and puts only the instructions on the command line', () => {
    expect(next('--output-format')).toBe('stream-json');
    expect(args).toContain('--include-partial-messages');
    expect(next('--model')).toBe('claude-fable-5-2');
    expect(next('--effort')).toBe('medium');
    expect(next('--system-prompt')).toBe('THE INSTRUCTIONS');
    expect(args.join(' ')).not.toContain('notes');
  });

  it('asks for structured output only when there is a schema', () => {
    expect(args).not.toContain('--json-schema');
    const schema = { type: 'object', properties: { a: { type: 'string' } } };
    const withSchema = buildArgs({ model: 'm', effort: 'low', system: ['I'], schema });
    expect(withSchema[withSchema.indexOf('--json-schema') + 1]).toBe(JSON.stringify(schema));
    expect(readBody(body({ schema }))).toMatchObject({ schema });
    expect(readBody(body({ long: true }))).toMatchObject({ long: true });
    expect(typeof readBody(body({ schema: [] }))).toBe('string');
    expect(typeof readBody(body({ schema: { big: 'x'.repeat(9000) } }))).toBe('string');
  });

  it('sends the notes and the conversation as what is typed in', () => {
    const one = buildPrompt({ system: ['I', 'THE NOTES'], messages: [{ role: 'user', text: 'Q1' }] });
    expect(one).toBe("THE NOTES\n\nThe DM's new message, which is the one to answer:\n\nQ1");
    const more = buildPrompt({
      system: ['I', 'THE NOTES'],
      messages: [
        { role: 'user', text: 'Q1' },
        { role: 'assistant', text: 'A1' },
        { role: 'user', text: 'Q2' },
      ],
    });
    expect(more).toContain('The conversation so far:\n\nDM: Q1\n\nYou: A1');
    expect(more.endsWith('which is the one to answer:\n\nQ2')).toBe(true);
    expect(buildPrompt({ system: ['I'], messages: [{ role: 'user', text: 'just this' }] })).toBe('just this');
  });
});

describe('reading Claude Code’s output', () => {
  const run = (lines: unknown[]): BridgeEvent[] => {
    const t = translator();
    return lines.flatMap((l) => t(l));
  };
  const delta = (text: string) => ({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } });

  it('turns streamed text and the closing record into text pieces and a done line', () => {
    expect(
      run([
        { type: 'system', subtype: 'init', model: 'claude-fable-5-2' },
        { type: 'stream_event', event: { type: 'message_start' } },
        delta('Hel'),
        delta('lo'),
        { type: 'assistant', message: {} },
        { type: 'result', subtype: 'success', is_error: false, result: 'Hello', stop_reason: 'end_turn', usage: { input_tokens: 2, output_tokens: 5, cache_read_input_tokens: 7, cache_creation_input_tokens: 9 } },
      ]),
    ).toEqual([
      { t: 'text', text: 'Hel' },
      { t: 'text', text: 'lo' },
      { t: 'done', usage: { input: 2, output: 5, cacheRead: 7, cacheWrite: 9 }, stop: 'end_turn', model: 'claude-fable-5-2' },
    ]);
  });

  it('falls back to the final text when nothing was streamed', () => {
    const events = run([{ type: 'result', subtype: 'success', is_error: false, result: 'All at once', usage: {} }]);
    expect(events[0]).toEqual({ t: 'text', text: 'All at once' });
    expect(events[1]).toMatchObject({ t: 'done', stop: null });
  });

  it('sorts failures into what the DM can do about them', () => {
    const fail = (result: string) => run([{ type: 'result', subtype: 'success', is_error: true, result }])[0];
    expect(fail('Not logged in · Please run /login')).toMatchObject({ t: 'error', kind: 'login' });
    expect(fail('Invalid API key · Please run /login')).toMatchObject({ kind: 'login' });
    expect(fail("You've hit your usage limit")).toMatchObject({ kind: 'limit' });
    expect(fail('The model claude-fable-5-2 is not available for your plan')).toMatchObject({ kind: 'model' });
    expect(fail('Something odd')).toMatchObject({ kind: 'failed', message: 'Something odd' });
    expect(run([{ type: 'result', subtype: 'error_during_execution', is_error: false }])[0]).toMatchObject({ t: 'error' });
  });

  it('passes on a structured answer as the whole answer', () => {
    const events = run([
      { type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'input_json_delta', partial_json: '{"ti' } } },
      { type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'input_json_delta', partial_json: 'tle":"X"}' } } },
      { type: 'result', subtype: 'success', is_error: false, result: '{"title":"X"}', structured_output: { title: 'X' }, usage: {} },
    ]);
    expect(events.map((e) => e.t)).toEqual(['text', 'text', 'final', 'done']);
    expect(events[2]).toEqual({ t: 'final', text: '{"title":"X"}' });
  });

  it('ignores what it doesn’t know', () => {
    expect(run([null, 'text', 7, {}, { type: 'rate_limit_event' }, { type: 'system', subtype: 'post_turn_summary' }])).toEqual([]);
  });
});

describe('the bridge, run against a stand-in for Claude Code', () => {
  let server: Server;
  let port: number;
  let slowServer: Server;
  let slowPort: number;

  const serve = (handler: ReturnType<typeof createBridge>) =>
    new Promise<Server>((resolve) => {
      const s = createServer((req, res) => void handler(req, res, () => ((res.statusCode = 404), res.end('not mine'))));
      s.listen(0, '127.0.0.1', () => resolve(s));
    });

  beforeAll(async () => {
    process.env.AUGURY_FAKE_PIDFILE = PIDFILE;
    server = await serve(createBridge({ command: process.execPath, prefixArgs: [FAKE], cwd: CWD }));
    port = (server.address() as AddressInfo).port;
    slowServer = await serve(createBridge({ command: process.execPath, prefixArgs: [FAKE], cwd: CWD, timeoutMs: 400 }));
    slowPort = (slowServer.address() as AddressInfo).port;
  });

  afterAll(() => {
    server.close();
    slowServer.close();
    delete process.env.AUGURY_FAKE_PIDFILE;
    rmSync(PIDFILE, { force: true });
    rmSync(CWD, { recursive: true, force: true });
  });

  /** A raw request, so that any header can be set. */
  const call = (p: number, method: string, path: string, payload?: unknown, headers: Record<string, string> = {}, signal?: AbortSignal) =>
    new Promise<{ status: number; text: string }>((resolve, reject) => {
      const req = request(
        { host: '127.0.0.1', port: p, method, path, headers: { 'content-type': 'application/json', 'x-augury': '1', ...headers }, signal },
        (res) => {
          let text = '';
          res.on('data', (d) => (text += d));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, text }));
          res.on('error', reject);
        },
      );
      req.on('error', reject);
      req.end(payload === undefined ? undefined : JSON.stringify(payload));
    });

  const lines = (text: string): BridgeEvent[] =>
    text
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l) as BridgeEvent);

  const asked = async (payload: unknown, p = port) => {
    const r = await call(p, 'POST', '/', payload);
    return { status: r.status, events: r.status === 200 ? lines(r.text) : [], raw: r.text };
  };

  const echoed = (events: BridgeEvent[]) => {
    const text = events.flatMap((e) => (e.t === 'text' ? [e.text] : [])).join('');
    return JSON.parse(text) as { args: string[]; stdin: string; hasApiKey: boolean; cwd: string };
  };

  it('says whether Claude Code is there and signed in, without giving away who is signed in', async () => {
    const r = await call(port, 'GET', '/status');
    expect(r.status).toBe(200);
    expect(JSON.parse(r.text)).toEqual({ available: true, version: '9.9.9 (Fake Claude Code)', loggedIn: true, plan: 'max' });
    expect(r.text).not.toContain('private@example.com');
  });

  it('reports a Claude Code that isn’t installed', async () => {
    const none = await serve(createBridge({ command: 'definitely-not-a-real-program-augury' }));
    try {
      const r = await call((none.address() as AddressInfo).port, 'GET', '/status');
      expect(JSON.parse(r.text)).toMatchObject({ available: false, reason: expect.stringContaining('installed') });
    } finally {
      none.close();
    }
  });

  it('streams an answer and passes on the token counts', async () => {
    const { status, events } = await asked(body());
    expect(status).toBe(200);
    expect(events.filter((e) => e.t === 'text').length).toBe(2);
    expect(events[events.length - 1]).toEqual({
      t: 'done',
      usage: { input: 11, output: 22, cacheRead: 33, cacheWrite: 44 },
      stop: 'end_turn',
      model: 'claude-fable-5-2',
    });
  });

  it('starts Claude Code with the tools off, from an empty folder, and with the notes typed in', async () => {
    process.env.ANTHROPIC_API_KEY = 'a-key-that-must-not-reach-claude-code';
    process.env.ANTHROPIC_AUTH_TOKEN = 'a-token-that-must-not-reach-claude-code';
    try {
      const { events } = await asked(
        body({ messages: [{ role: 'user', text: 'Q1' }, { role: 'assistant', text: 'A1' }, { role: 'user', text: 'Q2' }] }),
      );
      const seen = echoed(events);
      const at = (flag: string) => seen.args[seen.args.indexOf(flag) + 1];
      expect(at('--tools')).toBe('');
      expect(at('--setting-sources')).toBe('');
      expect(at('--system-prompt')).toBe('INSTRUCTIONS HERE');
      expect(at('--model')).toBe('claude-fable-5-2');
      expect(seen.args.join(' ')).not.toContain('NOTES HERE');
      expect(seen.stdin).toContain('NOTES HERE');
      expect(seen.stdin).toContain('DM: Q1');
      expect(seen.stdin.endsWith('Q2')).toBe(true);
      expect(seen.hasApiKey).toBe(false);
      expect(seen.cwd.toLowerCase()).toBe(CWD.toLowerCase());
    } finally {
      delete process.env.ANTHROPIC_API_KEY;
      delete process.env.ANTHROPIC_AUTH_TOKEN;
    }
  });

  it('refuses requests that aren’t from this page', async () => {
    expect((await call(port, 'POST', '/', body(), { host: 'evil.example' })).status).toBe(403);
    expect((await call(port, 'POST', '/', body(), { origin: 'https://evil.example' })).status).toBe(403);
    expect((await call(port, 'POST', '/', body(), { 'x-augury': '0' })).status).toBe(403);
    expect((await call(port, 'GET', '/status', undefined, { host: '192.168.0.5:5820' })).status).toBe(403);
    expect((await call(port, 'POST', '/', 'not json at all')).status).toBe(400);
    expect((await call(port, 'POST', '/', body({ model: '--bad' }))).status).toBe(400);
    expect((await call(port, 'GET', '/other')).status).toBe(404);
  });

  it.each([
    ['FAIL-LOGIN', 'login'],
    ['FAIL-LIMIT', 'limit'],
  ])('passes on a %s as a %s error', async (word, kind) => {
    const { events } = await asked(body({ messages: [{ role: 'user', text: word }] }));
    expect(events[events.length - 1]).toMatchObject({ t: 'error', kind });
  });

  it('tells you what Claude Code said when it dies without an answer', async () => {
    const { events } = await asked(body({ messages: [{ role: 'user', text: 'CRASH' }] }));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ t: 'error', kind: 'failed', message: expect.stringContaining('went badly wrong inside') });
  });

  it('stops Claude Code when it takes too long', async () => {
    const { events } = await asked(body({ messages: [{ role: 'user', text: 'SLOW' }] }), slowPort);
    expect(events[events.length - 1]).toMatchObject({ t: 'error', message: expect.stringContaining('too long') });
  });

  it('allows one question at a time, and stops Claude Code when the page walks away', async () => {
    rmSync(PIDFILE, { force: true });
    const walkAway = new AbortController();
    const first = call(port, 'POST', '/', body({ messages: [{ role: 'user', text: 'SLOW' }] }), {}, walkAway.signal).catch(() => null);
    for (let i = 0; i < 100 && !existsSync(PIDFILE); i++) await new Promise((r) => setTimeout(r, 50));
    expect(existsSync(PIDFILE)).toBe(true);
    const pid = Number(readFileSync(PIDFILE, 'utf8'));

    expect((await call(port, 'POST', '/', body())).status).toBe(429);

    walkAway.abort();
    await first;
    let alive = true;
    for (let i = 0; i < 100 && alive; i++) {
      try {
        process.kill(pid, 0);
        await new Promise((r) => setTimeout(r, 50));
      } catch {
        alive = false;
      }
    }
    expect(alive).toBe(false);

    // and the next question is allowed again
    let again = 0;
    for (let i = 0; i < 40 && again !== 200; i++) {
      again = (await call(port, 'POST', '/', body())).status;
      if (again !== 200) await new Promise((r) => setTimeout(r, 50));
    }
    expect(again).toBe(200);
  }, 20_000);

  it('gets the signed-out state right', async () => {
    process.env.FAKE_LOGGED_OUT = '1';
    try {
      const fresh = await serve(createBridge({ command: process.execPath, prefixArgs: [FAKE], cwd: CWD }));
      try {
        const r = await call((fresh.address() as AddressInfo).port, 'GET', '/status');
        expect(JSON.parse(r.text)).toMatchObject({ available: true, loggedIn: false });
      } finally {
        fresh.close();
      }
    } finally {
      delete process.env.FAKE_LOGGED_OUT;
    }
  });
});
