import { describe, expect, it } from 'vitest';
import { bendMessage, bendSystem } from './ai/bender';
import { applyBend, bendReview, canBend, readBend } from './bend';
import { addPoint, happened, readCampaign } from './campaign';
import { endNight } from './night';
import type { Campaign } from './types';

const FERRY = {
  name: 'Last Ferry',
  session: 1,
  sessions: [{ n: 1, started: 1 }],
  threads: [
    { id: 'bell', title: 'The Drowned Bell', truth: 'Something sleeps.', open: true, clock: 6, filled: 1, strikes: 'It wakes.', since: 1 },
    { id: 'debt', title: "Tam's debt", truth: '', open: true, clock: 4, filled: 0, strikes: 'Tam is shipped south.', since: 1 },
  ],
  entities: [
    { id: 'mirna', name: 'Mirna Vale', kind: 'person', blurb: 'Ferrywoman.', wants: 'Her brother back', secret: '', stance: 'friendly', gone: false, since: 1 },
    { id: 'orsk', name: 'Captain Orsk', kind: 'person', blurb: 'Toll captain.', wants: 'Quiet', secret: 'Takes bribes.', stance: 'wary', gone: false, since: 1 },
  ],
  points: [
    { id: 's1', session: 1, at: 1, kind: 'idea', text: 'On the ferry with @{mirna}.', threads: ['bell'], cast: ['mirna'], plan: { session: 1, kind: 'explore', readAloud: 'Fog.' } },
    { id: 's2', session: 1, at: 2, kind: 'idea', text: 'Smugglers at the pier.', threads: [], cast: [], plan: { session: 1, kind: 'fight', readAloud: '' } },
    { id: 's3', session: 1, at: 3, kind: 'idea', text: '@{orsk} at the toll house.', threads: [], cast: ['orsk'], plan: { session: 2, kind: 'talk', readAloud: '' } },
    { id: 's4', session: 1, at: 4, kind: 'idea', text: 'The tower.', threads: [], cast: [], plan: { session: 3, kind: 'explore', readAloud: '' } },
    { id: 'mine', session: 1, at: 5, kind: 'idea', text: 'My own idea, not from the plan.', threads: [], cast: [] },
  ],
  plan: {
    title: 'Last Ferry',
    pitch: 'Cross the lake.',
    overview: 'The old overview.',
    tone: 'Spooky mystery',
    startLevel: 1,
    endLevel: 2,
    acts: [{ title: 'The town', summary: '' }],
    sessions: [
      { n: 1, act: 1, title: 'The Crossing', summary: 'They arrive.', level: 1 },
      { n: 2, act: 1, title: 'The Toll House', summary: 'Orsk.', level: 1 },
      { n: 3, act: 1, title: 'The Tower', summary: 'The tower.', level: 2 },
    ],
    made: 1,
  },
};

/** Session 1 played: the ferry scene happened, Orsk was killed, and the night ended. */
function played(): Campaign {
  let c = readCampaign(JSON.parse(JSON.stringify(FERRY))) as Campaign;
  c = happened(c, 's1', 10);
  c = addPoint(c, 'The party killed @Captain Orsk on the pier.', 'beat', 11);
  return endNight(c, true, 20);
}

const findMonster = (name: string) => (name.toLowerCase() === 'zombie' ? 'zombie' : null);

const CLAUDE = {
  changes: [{ what: 'Orsk is gone, so his sergeant takes over the toll house.', why: 'The party killed Orsk on the pier.' }],
  overview: 'The new overview.',
  threads: [
    { title: "Tam's debt", truth: 'The Guild is moving Tam sooner.', clock: 4, strikes: 'Tam is shipped south.', advance: 2, open: true },
    { title: 'Who killed the captain?', truth: 'The garrison wants answers.', clock: 4, strikes: 'The garrison arrests the party.', advance: 0, open: true },
  ],
  cast: [
    { name: 'Captain Orsk', kind: 'person', blurb: 'Toll captain.', wants: 'Quiet', secret: 'Takes bribes.', stance: 'hostile', gone: true },
    { name: 'Sergeant Pell', kind: 'person', blurb: 'Orsk’s sergeant, now in charge.', wants: 'Whoever killed Orsk', secret: '', stance: 'wary', gone: false },
  ],
  sessions: [
    {
      number: 2,
      act: 1,
      title: 'A Dead Captain',
      summary: 'The garrison wants answers.',
      level: 1,
      scenes: [
        { kind: 'talk', text: '@[Sergeant Pell] questions the party about @[Captain Orsk].', readAloud: '', monsters: [] },
        { kind: 'fight', text: 'Drowned come up the pier.', readAloud: '', monsters: [{ name: 'Zombie', count: 2 }, { name: 'Kraken', count: 1 }] },
      ],
    },
  ],
};

