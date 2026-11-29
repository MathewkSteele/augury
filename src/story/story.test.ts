import { describe, expect, it } from 'vitest';
import {
  addEntity,
  addPoint,
  addThread,
  canStartSession,
  editPoint,
  emptyCampaign,
  lastSeen,
  patchEntity,
  patchPoint,
  patchThread,
  readCampaign,
  removeEntity,
  removeThread,
  startSession,
  tickThread,
} from './campaign';
import { exampleCampaign } from './example';
import { fightLine } from './fight';
import { twist, whatNext } from './next';
import { recap, recapSession, recapText, toMarkdown } from './recap';
import { complete, completionAt, link, plain, stripMarks, toRaw } from './text';
import type { Campaign } from './types';

const counter = (): (() => string) => {
  let n = 0;
  return () => `id${n++}`;
};

const NOW = Date.UTC(2026, 10, 28);

/** mulberry32: small, and well spread even for neighbouring seeds */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

describe('typing a point', () => {
  it('creates the people and threads it names for the first time', () => {
    const c = addPoint(emptyCampaign(NOW), 'The party spared @grik at the mill. #[The Black Hand]', 'beat', NOW, counter());
    expect(c.entities.map((e) => e.name)).toEqual(['Grik']);
    expect(c.threads.map((t) => t.title)).toEqual(['The Black Hand']);
    const p = c.points[0];
    expect(p.cast).toEqual([c.entities[0].id]);
    expect(p.threads).toEqual([c.threads[0].id]);
    expect(plain(p.text, c)).toBe('The party spared Grik at the mill.');
  });

  it('reuses a known name whatever its case, and does not create a second one', () => {
    let c = addPoint(emptyCampaign(NOW), 'Met @Grik.', 'beat', NOW, counter());
    c = addPoint(c, '@GRIK lied about the toll.', 'beat', NOW);
    expect(c.entities).toHaveLength(1);
    expect(c.points[1].cast).toEqual([c.entities[0].id]);
  });

  it('reads a known name of several words without brackets', () => {
    let c = addEntity(emptyCampaign(NOW), 'Lady Ashe');
    c = addPoint(c, "Dined with @Lady Ashe's steward.", 'beat', NOW);
    expect(c.entities).toHaveLength(1);
    expect(plain(c.points[0].text, c)).toBe("Dined with Lady Ashe's steward.");
  });

  it('takes a possessive off a new one-word name', () => {
    const c = addPoint(emptyCampaign(NOW), "Found @Mirna's ferry adrift.", 'beat', NOW);
    expect(c.entities.map((e) => e.name)).toEqual(['Mirna']);
    expect(plain(c.points[0].text, c)).toBe("Found Mirna's ferry adrift.");
  });

  it('does not read an address or a mid-word mark as a mention', () => {
    const c = addPoint(emptyCampaign(NOW), 'The seal read orsk@saltgate and room#4.', 'beat', NOW);
    expect(c.entities).toHaveLength(0);
    expect(c.threads).toHaveLength(0);
  });

  it('lets a leading ? or ! set the kind', () => {
    let c = addPoint(emptyCampaign(NOW), '? Who sent the letter', 'beat', NOW);
    c = addPoint(c, '! Burned the letter unread', 'clue', NOW);
    expect(c.points.map((p) => p.kind)).toEqual(['loose', 'choice']);
    expect(c.points[0].text).toBe('Who sent the letter');
  });

  it('ignores an empty line', () => {
    const c = emptyCampaign(NOW);
    expect(addPoint(c, '   ', 'beat', NOW)).toBe(c);
  });

  it('gives back what was typed when a point is opened for editing', () => {
    const c = addPoint(emptyCampaign(NOW), 'Met @Grik and @[Lady Ashe]. #feud', 'beat', NOW);
    expect(toRaw(c.points[0].text, c)).toBe('Met @Grik and @[Lady Ashe]. #Feud');
  });

  it('follows a rename everywhere', () => {
    let c = addPoint(emptyCampaign(NOW), 'Met @Grik.', 'beat', NOW);
    c = patchEntity(c, c.entities[0].id, { name: 'Grik the Unwashed' });
    expect(plain(c.points[0].text, c)).toBe('Met Grik the Unwashed.');
    expect(toRaw(c.points[0].text, c)).toBe('Met @[Grik the Unwashed].');
  });

  it('relinks a point when it is edited', () => {
    let c = addPoint(emptyCampaign(NOW), 'Met @Grik.', 'beat', NOW);
    c = editPoint(c, c.points[0].id, 'Met @Orla instead.');
    expect(c.entities.map((e) => e.name)).toEqual(['Grik', 'Orla']);
    expect(c.points[0].cast).toEqual([c.entities[1].id]);
  });
});

