import { describe, expect, it } from 'vitest';
import { MONSTER_BY_ID } from '../data';
import { campaignBrief } from './ai/brief';
import { findMonster, monsterList, plannerMessage, plannerSystem } from './ai/planner';
import { addEntity, addPoint, addThread, emptyCampaign, happened, inStory, readCampaign, startSession } from './campaign';
import { applyPlan, PLAN_SCHEMA, planStart, plannedScenes, readPlan, scenesBySession, type PlanDraft } from './plan';
import { plain } from './text';
import { starterCampaign } from '../learn/starter';

const NOW = Date.UTC(2026, 10, 29);

/** What Claude might send back: a small but complete plan. */
const RAW = {
  title: 'The Salt Crown',
  pitch: 'The salt mines of Brackwater have gone quiet, and the town is running out of coin.',
  overview: 'A drowned queen wants her crown back and is waking the miners who buried it.',
  tone: 'Spooky mystery',
  startLevel: 1,
  endLevel: 3,
  threads: [
    { title: 'What woke the queen?', truth: 'The foreman dug into her tomb for salt.', clock: 6, strikes: 'The drowned walk into town' },
    { title: 'Who is paying the smugglers?', truth: 'Lady Ashe, to fund her own expedition.', clock: 0, strikes: 'ignored' },
    { title: 'what woke the queen?', truth: 'a duplicate that should be dropped', clock: 4, strikes: '' },
  ],
  cast: [
    { name: 'Foreman Dell', kind: 'person', blurb: 'Runs the mine.', wants: 'His men back', secret: 'He broke the seal.', stance: 'wary' },
    { name: 'The Salt Crown', kind: 'thing', blurb: 'A crown of grey crystal.', wants: '', secret: '', stance: 'neutral' },
    { name: 'Brackwater', kind: 'place', blurb: 'A mining town on a dead lake.', wants: '', secret: '', stance: 'neutral' },
    { name: 'Grik', kind: 'person', blurb: 'A goblin who sells salt.', wants: 'To get rich', secret: 'He saw the queen.', stance: 'friendly' },
    { name: 'Lady Ashe', kind: 'person', blurb: 'Should not overwrite.', wants: 'Should not overwrite', secret: 'Fills a blank', stance: 'hostile' },
    { name: 'Odd', kind: 'dragon', blurb: '', wants: '', secret: '', stance: 'smug' },
  ],
  acts: [{ title: 'The quiet mine', summary: 'Find out why the mine went quiet.' }],
  sessions: [
    {
      number: 2,
      act: 1,
      title: 'Into the dark',
      summary: 'The party goes down the mine.',
      level: 2,
      scenes: [
        { kind: 'explore', text: 'The lift down into the mine still works, just.', readAloud: '', monsters: [] },
        { kind: 'fight', text: 'Drowned miners rise from the brine pools. #[What woke the queen?]', readAloud: '', monsters: [{ name: 'Zombies', count: 3 }, { name: 'Beholder', count: 1 }] },
      ],
    },
    {
      number: 1,
      act: 1,
      title: 'A town with no coin',
      summary: 'The party reaches @[Brackwater].',
      level: 1,
      scenes: [
        {
          kind: 'talk',
          text: '@[Foreman Dell] begs the party to find his men. #[What woke the queen?]',
          readAloud: 'The road into Brackwater is white with salt.',
          monsters: [],
        },
        { kind: 'fight', text: 'Smugglers jump the party at the gate. #[Who is paying the smugglers?]', readAloud: '', monsters: [{ name: 'bandit', count: 2 }, { name: 'Bandit', count: 1 }] },
        { kind: 'weird', text: '', readAloud: '', monsters: [] },
      ],
    },
    { number: 3, act: 1, title: '', summary: 'no title, so dropped', level: 3, scenes: [{ kind: 'talk', text: 'x', readAloud: '', monsters: [] }] },
  ],
};

const read = (raw: unknown = RAW) => readPlan(raw, findMonster) as PlanDraft;

