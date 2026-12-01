import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../engine/rng';
import { addPoint, happened, readCampaign } from './campaign';
import { freshNames, personName, signName } from './names';
import { addNpc, addPlace, carryOver, endNight, offScriptAsk, readNpc, readPlace, sceneCast, tonight } from './night';
import type { Campaign, Point } from './types';

const FERRY = {
  name: 'Last Ferry',
  session: 1,
  sessions: [{ n: 1, started: 1 }],
  threads: [{ id: 'bell', title: 'The Drowned Bell', truth: '', open: true, clock: 6, filled: 0, strikes: 'It rings.', since: 1 }],
  entities: [
    { id: 'mirna', name: 'Mirna Vale', kind: 'person', blurb: 'Ferrywoman.', wants: 'Her brother back', secret: 'She rang the bell.', stance: 'friendly', gone: false, since: 1 },
    { id: 'pier', name: 'Old Pier', kind: 'place', blurb: '', wants: '', secret: '', stance: 'neutral', gone: false, since: 1 },
  ],
  points: [
    { id: 's1', session: 1, at: 1, kind: 'idea', text: 'On the ferry with @{mirna}, something bumps the hull. #{bell}', threads: ['bell'], cast: ['mirna'], plan: { session: 1, kind: 'explore', readAloud: 'Fog.' } },
    { id: 's2', session: 1, at: 2, kind: 'idea', text: 'Smugglers at @{pier}.', threads: [], cast: ['pier'], plan: { session: 1, kind: 'fight', readAloud: '', fight: { level: 1, groups: [{ monsterId: 'bandit', count: 3 }] } } },
    { id: 's3', session: 1, at: 3, kind: 'idea', text: 'Mirna asks for help.', threads: [], cast: [], plan: { session: 1, kind: 'talk', readAloud: '' } },
    { id: 's4', session: 1, at: 4, kind: 'idea', text: 'Across the water.', threads: [], cast: [], plan: { session: 2, kind: 'explore', readAloud: '' } },
    { id: 'i1', session: 1, at: 5, kind: 'idea', text: 'A loose idea, not planned.', threads: [], cast: [] },
  ],
  plan: {
    title: 'Last Ferry',
    pitch: 'You need to cross the lake tonight.',
    overview: '',
    tone: 'Spooky mystery',
    startLevel: 1,
    endLevel: 2,
    acts: [],
    sessions: [
      { n: 1, act: 1, title: 'The Crossing', summary: 'They arrive.', level: 1 },
      { n: 2, act: 1, title: 'Across', summary: 'They cross.', level: 1 },
    ],
    made: 1,
  },
};

const campaign = (): Campaign => readCampaign(JSON.parse(JSON.stringify(FERRY))) as Campaign;
const ids = (ps: Point[]) => ps.map((p) => p.id);

describe('tonight', () => {
  it('lays out the session being played: its plan entry, its scenes in order, and the pitch before anything’s written', () => {
    const t = tonight(campaign());
    expect(t).toMatchObject({ session: 1, title: 'The Crossing', summary: 'They arrive.', level: 1, pitch: 'You need to cross the lake tonight.', last: null });
    expect(ids(t.scenes)).toEqual(['s1', 's2', 's3']);
    expect(t.written).toEqual([]);
  });

  it('moves a played scene out of the list and into what was written tonight', () => {
    const c = happened(campaign(), 's1');
    const t = tonight(c);
    expect(ids(t.scenes)).toEqual(['s2', 's3']);
    expect(ids(t.written)).toEqual(['s1']);
    expect(t.pitch).toBe('');
  });

  it('names who and what a scene involves', () => {
    const c = campaign();
    const { entities, threads } = sceneCast(c.points[0], c);
    expect(entities.map((e) => e.name)).toEqual(['Mirna Vale']);
    expect(threads.map((t) => t.title)).toEqual(['The Drowned Bell']);
  });

  it('reminds you what happened last time once you’re past the first session', () => {
    const c = endNight(addPoint(campaign(), 'They met @Mirna Vale on the ferry.'), true);
    const t = tonight(c);
    expect(t.session).toBe(2);
    expect(t.last?.happened).toEqual(['They met Mirna Vale on the ferry.']);
    expect(t.title).toBe('Across');
  });
});