describe('finishing a name while typing', () => {
  const c = exampleCampaign(NOW);

  it('offers names that start with what is typed, or have a word that does', () => {
    const raw = 'Asked @va';
    expect(completionAt(raw, raw.length, c)?.options).toEqual(['Mirna Vale', 'Tam Vale']);
  });

  it('offers threads after #, names that start with what is typed first', () => {
    const raw = 'Dug deeper #the';
    expect(completionAt(raw, raw.length, c)?.options).toEqual(['The bell under the lake', 'Who pays the smugglers']);
    expect(completionAt('Dug deeper #wh', 14, c)?.options).toEqual(['Who pays the smugglers']);
  });

  it('offers nothing once the name is complete, or when nothing matches', () => {
    expect(completionAt('Saw @Hollowmere', 15, c)).toBeNull();
    expect(completionAt('Saw @Zed', 8, c)).toBeNull();
    expect(completionAt('No mention here', 15, c)).toBeNull();
  });

  it('writes a name of several words in brackets', () => {
    const raw = 'Asked @va about it';
    const comp = completionAt(raw, 9, c)!;
    const done = complete(raw, 9, comp, 'Mirna Vale');
    expect(done.raw).toBe('Asked @[Mirna Vale] about it');
    expect(done.caret).toBe('Asked @[Mirna Vale] '.length);
    expect(link(done.raw, c).newEntities).toHaveLength(0);
  });
});

describe('changing the campaign', () => {
  it('turns a deleted name back into plain words, and drops a deleted tag from the end of a line', () => {
    let c = addPoint(emptyCampaign(NOW), 'Met @Grik. #feud', 'beat', NOW);
    c = addPoint(c, 'The #feud began at the mill. #mill #feud', 'beat', NOW);
    c = removeEntity(c, c.entities[0].id);
    c = removeThread(c, c.threads[0].id);
    expect(c.points[0].text).toBe('Met Grik.');
    expect(c.points[0].cast).toEqual([]);
    expect(c.points[0].threads).toEqual([]);
    expect(plain(c.points[1].text, c)).toBe('The Feud began at the mill.');
    expect(c.points[1].threads).toEqual([c.threads[0].id]);
    expect(toRaw(c.points[1].text, c)).toBe('The Feud began at the mill. #Mill');
  });

  it('keeps a clock inside its own size', () => {
    let c = addThread(emptyCampaign(NOW), 'The ritual');
    const id = c.threads[0].id;
    c = patchThread(c, id, { clock: 4 });
    for (let i = 0; i < 9; i++) c = tickThread(c, id);
    expect(c.threads[0].filled).toBe(4);
    c = patchThread(c, id, { clock: 2 });
    expect(c.threads[0].filled).toBe(2);
    c = tickThread(c, id, -5);
    expect(c.threads[0].filled).toBe(0);
  });

  it('refuses a second thread or name with the same words', () => {
    let c = addThread(addThread(emptyCampaign(NOW), 'The ritual'), 'the RITUAL');
    c = addEntity(addEntity(c, 'Grik'), 'grik');
    expect(c.threads).toHaveLength(1);
    expect(c.entities).toHaveLength(1);
    c = addEntity(c, 'Orla');
    expect(patchEntity(c, c.entities[1].id, { name: 'Grik' }).entities[1].name).toBe('Orla');
  });

  it('starts a new session only after something was written in this one', () => {
    let c = emptyCampaign(NOW);
    expect(canStartSession(c)).toBe(false);
    expect(startSession(c, NOW)).toBe(c);
    c = startSession(addPoint(c, 'Arrived.', 'beat', NOW), NOW);
    expect(c.session).toBe(2);
    expect(c.sessions.map((s) => s.n)).toEqual([1, 2]);
  });

  it('clears "settled" when a point stops being a choice or loose end', () => {
    let c = addPoint(emptyCampaign(NOW), '? Who sent the letter', 'beat', NOW);
    c = patchPoint(c, c.points[0].id, { settled: true });
    expect(c.points[0].settled).toBe(true);
    c = patchPoint(c, c.points[0].id, { kind: 'beat' });
    expect(c.points[0].settled).toBeUndefined();
  });
});

