import { describe, expect, it } from 'vitest';
import { addPoint, emptyCampaign, happened, lastSeen, patchPoint, startSession } from '../campaign';
import { exampleCampaign } from '../example';
import { whatNext } from '../next';
import { recap, toMarkdown } from '../recap';
import type { Campaign } from '../types';
import { answerLines, campaignBrief, INSTRUCTIONS, notesBlock, quickAsks } from './brief';
import { askClaude, DEFAULT_MODEL, estimateCost, MAX_TOKENS, modelInfo, MODELS, PartnerError, type AskParams } from './client';

const NOW = Date.UTC(2026, 10, 28);

describe('ideas', () => {
  const c = exampleCampaign(NOW);
  const idea = c.points.find((p) => p.kind === 'idea')!;

  it('are kept out of the story until they happen', () => {
    expect(idea).toBeDefined();
    expect(lastSeen(c).get('ex-orsk')).toBe(1);
    expect(whatNext(c).map((p) => p.id)).toContain('unseen-ex-orsk');
    expect(whatNext(c).map((p) => p.id)).toContain('cold-ex-smugglers');
    for (const s of [1, 2, 3]) {
      const r = recap(c, s);
      expect([...r.happened, ...r.offscreen, ...r.hanging].join(' ')).not.toContain('offers to forget');
    }
    expect(toMarkdown(c)).toContain('## Ideas, not yet part of the story');
  });

  it('become the latest beat of the current session when they happen', () => {
    const next = happened(startSession(c, NOW), idea.id, NOW + 5);
    const p = next.points[next.points.length - 1];
    expect(p).toMatchObject({ id: idea.id, kind: 'beat', session: 4, at: NOW + 5 });
    expect(next.points).toHaveLength(c.points.length);
    expect(lastSeen(next).get('ex-orsk')).toBe(4);
    expect(recap(next, 4).happened[0]).toContain('Captain Orsk offers to forget');
    expect(happened(next, idea.id)).toBe(next);
  });

  it('do not count as something written in a session', () => {
    const only = addPoint(emptyCampaign(NOW), 'Maybe a storm.', 'idea', NOW);
    expect(startSession(only, NOW)).toBe(only);
  });
});