describe('what Claude is asked to fill in', () => {
  it('is a schema structured output accepts', () => {
    const walk = (node: unknown, path: string) => {
      if (!node || typeof node !== 'object') return;
      const n = node as Record<string, unknown>;
      if (n.type === 'object') {
        expect(n.additionalProperties, path).toBe(false);
        expect([...(n.required as string[])].sort(), path).toEqual(Object.keys(n.properties as object).sort());
      }
      for (const banned of ['minimum', 'maximum', 'minLength', 'maxLength', 'minItems', 'maxItems']) expect(n, path).not.toHaveProperty(banned);
      for (const [k, v] of Object.entries(n)) walk(v, `${path}.${k}`);
    };
    walk(PLAN_SCHEMA, 'plan');
  });

  it('fits on a Windows command line along with the instructions', () => {
    expect(JSON.stringify(PLAN_SCHEMA).length).toBeLessThan(8000);
    expect(plannerSystem(true).length).toBeLessThan(20000);
    expect(plannerSystem(true)).toContain('This DM is new');
    expect(plannerSystem(false)).not.toContain('This DM is new');
  });

  it('gives Claude the notes, the request and only monsters that suit the levels', () => {
    const c = starterCampaign(NOW);
    const msg = plannerMessage(c, { idea: 'a haunted lighthouse', tone: 'Spooky mystery', sessions: 6, players: 4, startLevel: 1 });
    expect(msg).toContain('<campaign_notes>');
    expect(msg).toContain('@[Mirna Vale]');
    expect(msg).toContain('about 6 sessions');
    expect(msg).toContain('4 players, starting at level 1');
    expect(msg).toContain('In their own words: a haunted lighthouse');
    expect(msg).toContain('Bandit (CR 1/8)');
    expect(msg).not.toContain('Ancient Red Dragon');
    expect(monsterList(30)).toContain('Ancient Red Dragon');
    expect(plannerMessage(emptyCampaign(NOW), { idea: '', tone: '', sessions: 3, players: 3, startLevel: 2 })).toContain('haven’t said what it should be about');
  });

  it('finds monsters by the names Claude writes', () => {
    expect(findMonster('Bandit')).toBe('bandit');
    expect(findMonster('bandits')).toBe('bandit');
    expect(findMonster('Giant Rat')).toBe('giant-rat');
    expect(findMonster('giant-rat')).toBe('giant-rat');
    expect(findMonster('Beholder')).toBeNull();
    expect(findMonster('Mind Flayer')).toBeNull();
  });
});

describe('checking what comes back', () => {
  it('keeps what fits and drops what doesn’t', () => {
    const d = read();
    expect(d.title).toBe('The Salt Crown');
    expect(d.threads.map((t) => t.title)).toEqual(['What woke the queen?', 'Who is paying the smugglers?']);
    expect(d.threads[1]).toMatchObject({ clock: 0, strikes: '' });
    expect(d.cast.find((e) => e.name === 'Odd')).toMatchObject({ kind: 'person', stance: 'neutral' });
    expect(d.sessions.map((s) => s.title)).toEqual(['A town with no coin', 'Into the dark']);
    expect(d.sessions[0].scenes).toHaveLength(2);
  });

  it('turns monster names into Augury’s own, merging repeats and noting the unknown', () => {
    const d = read();
    expect(d.sessions[0].scenes[1].groups).toEqual([{ monsterId: 'bandit', count: 3 }]);
    expect(d.sessions[1].scenes[1].groups).toEqual([{ monsterId: 'zombie', count: 3 }]);
    expect(d.unknownMonsters).toEqual(['Beholder']);
    for (const s of d.sessions) for (const sc of s.scenes) for (const g of sc.groups) expect(MONSTER_BY_ID.has(g.monsterId)).toBe(true);
  });

  it('refuses something that isn’t a plan', () => {
    expect(typeof readPlan(null, findMonster)).toBe('string');
    expect(typeof readPlan({ title: 'x', sessions: [] }, findMonster)).toBe('string');
    expect(typeof readPlan({ sessions: [{ title: 'No scenes', scenes: [] }] }, findMonster)).toBe('string');
  });
});