describe('what next', () => {
  const c = exampleCampaign(NOW);
  const ids = whatNext(c).map((p) => p.id);
  const byId = (id: string) => whatNext(c).find((p) => p.id === id)!;

  it('builds the example without inventing anyone', () => {
    expect(c.session).toBe(3);
    expect(c.points).toHaveLength(13);
    expect(c.points.filter((p) => p.kind === 'idea')).toHaveLength(1);
    expect(c.entities).toHaveLength(7);
    expect(c.threads).toHaveLength(3);
  });

  it('puts the clock that is about to strike first', () => {
    expect(ids[0]).toBe('near-ex-bell');
    expect(byId('near-ex-bell').act).toBe('tick');
    expect(byId('near-ex-bell').text).toContain('the drowned walk ashore');
  });

  it('raises every open loose end and choice, oldest loose end first', () => {
    const loose = whatNext(c).filter((p) => p.tag === 'Loose end');
    const choices = whatNext(c).filter((p) => p.tag === 'Choice');
    expect(loose).toHaveLength(2);
    expect(loose[0].text).toContain('since session 1');
    expect(loose[0].text).toContain('Promised Mirna Vale to find out where her brother Tam Vale is held.');
    expect(choices).toHaveLength(2);
  });

  it('notices the thread and the people that have gone quiet', () => {
    expect(ids).toContain('cold-ex-smugglers');
    expect(ids).not.toContain('cold-ex-debt');
    expect(ids).not.toContain('cold-ex-bell');
    expect(ids).toContain('unseen-ex-sefa');
    expect(ids).toContain('unseen-ex-orsk');
    expect(ids).not.toContain('unseen-ex-guild');
    expect(ids).not.toContain('unseen-ex-hollowmere');
  });

  it('asks for a clue only where none points at the secret', () => {
    expect(ids).toContain('truth-ex-smugglers');
    expect(ids).not.toContain('truth-ex-bell');
    expect(ids).toContain('secret-ex-mirna');
    expect(ids).toContain('secret-ex-orsk');
  });

  it('lists names that have no description', () => {
    expect(byId('stubs').text).toBe('One name has no description yet: Tam Vale.');
  });

  it('drops a prompt once it is dealt with', () => {
    const loose = c.points.find((p) => p.kind === 'loose')!;
    const settled = patchPoint(c, loose.id, { settled: true });
    expect(whatNext(settled).map((p) => p.id)).not.toContain(`loose-${loose.id}`);

    const struck = tickThread(c, 'ex-bell');
    const first = whatNext(struck)[0];
    expect(first.id).toBe('full-ex-bell');
    expect(first.act).toBeUndefined();

    const resolved = patchThread(struck, 'ex-bell', { open: false });
    expect(whatNext(resolved).some((p) => p.ref?.id === 'ex-bell')).toBe(false);

    const dead = patchEntity(c, 'ex-orsk', { gone: true });
    expect(whatNext(dead).some((p) => p.ref?.id === 'ex-orsk')).toBe(false);
  });

  it('says nothing about an empty campaign', () => {
    expect(whatNext(emptyCampaign(NOW))).toEqual([]);
  });

  it('counts the session a thread was opened in as its last appearance', () => {
    const fresh = addThread(c, 'A new rumour');
    const id = fresh.threads[3].id;
    expect(lastSeen(fresh).get(id)).toBe(3);
    expect(whatNext(fresh).some((p) => p.ref?.id === id)).toBe(false);
  });
});