describe('what the partner is told', () => {
  const c = exampleCampaign(NOW);
  const brief = campaignBrief(c);

  it('carries the threads, the people and what they hide', () => {
    expect(brief.text).toContain('CAMPAIGN: The Drowned Bell');
    expect(brief.text).toContain('- #[The bell under the lake] (open; countdown clock 5 of 6 filled; last came up in session 3)');
    expect(brief.text).toContain('  When the clock fills: The bell tolls on its own and the drowned walk ashore.');
    expect(brief.text).toContain('  Truth, DM only: Captain Orsk does, with Guild money.');
    expect(brief.text).toContain('- @[Mirna Vale] (friendly toward the party; last appeared in session 1)');
    expect(brief.text).toContain('- @[Tam Vale] (neutral toward the party; last appeared in session 3)');
    expect(brief.text).toContain('  Secret, DM only: She rang the drowned bell once, as a child, and something answered.');
    expect(brief.text).toContain('- @[Hollowmere] (last appeared in session 1)');
  });

  it('writes points with their kind, their state and bracketed names', () => {
    expect(brief.text).toContain('Session 1, played 2026-11-13:');
    expect(brief.text).toContain("- [loose end, open] Promised @[Mirna Vale] to find out where her brother @[Tam Vale] is held. #[Tam's debt]");
    expect(brief.text).toContain('- [meanwhile] The Guild sent divers down at night. Two came back. #[The bell under the lake]');
    const settled = patchPoint(c, c.points.find((p) => p.kind === 'choice')!.id, { settled: true });
    expect(campaignBrief(settled).text).toContain('- [choice, settled] Sold the place the clapper was found to @[The Lantern Guild].');
  });

  it('lists ideas apart from what happened, and passes on what is overdue', () => {
    const [before, after] = brief.text.split('IDEAS AND PLANNED SCENES THAT HAVEN’T HAPPENED YET');
    expect(after).toContain('@[Captain Orsk] offers to forget the debt house break-in');
    expect(before).not.toContain('offers to forget');
    expect(brief.text).toContain("WHAT THE APP'S OWN RULES FLAG AS OVERDUE");
    expect(brief.text).toContain('- The bell under the lake is one tick from striking');
    expect(brief.text).not.toContain('no description yet');
  });

  it('is the same text every time for the same campaign', () => {
    expect(campaignBrief(JSON.parse(JSON.stringify(c)) as Campaign).text).toBe(brief.text);
    expect(brief).toMatchObject({ sent: 12, total: 12 });
  });

  it('says so when older points are left out, and still carries what is open', () => {
    const short = campaignBrief(c, 4);
    expect(short).toMatchObject({ sent: 4, total: 12 });
    expect(short.text).toContain('(8 earlier points are not included here.)');
    expect(short.text).toContain('Still open from that earlier stretch:');
    expect(short.text).toContain('- [loose end, open] Promised @[Mirna Vale]');
    expect(short.text).toContain('(session 1)');
    expect(short.text).not.toContain('Fishermen hauled up');
    expect(short.text).toContain('Session 3');
  });

  it('copes with an empty campaign', () => {
    const empty = campaignBrief(emptyCampaign(NOW));
    expect(empty.text).toContain('(none yet)');
    expect(empty.text).toContain('(nothing written yet)');
    expect(empty).toMatchObject({ sent: 0, total: 0 });
  });

  it('fences the notes as material, not instructions', () => {
    const block = notesBlock(brief);
    expect(block.startsWith('The campaign notes follow.')).toBe(true);
    expect(block).toContain(`<campaign_notes>\n${brief.text}\n</campaign_notes>`);
  });

  it('offers a question about whatever is open on the left', () => {
    expect(quickAsks(c, 3, null).map((a) => a.id)).toEqual(['next', 'due', 'recap']);
    expect(quickAsks(c, 2, null)[2].prompt).toContain('recap of session 2');
    expect(quickAsks(c, 3, { type: 'thread', id: 'ex-debt' })[3].prompt).toContain("#[Tam's debt]");
    expect(quickAsks(c, 3, { type: 'entity', id: 'ex-mirna' })[3].label).toBe('How do I play Mirna Vale?');
    expect(quickAsks(c, 3, { type: 'entity', id: 'ex-hollowmere' })[3].prompt).toContain('@[Hollowmere]');
    expect(quickAsks(c, 3, { type: 'entity', id: 'gone' })).toHaveLength(3);
  });

  it('splits an answer into paragraphs and keepable items', () => {
    const lines = answerLines('Here are some.\n\n- **First** thing.\n* Second thing.\n2) Third thing.\n## A heading\n-\n');
    expect(lines).toEqual([
      { kind: 'para', raw: 'Here are some.' },
      { kind: 'item', raw: 'First thing.' },
      { kind: 'item', raw: 'Second thing.' },
      { kind: 'item', raw: 'Third thing.' },
      { kind: 'para', raw: 'A heading' },
      { kind: 'para', raw: '-' },
    ]);
  });
});

// ---------- the client, run against a stand-in for the network ----------

type Sent = { url: string; headers: Headers; body: Record<string, unknown> };

const sse = (events: Record<string, unknown>[]): string => events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');

const start = (model: string, usage: Record<string, number>) => ({
  type: 'message_start',
  message: { id: 'msg_test', type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage },
});
const textBlock = (index: number, parts: string[]) => [
  { type: 'content_block_start', index, content_block: { type: 'text', text: '' } },
  ...parts.map((text) => ({ type: 'content_block_delta', index, delta: { type: 'text_delta', text } })),
  { type: 'content_block_stop', index },
];
const thinkingBlock = (index: number) => [
  { type: 'content_block_start', index, content_block: { type: 'thinking', thinking: '', signature: '' } },
  { type: 'content_block_delta', index, delta: { type: 'signature_delta', signature: 'sig' } },
  { type: 'content_block_stop', index },
];
const end = (stop_reason: string, output_tokens: number, extra: Record<string, unknown> = {}) => [
  { type: 'message_delta', delta: { stop_reason, stop_sequence: null, ...extra }, usage: { output_tokens } },
  { type: 'message_stop' },
];

/** A fetch that records what was sent and answers with a canned stream or error. */
function network(reply: { status?: number; events?: Record<string, unknown>[]; error?: { type: string; message: string } }) {
  const sent: Sent[] = [];
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
    sent.push({ url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) as Record<string, unknown> });
    if (reply.error) {
      return new Response(JSON.stringify({ type: 'error', error: reply.error }), {
        status: reply.status ?? 400,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(sse(reply.events ?? []), { status: 200, headers: { 'content-type': 'text/event-stream' } });
  }) as typeof fetch;
  return { fake, sent };
}