describe('ending the night', () => {
  it('won’t end a session with nothing written in it', () => {
    const c = campaign();
    expect(endNight(c, true)).toBe(c);
  });

  it('moves the scenes nobody got to into the next session, if asked', () => {
    const played = happened(campaign(), 's1');
    const carried = endNight(played, true, 99);
    expect(carried.session).toBe(2);
    expect(ids(tonight(carried).scenes)).toEqual(['s2', 's3', 's4']);
    const left = endNight(played, false, 99);
    expect(ids(tonight(left).scenes)).toEqual(['s4']);
  });

  it('only moves this session’s scenes', () => {
    const c = carryOver(campaign());
    expect(c.points.find((p) => p.id === 's4')?.plan?.session).toBe(2);
    expect(c.points.find((p) => p.id === 'i1')?.plan).toBeUndefined();
  });
});

describe('making things up at the table', () => {
  it('reads a person back from the model, and puts them in the cast', () => {
    const npc = readNpc(
      JSON.stringify({ name: '@[Hobb Reed]', look: 'A boy with a bucket.', voice: 'Talks too fast.', wants: 'A coin', secret: 'Saw the smugglers.', line: 'You lot lost?' }),
    );
    expect(npc?.name).toBe('Hobb Reed');
    const c = addNpc(campaign(), npc!);
    const hobb = c.entities.find((e) => e.name === 'Hobb Reed');
    expect(hobb).toMatchObject({ kind: 'person', blurb: 'A boy with a bucket. Talks too fast.', wants: 'A coin', secret: 'Saw the smugglers.' });
    // a second time does nothing: there's already a Hobb Reed
    expect(addNpc(c, npc!)).toBe(c);
  });

  it('reads a place back, and puts it with the places', () => {
    const place = readPlace(JSON.stringify({ name: 'The Salt House', first: 'Steam and noise.', who: 'Fishermen.', trouble: 'A fight over a debt.' }));
    const c = addPlace(campaign(), place!);
    expect(c.entities.find((e) => e.name === 'The Salt House')).toMatchObject({ kind: 'place', blurb: 'Steam and noise. Fishermen.', secret: 'A fight over a debt.' });
  });

  it('turns away answers that aren’t what was asked for', () => {
    for (const bad of ['not json', '[]', '{}', '{"name":""}']) {
      expect(readNpc(bad)).toBeNull();
      expect(readPlace(bad)).toBeNull();
    }
  });

  it('tells the model the players are waiting, and which scene they were in, with names it can use', () => {
    const c = campaign();
    const ask = offScriptAsk('person', c.points[0], c);
    expect(ask.schema).toBeDefined();
    expect(ask.prompt).toContain('players are waiting');
    expect(ask.prompt).toContain('@[Mirna Vale]');
    expect(ask.prompt).toContain('#[The Drowned Bell]');
    expect(ask.prompt).not.toContain('@{');
    expect(offScriptAsk('next', null, c).prompt).toContain('no scene planned');
    const q = offScriptAsk('ask', null, c, '  bribe the guard ');
    expect(q.label).toBe('bribe the guard');
    expect(q.prompt).toContain('bribe the guard');
    expect(q.schema).toBeUndefined();
  });
});

describe('names on the spot', () => {
  it('gives different names, none already in the campaign', () => {
    const rng = mulberry32(7);
    const names = freshNames(personName, 5, ['Mirna Vale'], rng);
    expect(names).toHaveLength(5);
    expect(new Set(names.map((n) => n.split(' ')[0])).size).toBe(5);
    expect(names).not.toContain('Mirna Vale');
    const signs = freshNames(signName, 3, [], rng);
    expect(signs).toHaveLength(3);
    expect(signs.every((s) => s.startsWith('The '))).toBe(true);
  });
});