describe('twists', () => {
  const c = exampleCampaign(NOW);

  it('only ever uses names the campaign already has', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const raw = twist(c, seeded(seed));
      seen.add(raw);
      const l = link(raw, c);
      expect(l.newEntities, raw).toHaveLength(0);
      expect(l.newThreads, raw).toHaveLength(0);
      expect(stripMarks(raw)).not.toMatch(/[@#[\]{}]/);
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('never has the dead turn up', () => {
    const dead = patchEntity(c, 'ex-sefa', { gone: true });
    for (let seed = 1; seed <= 300; seed++) expect(twist(dead, seeded(seed))).not.toContain('Old Sefa');
  });

  it('falls back to a general complication when the campaign is empty', () => {
    const raw = twist(emptyCampaign(NOW), seeded(7));
    expect(raw.length).toBeGreaterThan(10);
    expect(raw).not.toMatch(/[@#]/);
  });
});

describe('recap', () => {
  const c = exampleCampaign(NOW);

  it('leaves off-screen notes out of what is read to the players', () => {
    const r = recap(c, 2);
    expect(r.happened).toHaveLength(3);
    expect(r.offscreen).toEqual(['The Guild sent divers down at night. Two came back.']);
    expect(recapText(r, false)).not.toContain('divers');
    expect(recapText(r, true)).toContain('divers');
  });

  it('carries open loose ends forward from earlier sessions', () => {
    expect(recap(c, 2).hanging).toEqual(['Promised Mirna Vale to find out where her brother Tam Vale is held.']);
    expect(recap(c, 3).hanging).toHaveLength(2);
  });

  it('lists an open loose end once, and moves it back among the events when it is settled', () => {
    const said = 'Who warned the Guild that the party was coming?';
    expect(recap(c, 3).happened).not.toContain(said);
    expect(recap(c, 3).hanging).toContain(said);
    const loose = c.points.find((p) => p.session === 3 && p.kind === 'loose')!;
    const settled = recap(patchPoint(c, loose.id, { settled: true }), 3);
    expect(settled.happened).toContain(said);
    expect(settled.hanging).not.toContain(said);
  });

  it('writes one line about a fight that was actually fought', () => {
    const who = (id: string, side: 'pc' | 'monster', hp: number, dead = false, monsterId?: string) => ({
      id,
      name: id,
      side,
      monsterId,
      init: 10,
      initBonus: 0,
      ac: 12,
      hp,
      maxHp: 10,
      temp: 0,
      conditions: [],
      concentrating: false,
      dsPass: 0,
      dsFail: 0,
      dead,
      spent: [],
      legendaryLeft: 0,
      lrLeft: 0,
      hidden: false,
    });
    const byId = {
      Vex: who('Vex', 'pc', 0),
      Brom: who('Brom', 'pc', 10),
      g1: who('g1', 'monster', 0, true, 'goblin'),
      g2: who('g2', 'monster', 4, false, 'goblin'),
      o1: who('o1', 'monster', 0, true, 'ogre'),
    };
    const order = Object.keys(byId);
    expect(fightLine({ round: 4, turnId: 'Vex', order, byId })).toBe(
      'Fought Goblin ×2 and Ogre for 4 rounds. 1 of 3 was still standing when it ended. Vex was down at the end.',
    );
    const untouched = { Brom: who('Brom', 'pc', 10), g1: who('g1', 'monster', 10, false, 'goblin') };
    expect(fightLine({ round: 1, turnId: 'Brom', order: ['Brom', 'g1'], byId: untouched })).toBeNull();
  });

  it('recaps the session before when the new one is still blank', () => {
    expect(recapSession(c)).toBe(3);
    expect(recapSession(startSession(c, NOW))).toBe(3);
    expect(recapSession(emptyCampaign(NOW))).toBe(1);
  });

  it('writes the whole campaign out as Markdown', () => {
    const md = toMarkdown(c);
    expect(md).toContain('# The Drowned Bell');
    expect(md).toContain('- **The bell under the lake** (clock 5/6: The bell tolls on its own and the drowned walk ashore)');
    expect(md).toContain('## Session 3');
    expect(md).toContain('*Loose end, open:* Who warned the Guild that the party was coming?');
  });
});

describe('reading a backup', () => {
  const c = exampleCampaign(NOW);

  it('gets the same campaign back from its own JSON', () => {
    expect(readCampaign(JSON.parse(JSON.stringify(c)))).toEqual(c);
    expect(readCampaign({ app: 'augury', campaign: JSON.parse(JSON.stringify(c)) })).toEqual(c);
  });

  it('refuses things that are not a campaign', () => {
    for (const bad of [null, 7, 'x', [], {}, { points: 'no' }]) expect(readCampaign(bad)).toBeNull();
  });

  it('keeps only what has the right shape', () => {
    const dirty = {
      name: 42,
      session: -3,
      points: [
        { id: 'p1', text: 'Kept. @{e1} @{ghost}', kind: 'nonsense', session: 2, at: 5, cast: ['e1', 'ghost', 9], threads: 'x', settled: true },
        { id: 'p1', text: 'Duplicate id' },
        { id: 'BAD ID', text: 'Bad id' },
        { id: 'p2', text: '   ' },
        'not a point',
      ],
      entities: [{ id: 'e1', name: 'Grik', kind: 'dragon', stance: 'smug', gone: 'yes', extra: '<script>' }],
      threads: [{ id: 't1', title: '', clock: 99, filled: 99 }],
    };
    const got = readCampaign(dirty) as Campaign;
    expect(got.name).toBe('Untitled campaign');
    expect(got.session).toBe(2);
    expect(got.sessions.map((s) => s.n)).toEqual([1, 2]);
    expect(got.points).toHaveLength(1);
    expect(got.points[0]).toEqual({ id: 'p1', session: 2, at: 5, kind: 'beat', text: 'Kept. @{e1} @{ghost}', threads: [], cast: ['e1'] });
    expect(got.entities[0]).toEqual({
      id: 'e1',
      name: 'Grik',
      kind: 'person',
      blurb: '',
      wants: '',
      secret: '',
      stance: 'neutral',
      gone: false,
      since: 1,
    });
    expect(got.threads[0]).toMatchObject({ title: 'Untitled thread', clock: 12, filled: 12, open: true });
    expect(plain(got.points[0].text, got)).toBe('Kept. Grik someone');
  });
});