describe('bending the plan', () => {
  it('is only offered once something has happened and there are sessions still to come', () => {
    expect(canBend(readCampaign(JSON.parse(JSON.stringify(FERRY))) as Campaign)).toBe(false);
    expect(canBend(played())).toBe(true);
  });

  it('reads what Claude sent, leaving out monsters Augury doesn’t have', () => {
    const d = readBend(CLAUDE, findMonster);
    if (typeof d === 'string') throw new Error(d);
    expect(d.sessions[0].scenes[1].groups).toEqual([{ monsterId: 'zombie', count: 2 }]);
    expect(d.unknownMonsters).toEqual(['Kraken']);
    expect(d.cast.find((e) => e.name === 'Captain Orsk')?.gone).toBe(true);
    expect(readBend({ ...CLAUDE, sessions: [] }, findMonster)).toMatch(/without any sessions/);
  });

  it('shows every change, worked out from the campaign, and flags a scene that uses someone who’s gone', () => {
    const c = played();
    const d = readBend(CLAUDE, findMonster);
    if (typeof d === 'string') throw new Error(d);
    const r = bendReview(c, d);
    expect(r.base).toBe(2);
    expect(r.sessions).toEqual([{ n: 2, title: 'A Dead Captain', summary: 'The garrison wants answers.', level: 1, scenes: 2, fights: 1, was: 'The Toll House' }]);
    expect(r.dropped).toEqual([{ n: 3, title: 'The Tower' }]);
    expect(r.cast.find((e) => e.name === 'Captain Orsk')).toMatchObject({ change: 'gone', fields: [{ label: 'Toward the party', from: 'wary', to: 'hostile' }] });
    expect(r.cast.find((e) => e.name === 'Sergeant Pell')?.change).toBe('new');
    expect(r.threads.find((t) => t.title === "Tam's debt")?.fields).toContainEqual({ label: 'Clock', from: '0 of 4', to: '2 of 4' });
    expect(r.threads.find((t) => t.title === 'Who killed the captain?')?.change).toBe('new');
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain('Captain Orsk');
    // the ferry scene happened; the unplayed fight and the plan's later scenes are what get replaced
    expect(r.scenesBefore).toBe(3);
  });

  it('keeps what happened and the DM’s own ideas, and replaces the planned scenes still to come', () => {
    const c = played();
    const d = readBend(CLAUDE, findMonster);
    if (typeof d === 'string') throw new Error(d);
    let n = 0;
    const next = applyBend(c, d, 99, () => `x${n++}`);
    expect(next.points.find((p) => p.id === 's1')?.kind).toBe('beat');
    expect(next.points.some((p) => p.id === 'mine')).toBe(true);
    expect(next.points.some((p) => ['s2', 's3', 's4'].includes(p.id))).toBe(false);
    const planned = next.points.filter((p) => p.kind === 'idea' && p.plan);
    expect(planned.map((p) => p.plan?.session)).toEqual([2, 2]);
    expect(planned[1].plan?.fight).toEqual({ level: 1, groups: [{ monsterId: 'zombie', count: 2 }] });
    expect(next.plan?.sessions.map((s) => `${s.n} ${s.title}`)).toEqual(['1 The Crossing', '2 A Dead Captain']);
    expect(next.plan).toMatchObject({ overview: 'The new overview.', pitch: 'Cross the lake.', bent: { at: 99, after: 1 } });
    expect(next.entities.find((e) => e.name === 'Captain Orsk')).toMatchObject({ gone: true, stance: 'hostile' });
    expect(next.entities.find((e) => e.name === 'Sergeant Pell')).toMatchObject({ wants: 'Whoever killed Orsk', gone: false });
    expect(next.threads.find((t) => t.title === "Tam's debt")).toMatchObject({ filled: 2, clock: 4, truth: 'The Guild is moving Tam sooner.' });
    expect(next.threads.find((t) => t.title === 'Who killed the captain?')).toMatchObject({ clock: 4, filled: 0, open: true });
  });

  it('never brings back someone who’s out of the story, and never overfills a clock', () => {
    const c = played();
    const dead = { ...c, entities: c.entities.map((e) => (e.name === 'Captain Orsk' ? { ...e, gone: true } : e)), threads: c.threads.map((t) => (t.id === 'debt' ? { ...t, filled: 3 } : t)) };
    const d = readBend({ ...CLAUDE, cast: [{ ...CLAUDE.cast[0], gone: false }] }, findMonster);
    if (typeof d === 'string') throw new Error(d);
    const next = applyBend(dead, d, 99);
    expect(next.entities.find((e) => e.name === 'Captain Orsk')?.gone).toBe(true);
    expect(next.threads.find((t) => t.id === 'debt')?.filled).toBe(4);
  });

  it('leaves tonight’s scenes alone when it’s bent in the middle of a session', () => {
    const mid = happened(readCampaign(JSON.parse(JSON.stringify(FERRY))) as Campaign, 's1', 10);
    const d = readBend(CLAUDE, findMonster);
    if (typeof d === 'string') throw new Error(d);
    expect(bendReview(mid, d).base).toBe(2);
    const next = applyBend(mid, d, 99);
    // the smugglers scene is still waiting tonight; the plan's later scenes are replaced
    expect(next.points.some((p) => p.id === 's2')).toBe(true);
    expect(next.points.some((p) => p.id === 's3' || p.id === 's4')).toBe(false);
  });
});

describe('what Claude is asked', () => {
  it('says what has been played, where to start, how many players and their level, and the DM’s note', () => {
    const msg = bendMessage(played(), { note: 'They think the sergeant did it.', players: 3 });
    expect(msg).toContain('Sessions 1 to 1 have been played.');
    expect(msg).toContain('Plan sessions 2 to about 3, numbering them from 2.');
    expect(msg).toContain('3 players. The characters are level 1 going into session 2.');
    expect(msg).toContain('The DM says, in their own words: They think the sergeant did it.');
    expect(msg).toContain('The party killed @[Captain Orsk] on the pier.');
    expect(msg).toContain('Zombie (CR 1/4)');
  });

  it('tells Claude to keep the dead dead and make ignored threads worse, in the plain voice', () => {
    const sys = bendSystem(true);
    expect(sys).toContain('stays out');
    expect(sys).toContain('A thread the players ignored gets worse');
    expect(sys).toContain('This DM is new');
    expect(sys).toContain('No slogans');
  });
});