describe('adding a plan to a campaign', () => {
  it('fills an empty campaign', () => {
    const c = applyPlan(emptyCampaign(NOW), read(), NOW, counter());
    expect(c.name).toBe('The Salt Crown');
    expect(c.plan).toMatchObject({ title: 'The Salt Crown', startLevel: 1, endLevel: 3 });
    expect(c.plan!.sessions.map((s) => [s.n, s.title])).toEqual([
      [1, 'A town with no coin'],
      [2, 'Into the dark'],
    ]);
    expect(c.threads.find((t) => t.title === 'What woke the queen?')).toMatchObject({ clock: 6, filled: 0, strikes: 'The drowned walk into town' });
    expect(c.entities.map((e) => e.name)).toEqual(expect.arrayContaining(['Foreman Dell', 'The Salt Crown', 'Brackwater', 'Grik']));

    const scenes = plannedScenes(c);
    expect(scenes).toHaveLength(4);
    expect(scenes.every((p) => p.kind === 'idea' && !inStory(p))).toBe(true);
    const first = scenes.find((p) => p.plan!.readAloud)!;
    expect(first.plan).toMatchObject({ session: 1, kind: 'talk' });
    expect(plain(first.text, c)).toBe('Foreman Dell begs the party to find his men.');
    expect(first.cast).toHaveLength(1);
    expect(first.threads).toHaveLength(1);
    const fight = scenes.find((p) => p.plan!.fight && p.plan!.session === 1)!;
    expect(fight.plan!.fight).toEqual({ level: 1, groups: [{ monsterId: 'bandit', count: 3 }] });
    expect(scenesBySession(c).map((g) => [g.session, g.points.length])).toEqual([
      [1, 2],
      [2, 2],
    ]);
  });

  it('keeps what the DM already wrote, and only fills in the blanks', () => {
    let c = addPoint(emptyCampaign(NOW), 'Met @Grik at the mill.', 'beat', NOW);
    c = addEntity(c, 'Lady Ashe');
    c = { ...c, entities: c.entities.map((e) => (e.name === 'Lady Ashe' ? { ...e, blurb: 'My own words.', wants: 'My own want.', stance: 'ally' as const } : e)) };
    c = addThread(c, 'Who is paying the smugglers?');
    c = { ...c, name: 'My campaign' };
    const after = applyPlan(c, read(), NOW, counter());

    expect(after.name).toBe('My campaign');
    // Grik was only a name, so the plan fills him in.
    expect(after.entities.find((e) => e.name === 'Grik')).toMatchObject({ blurb: 'A goblin who sells salt.', stance: 'friendly' });
    // Lady Ashe had the DM's words, which stay; only her empty secret is filled.
    expect(after.entities.find((e) => e.name === 'Lady Ashe')).toMatchObject({ blurb: 'My own words.', wants: 'My own want.', stance: 'ally', secret: 'Fills a blank' });
    expect(after.entities.filter((e) => e.name === 'Grik')).toHaveLength(1);
    expect(after.threads.filter((t) => t.title === 'Who is paying the smugglers?')).toHaveLength(1);
    // What happened in session 1 is untouched, so the plan starts at session 2.
    expect(after.points[0]).toEqual(c.points[0]);
    expect(planStart(c)).toBe(2);
    expect(after.plan!.sessions.map((s) => s.n)).toEqual([2, 3]);
  });

  it('replaces an earlier plan’s unplayed scenes, but not the DM’s own ideas or what happened', () => {
    let c = applyPlan(emptyCampaign(NOW), read(), NOW, counter());
    c = addPoint(c, 'My own idea about the lake.', 'idea', NOW);
    const played = plannedScenes(c)[0];
    c = happened(c, played.id, NOW + 1);
    expect(c.points.find((p) => p.id === played.id)).toMatchObject({ kind: 'beat' });
    expect(c.points.find((p) => p.id === played.id)!.plan).toBeUndefined();

    const again = applyPlan(startSession(c, NOW), read(), NOW + 2, counter('z'));
    expect(again.points.find((p) => p.id === played.id)).toMatchObject({ kind: 'beat' });
    expect(again.points.some((p) => p.text === 'My own idea about the lake.')).toBe(true);
    expect(plannedScenes(again)).toHaveLength(4);
    expect(plannedScenes(again).every((p) => p.id.startsWith('z'))).toBe(true);
    expect(again.plan!.sessions[0].n).toBe(2);
  });

  it('survives a backup and tells the story partner about it', () => {
    const c = applyPlan(emptyCampaign(NOW), read(), NOW, counter());
    expect(readCampaign(JSON.parse(JSON.stringify(c)))).toEqual(c);
    const brief = campaignBrief(c).text;
    expect(brief).toContain('THE CAMPAIGN PLAN');
    expect(brief).toContain('Session 1, A town with no coin (level 1)');
    expect(brief).toContain('[planned for session 2]');
  });
});

function counter(prefix = 'p'): () => string {
  let n = 0;
  return () => `${prefix}${n++}`;
}