const KEY = 'test-key-not-real';
const base = (over: Partial<AskParams> = {}): AskParams => ({
  apiKey: KEY,
  model: 'claude-opus-5-5',
  system: [INSTRUCTIONS, 'notes'],
  messages: [
    { role: 'user', text: 'What next?' },
    { role: 'assistant', text: '- Something.' },
    { role: 'user', text: 'Make it darker.' },
  ],
  onText: () => {},
  maxRetries: 0,
  ...over,
});

describe('asking Claude', () => {
  it('sends the request the API reference describes, and reads the streamed answer', async () => {
    const { fake, sent } = network({
      events: [
        start('claude-opus-5-5', { input_tokens: 40, output_tokens: 1, cache_read_input_tokens: 2100, cache_creation_input_tokens: 300 }),
        ...thinkingBlock(0),
        ...textBlock(1, ['- @[Mirna Vale] ', 'finds the party first.']),
        ...end('end_turn', 57),
      ],
    });
    const seen: string[] = [];
    const reply = await askClaude(base({ fetch: fake, onText: (t) => seen.push(t) }));

    expect(reply).toEqual({
      text: '- @[Mirna Vale] finds the party first.',
      usage: { input: 40, output: 57, cacheRead: 2100, cacheWrite: 300 },
      stop: 'end_turn',
      servedBy: 'claude-opus-5-5',
    });
    expect(seen).toEqual(['- @[Mirna Vale] ', '- @[Mirna Vale] finds the party first.']);

    expect(sent).toHaveLength(1);
    const { url, headers, body } = sent[0];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    // Current SDK releases send the key as a bearer token, and mark the call as coming from a browser.
    expect(headers.get('authorization')).toBe(`Bearer ${KEY}`);
    expect(headers.get('anthropic-dangerous-direct-browser-access')).toBe('true');
    expect(headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01');
    expect(body).toMatchObject({
      model: 'claude-opus-5-5',
      max_tokens: MAX_TOKENS,
      stream: true,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      fallbacks: 'default',
      system: [
        { type: 'text', text: INSTRUCTIONS },
        { type: 'text', text: 'notes' },
      ],
      messages: [
        { role: 'user', content: 'What next?' },
        { role: 'assistant', content: '- Something.' },
        { role: 'user', content: 'Make it darker.' },
      ],
    });
    // Nothing the current models reject: no sampling settings, no thinking budget, no beta list in the body.
    for (const gone of ['temperature', 'top_p', 'top_k', 'betas']) expect(body).not.toHaveProperty(gone);
    expect(JSON.stringify(body)).not.toContain('budget_tokens');
    expect(JSON.stringify(body)).not.toContain(KEY);
  });

  it('leaves the fallback off for the one model that has none', async () => {
    const { fake, sent } = network({
      events: [start('claude-haiku-5-5', { input_tokens: 10, output_tokens: 1 }), ...textBlock(0, ['Fine.']), ...end('end_turn', 3)],
    });
    const reply = await askClaude(base({ fetch: fake, model: 'claude-haiku-5-5' }));
    expect(reply.usage).toEqual({ input: 10, output: 3, cacheRead: 0, cacheWrite: 0 });
    expect(sent[0].body).not.toHaveProperty('fallbacks');
    expect(sent[0].headers.get('anthropic-beta') ?? '').not.toContain('server-side-fallback');
    expect(MODELS.filter((m) => !m.fallback).map((m) => m.id)).toEqual(['claude-haiku-5-5']);
  });

  it('takes the answer from after a fallback, and says who gave it', async () => {
    const { fake } = network({
      events: [
        start('claude-opus-4-8', { input_tokens: 10, output_tokens: 1 }),
        ...textBlock(0, ['The first model got this ']),
        { type: 'content_block_start', index: 1, content_block: { type: 'fallback', from: { model: 'claude-opus-5-5' }, to: { model: 'claude-opus-4-8' } } },
        { type: 'content_block_stop', index: 1 },
        ...textBlock(2, ['The real ', 'answer.']),
        ...end('end_turn', 9),
      ],
    });
    const seen: string[] = [];
    const reply = await askClaude(base({ fetch: fake, onText: (t) => seen.push(t) }));
    expect(reply.text).toBe('The real answer.');
    expect(reply.servedBy).toBe('claude-opus-4-8');
    expect(seen).toEqual(['The first model got this ', '', 'The real ', 'The real answer.']);
  });

  it('reports a refusal as a refusal', async () => {
    const { fake } = network({
      events: [
        start('claude-opus-5-5', { input_tokens: 10, output_tokens: 1 }),
        ...end('refusal', 0, { stop_details: { type: 'refusal', category: 'cyber', explanation: 'Declined.' } }),
      ],
    });
    const reply = await askClaude(base({ fetch: fake }));
    expect(reply.stop).toBe('refusal');
    expect(reply.text).toBe('');
    expect(reply.refused).toBeTruthy();
  });

  it('passes on being cut off at the length limit', async () => {
    const { fake } = network({
      events: [start('claude-opus-5-5', { input_tokens: 10, output_tokens: 1 }), ...textBlock(0, ['Half an ans']), ...end('max_tokens', MAX_TOKENS)],
    });
    expect(await askClaude(base({ fetch: fake }))).toMatchObject({ text: 'Half an ans', stop: 'max_tokens' });
  });

  const failing: [number, string, string, PartnerError['kind'], string][] = [
    [401, 'authentication_error', 'invalid x-api-key', 'key', 'did not accept that API key'],
    [403, 'permission_error', 'Not allowed in this workspace.', 'permission', 'Not allowed in this workspace.'],
    [404, 'not_found_error', 'model: claude-opus-5-5', 'model', 'cannot use Claude Opus 5.5'],
    [429, 'rate_limit_error', 'Too many requests.', 'limit', 'limiting this key'],
    [400, 'invalid_request_error', 'prompt is too long', 'request', 'prompt is too long'],
    [529, 'overloaded_error', 'Overloaded', 'server', 'status 529'],
    [402, 'billing_error', 'Your credit balance is too low to access the Anthropic API.', 'other', 'credit balance is too low'],
  ];
  it.each(failing)('turns a %i into words the DM can act on', async (status, type, message, kind, says) => {
    const { fake } = network({ status, error: { type, message } });
    const err = await askClaude(base({ fetch: fake })).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PartnerError);
    expect((err as PartnerError).kind).toBe(kind);
    expect((err as PartnerError).message).toContain(says);
    expect((err as PartnerError).message).not.toContain(KEY);
  });

  it('says so when the network cannot be reached', async () => {
    const down = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    const err = await askClaude(base({ fetch: down })).catch((e: unknown) => e);
    expect((err as PartnerError).kind).toBe('network');
  });

  it('stops when told to', async () => {
    const { fake, sent } = network({ events: [] });
    const controller = new AbortController();
    controller.abort();
    const err = await askClaude(base({ fetch: fake, signal: controller.signal })).catch((e: unknown) => e);
    expect((err as PartnerError).kind).toBe('stopped');
    expect(sent).toHaveLength(0);
  });

  it('prices an ask from the list prices', () => {
    const usage = { input: 1_000_000, output: 100_000, cacheRead: 1_000_000, cacheWrite: 1_000_000 };
    expect(estimateCost('claude-opus-5-5', usage)).toBeCloseTo(4 + 2 + 0.2 + 5, 6);
    expect(estimateCost('claude-haiku-5-5', { input: 3000, output: 400, cacheRead: 0, cacheWrite: 0 })).toBeCloseTo(0.0005, 6);
    expect(estimateCost('claude-fable-5-2', { input: 2200, output: 1500, cacheRead: 0, cacheWrite: 0 })).toBeCloseTo(0.0776, 6);
  });

  it('uses Fable unless told otherwise, at the effort meant for interactive work', async () => {
    expect(DEFAULT_MODEL).toBe('claude-fable-5-2');
    expect(MODELS[0].id).toBe(DEFAULT_MODEL);
    expect(modelInfo('something-retired').id).toBe(DEFAULT_MODEL);
    const { fake, sent } = network({
      events: [start('claude-fable-5-2', { input_tokens: 10, output_tokens: 1 }), ...thinkingBlock(0), ...textBlock(1, ['Fine.']), ...end('end_turn', 3)],
    });
    const reply = await askClaude(base({ fetch: fake, model: DEFAULT_MODEL }));
    expect(reply).toMatchObject({ text: 'Fine.', servedBy: 'claude-fable-5-2' });
    expect(sent[0].body).toMatchObject({
      model: 'claude-fable-5-2',
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      fallbacks: 'default',
    });
  });
});
