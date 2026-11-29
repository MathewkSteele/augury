import { describe, expect, it } from 'vitest';
import { askViaClaudeCode, bridgeStatus, PartnerError, type AskViaClaudeCodeParams } from './client';
import { routeReady } from './partner';

/** A fetch that answers with the lines the helper would send, in awkward chunks. */
function helper(lines: unknown[], status = 200, sizes = [7, 40]) {
  const sent: { url: string; init?: RequestInit }[] = [];
  const fake = (async (url: RequestInfo | URL, init?: RequestInit) => {
    sent.push({ url: String(url), init });
    const text = lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n';
    if (status !== 200) return new Response(JSON.stringify({ error: 'nope' }), { status, headers: { 'content-type': 'application/json' } });
    const bytes = new TextEncoder().encode(text);
    let at = 0;
    let n = 0;
    return new Response(
      new ReadableStream({
        pull(controller) {
          if (at >= bytes.length) return controller.close();
          const take = sizes[n++ % sizes.length];
          controller.enqueue(bytes.slice(at, at + take));
          at += take;
        },
      }),
      { status: 200, headers: { 'content-type': 'application/x-ndjson' } },
    );
  }) as typeof fetch;
  return { fake, sent };
}

const params = (over: Partial<AskViaClaudeCodeParams> = {}): AskViaClaudeCodeParams => ({
  model: 'claude-fable-5-2',
  system: ['instructions', 'notes'],
  messages: [{ role: 'user', text: 'What next?' }],
  onText: () => {},
  ...over,
});

const done = { t: 'done', usage: { input: 5, output: 9, cacheRead: 100, cacheWrite: 7 }, stop: 'end_turn', model: 'claude-fable-5-2' };

describe('asking through Claude Code', () => {
  it('sends the question to the helper and reads the answer as it arrives', async () => {
    const { fake, sent } = helper([{ t: 'text', text: 'The bell ' }, { t: 'text', text: 'tolls twice.' }, done]);
    const seen: string[] = [];
    const reply = await askViaClaudeCode(params({ fetch: fake, onText: (t) => seen.push(t) }));

    expect(reply).toEqual({
      text: 'The bell tolls twice.',
      usage: { input: 5, output: 9, cacheRead: 100, cacheWrite: 7 },
      stop: 'end_turn',
      servedBy: 'claude-fable-5-2',
    });
    expect(seen).toEqual(['The bell ', 'The bell tolls twice.']);

    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe('/api/claude');
    expect(sent[0].init?.method).toBe('POST');
    const headers = new Headers(sent[0].init?.headers);
    expect(headers.get('x-augury')).toBe('1');
    expect(JSON.parse(String(sent[0].init?.body))).toEqual({
      model: 'claude-fable-5-2',
      effort: 'medium',
      system: ['instructions', 'notes'],
      messages: [{ role: 'user', text: 'What next?' }],
    });
    // Nothing in the request carries a key.
    expect(String(sent[0].init?.body)).not.toMatch(/sk-ant|apiKey|api_key/);
  });

  it('copes with lines split across chunks, and with junk lines in between', async () => {
    const { fake } = helper([{ t: 'text', text: 'one' }, 'not json at all', { t: 'text', text: ' two' }, done], 200, [3, 5, 2, 11]);
    expect((await askViaClaudeCode(params({ fetch: fake }))).text).toBe('one two');
  });

  it('treats a refusal as one', async () => {
    const { fake } = helper([{ ...done, stop: 'refusal' }]);
    expect(await askViaClaudeCode(params({ fetch: fake }))).toMatchObject({ stop: 'refusal', refused: 'unspecified', text: '' });
  });

  const failing: [string, string, PartnerError['kind'], string][] = [
    ['login', 'Not logged in', 'login', 'claude auth login'],
    ['limit', 'usage limit', 'limit', 'out of room'],
    ['model', 'not available for your plan', 'model', 'can’t use Claude Fable 5.2'],
    ['missing', 'gone', 'bridge', 'isn’t installed'],
    ['failed', 'it broke', 'other', 'Claude Code said: it broke'],
  ];
  it.each(failing)('turns a %s error into something the DM can act on', async (kind, message, expected, says) => {
    const { fake } = helper([{ t: 'text', text: 'partial' }, { t: 'error', kind, message }]);
    const err = await askViaClaudeCode(params({ fetch: fake })).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PartnerError);
    expect((err as PartnerError).kind).toBe(expected);
    expect((err as PartnerError).message).toContain(says);
  });

  it('says so when the helper isn’t there, or has stopped', async () => {
    const down = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    expect(((await askViaClaudeCode(params({ fetch: down })).catch((e: unknown) => e)) as PartnerError).kind).toBe('bridge');
    expect(((await askViaClaudeCode(params({ fetch: helper([], 404).fake })).catch((e: unknown) => e)) as PartnerError).kind).toBe('bridge');
    expect(((await askViaClaudeCode(params({ fetch: helper([], 429).fake })).catch((e: unknown) => e)) as PartnerError).kind).toBe('limit');
    // a stream that ends without ever finishing
    const cut = helper([{ t: 'text', text: 'half an answ' }]);
    expect(((await askViaClaudeCode(params({ fetch: cut.fake })).catch((e: unknown) => e)) as PartnerError).kind).toBe('bridge');
  });

  it('stops when told to', async () => {
    const controller = new AbortController();
    controller.abort();
    const aborting = (async () => {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }) as typeof fetch;
    const err = await askViaClaudeCode(params({ fetch: aborting, signal: controller.signal })).catch((e: unknown) => e);
    expect((err as PartnerError).kind).toBe('stopped');
  });
});

describe('finding out whether Claude Code is there', () => {
  it('asks the helper, and passes on its answer', async () => {
    const ok = (async () =>
      new Response(JSON.stringify({ available: true, version: '2.1.296', loggedIn: true, plan: 'max' }), { status: 200 })) as typeof fetch;
    expect(await bridgeStatus(ok)).toEqual({ available: true, version: '2.1.296', loggedIn: true, plan: 'max' });
  });

  it('says it isn’t available when there’s no helper, as in a build served as plain files', async () => {
    const missing = (async () => new Response('<html></html>', { status: 404 })) as typeof fetch;
    expect(await bridgeStatus(missing)).toMatchObject({ available: false, reason: expect.stringContaining('npm run dev') });
    const html = (async () => new Response('<html>index</html>', { status: 200 })) as typeof fetch;
    expect(await bridgeStatus(html)).toMatchObject({ available: false });
    const down = (async () => {
      throw new TypeError('no');
    }) as typeof fetch;
    expect(await bridgeStatus(down)).toMatchObject({ available: false });
  });

  it('knows when each route is ready to be asked something', () => {
    expect(routeReady('claude-code', '', null)).toBe(false);
    expect(routeReady('claude-code', '', { available: false })).toBe(false);
    expect(routeReady('claude-code', '', { available: true, loggedIn: false })).toBe(false);
    expect(routeReady('claude-code', '', { available: true, loggedIn: true })).toBe(true);
    expect(routeReady('claude-code', '', { available: true })).toBe(true);
    expect(routeReady('api', '', { available: true, loggedIn: true })).toBe(false);
    expect(routeReady('api', 'a-key', null)).toBe(true);
  });
});
