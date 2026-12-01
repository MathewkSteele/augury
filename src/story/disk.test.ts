import { beforeEach, describe, expect, it } from 'vitest';
import { addPoint, emptyCampaign } from './campaign';
import { createAutosave, useDisk, type AutosaveSource } from './disk';
import type { Campaign } from './types';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A stand-in for the app's server: records what's posted, answers the list with what it's told. */
function server(opts: { list?: unknown; down?: boolean; failSaves?: number } = {}) {
  const posts: { body: { campaign: Campaign }; headers: Record<string, string> }[] = [];
  let fails = opts.failSaves ?? 0;
  const f = (async (url: string, init?: RequestInit) => {
    if (opts.down) throw new TypeError('Failed to fetch');
    if (!init?.method) {
      if (opts.list === 404) return new Response('Not found.', { status: 404 });
      return Response.json(opts.list ?? { folder: 'C:\\Docs\\Augury', campaigns: [] });
    }
    if (fails-- > 0) return Response.json({ error: 'The disk is full.' }, { status: 500 });
    const body = JSON.parse(String(init.body));
    posts.push({ body, headers: init.headers as Record<string, string> });
    return Response.json({ file: `${body.campaign.name}.json`, name: body.campaign.name, points: body.campaign.points.length, saved: 42 });
  }) as typeof fetch;
  return { f, posts };
}

/** A campaign that changes when told to, like the story store. */
function source(start: Campaign) {
  let c = start;
  const listeners = new Set<() => void>();
  const src: AutosaveSource = {
    campaign: () => c,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return {
    src,
    change: (next: Campaign) => {
      c = next;
      listeners.forEach((fn) => fn());
    },
  };
}

const named = (name: string) => addPoint({ ...emptyCampaign(1), name }, 'The ferry is late.');

beforeEach(() => useDisk.setState({ folder: null, campaigns: [], file: '', saved: 0, error: '' }));

describe('saving the campaign to disk', () => {
  it('writes a campaign that isn’t on disk yet as soon as the app starts', async () => {
    const { f, posts } = server();
    const stop = createAutosave(source(named('Hollowmere')).src, { fetch: f, delay: 5 });
    await wait(40);
    stop();
    expect(posts).toHaveLength(1);
    expect(posts[0].headers['x-augury']).toBe('1');
    expect(useDisk.getState()).toMatchObject({ folder: 'C:\\Docs\\Augury', file: 'Hollowmere.json', saved: 42, error: '' });
  });

  it('writes once after a burst of changes, with the last of them', async () => {
    const { f, posts } = server({ list: { folder: 'D', campaigns: [{ file: 'Hollowmere.json', name: 'Hollowmere', points: 1, saved: 1 }] } });
    const s = source(named('Hollowmere'));
    const stop = createAutosave(s.src, { fetch: f, delay: 20 });
    await wait(10);
    expect(posts).toHaveLength(0); // already on disk, unchanged
    let c = s.src.campaign();
    for (const text of ['One.', 'Two.', 'Three.']) {
      c = addPoint(c, text);
      s.change(c);
    }
    await wait(60);
    stop();
    expect(posts).toHaveLength(1);
    expect(posts[0].body.campaign.points).toHaveLength(4);
  });

  it('never writes a campaign with nothing in it', async () => {
    const { f, posts } = server();
    const s = source(emptyCampaign(1));
    const stop = createAutosave(s.src, { fetch: f, delay: 5 });
    s.change({ ...emptyCampaign(1), name: 'Hollowmere' });
    await wait(40);
    stop();
    expect(posts).toHaveLength(0);
  });

  it('keeps the list of saved campaigns up to date as it saves', async () => {
    const { f } = server({ list: { folder: 'D', campaigns: [{ file: 'Other.json', name: 'Other', points: 9, saved: 1 }] } });
    const stop = createAutosave(source(named('Hollowmere')).src, { fetch: f, delay: 5 });
    await wait(40);
    stop();
    expect(useDisk.getState().campaigns.map((c) => c.name)).toEqual(['Hollowmere', 'Other']);
  });

  it('says why a save failed, and tries again', async () => {
    const { f, posts } = server({ failSaves: 1 });
    const stop = createAutosave(source(named('Hollowmere')).src, { fetch: f, delay: 5, retry: 30 });
    await wait(20);
    expect(useDisk.getState().error).toBe('The disk is full.');
    await wait(60);
    stop();
    expect(posts).toHaveLength(1);
    expect(useDisk.getState().error).toBe('');
  });

  it('does nothing when there’s no server to save through, as under an older build', async () => {
    for (const opts of [{ list: 404 }, { down: true }]) {
      useDisk.setState({ folder: null });
      const { f, posts } = server(opts);
      const s = source(named('Hollowmere'));
      const stop = createAutosave(s.src, { fetch: f, delay: 5 });
      s.change(addPoint(s.src.campaign(), 'More.'));
      await wait(40);
      stop();
      expect(posts).toHaveLength(0);
      expect(useDisk.getState().folder).toBe(false);
    }
  });
});
