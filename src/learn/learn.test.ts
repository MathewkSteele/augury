import { describe, expect, it } from 'vitest';
import { CONDITIONS, MONSTER_BY_ID } from '../data';
import { buildPc } from '../data/kits';
import { expandMonsters, rateByTheBook } from '../engine/encounter';
import { simulate } from '../engine/sim';
import type { ClassId } from '../engine/types';
import { instructionsFor, INSTRUCTIONS, quickAsks } from '../story/ai/brief';
import { canStartSession, happened, inStory, readCampaign } from '../story/campaign';
import { exampleCampaign } from '../story/example';
import { whatNext } from '../story/next';
import { plain } from '../story/text';
import { POINT_KINDS } from '../story/types';
import { GLOSSARY, searchTerms, TERM_BY_ID } from './glossary';
import { LESSON_BY_ID, LESSONS, lessonText, PARTS, type Try } from './lessons';
import { STARTER_FIGHT, starterCampaign } from './starter';

const NOW = Date.UTC(2026, 10, 28);
const tries = (): Try[] => LESSONS.flatMap((l) => l.blocks.flatMap((b) => ('tryIt' in b ? [b.tryIt] : [])));

/** Four level 1 characters of the classes the app starts with, as the lessons describe. */
function fight(groups: { monsterId: string; count: number }[], level = 1) {
  const party = (['fighter', 'cleric', 'rogue', 'wizard'] as ClassId[]).map((klass, i) => buildPc({ id: String(i), name: klass, klass, level }, 'fresh'));
  const monsters = expandMonsters(groups.map((g) => ({ def: MONSTER_BY_ID.get(g.monsterId)!, count: g.count })));
  return { sim: simulate(party, monsters, { iterations: 3000, seed: 1 }), book: rateByTheBook(party, monsters) };
}

describe('the glossary', () => {
  it('has one entry per word, each short enough to read at a glance', () => {
    expect(new Set(GLOSSARY.map((t) => t.id)).size).toBe(GLOSSARY.length);
    expect(GLOSSARY.length).toBeGreaterThan(70);
    for (const t of GLOSSARY) {
      expect(t.id, t.id).toMatch(/^[a-z0-9-]+$/);
      expect(t.short.length, t.id).toBeGreaterThan(30);
      expect(t.short.length, t.id).toBeLessThan(260);
      expect(t.short, t.id).toMatch(/[.”]$/);
      if (t.lesson) expect(LESSON_BY_ID.has(t.lesson), `${t.id} -> ${t.lesson}`).toBe(true);
    }
  });

  it('explains every kind of point and every word the fight screens use', () => {
    const kinds: Record<string, string> = { loose: 'loose-end' };
    for (const k of POINT_KINDS) expect(TERM_BY_ID.has(kinds[k.id] ?? k.id), k.id).toBe(true);
    const verdict = TERM_BY_ID.get('verdict')!;
    for (const tier of ['Trivial', 'Easy', 'Medium', 'Hard', 'Deadly', 'Lethal', 'Slaughter']) expect(`${verdict.short} ${verdict.more}`).toContain(tier);
    for (const id of ['initiative', 'round', 'ac', 'hp', 'death-save', 'cr', 'by-the-book', 'walking-in', 'formation', 'ruthless', 'simulator']) {
      expect(TERM_BY_ID.has(id), id).toBe(true);
    }
  });

  it('finds a word by its name or its nickname', () => {
    expect(searchTerms('initiative')[0].id).toBe('initiative');
    expect(searchTerms('dc')[0].id).toBe('dc');
    expect(searchTerms('nat 20')[0].id).toBe('crit');
    expect(searchTerms('saving')[0].id).toBe('save');
    expect(searchTerms('tpk')[0].id).toBe('tpk');
    expect(searchTerms('clock').map((t) => t.id)).toContain('clock');
    expect(searchTerms('x')).toEqual([]);
    expect(searchTerms('zzzz')).toEqual([]);
  });

  it('does not contradict the condition rules already in the app', () => {
    const named = TERM_BY_ID.get('condition')!.also ?? [];
    for (const c of named) expect(Object.keys(CONDITIONS), c).toContain(c);
  });
});

describe('the course', () => {
  it('is a set of short lessons in parts, in order', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    expect(LESSONS.length).toBeGreaterThanOrEqual(19);
    const order = LESSONS.map((l) => PARTS.findIndex((p) => p.id === l.part));
    expect(order.every((n) => n >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    for (const p of PARTS) expect(LESSONS.some((l) => l.part === p.id), p.id).toBe(true);
    for (const l of LESSONS) {
      expect(l.gist.length, l.id).toBeGreaterThan(40);
      expect(l.blocks.length, l.id).toBeGreaterThanOrEqual(4);
      expect(l.minutes, l.id).toBeGreaterThan(0);
      const words = lessonText(l).join(' ').split(/\s+/).length;
      expect(words, `${l.id} is ${words} words`).toBeLessThan(l.id === 'first-session' ? 1100 : 700);
    }
    expect(LESSONS[0].id).toBe('what-is-dnd');
    expect(LESSONS[LESSONS.length - 1].id).toBe('first-session');
  });

  it('only marks words the glossary can explain', () => {
    let marks = 0;
    for (const l of LESSONS) {
      for (const text of lessonText(l)) {
        for (const m of text.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) {
          marks++;
          expect(TERM_BY_ID.has(m[1]), `${l.id}: [[${m[1]}]]`).toBe(true);
        }
        // Nothing half-written: no stray brackets, and bold always closes.
        expect(text.replace(/\[\[[^\]]+\]\]/g, ''), l.id).not.toMatch(/\[\[|\]\]/);
        expect((text.match(/\*\*/g) ?? []).length % 2, `${l.id}: ${text.slice(0, 40)}`).toBe(0);
      }
    }
    expect(marks).toBeGreaterThan(60);
  });

  it('offers things to try that the app can actually do', () => {
    const all = tries();
    expect(all.length).toBeGreaterThanOrEqual(10);
    for (const t of all) {
      expect(t.label.length).toBeGreaterThan(5);
      if (t.kind === 'fight') {
        expect(t.level).toBeGreaterThanOrEqual(1);
        for (const g of t.groups) expect(MONSTER_BY_ID.has(g.monsterId), g.monsterId).toBe(true);
      }
    }
    expect(all.some((t) => t.kind === 'starter')).toBe(true);
    expect(all.some((t) => t.kind === 'example')).toBe(true);
    expect(all.some((t) => t.kind === 'command')).toBe(true);
  });

  it('tells the truth about the two fights it uses as examples', () => {
    // "Three bandits. By the book: Easy. Played out: Easy... someone drops in roughly one fight in ten."
    const bandits = fight([{ monsterId: 'bandit', count: 3 }]);
    expect(bandits.book.label).toBe('Easy');
    expect(bandits.sim.verdict.tier).toBe('Easy');
    expect(bandits.sim.win).toBeGreaterThan(0.99);
    expect(bandits.sim.anyDown).toBeGreaterThan(0.06);
    expect(bandits.sim.anyDown).toBeLessThan(0.16);
    expect(bandits.sim.anyDeath).toBeLessThan(0.01);
    expect(Math.round(bandits.sim.avgRounds)).toBe(2);

    // "Four goblins. By the book: Deadly. Played out: Medium... someone drops about one fight in five, a death around one in a hundred."
    const goblins = fight([{ monsterId: 'goblin', count: 4 }]);
    expect(goblins.book.label).toBe('Deadly');
    expect(goblins.sim.verdict.tier).toBe('Medium');
    expect(goblins.sim.win).toBeGreaterThan(0.99);
    expect(goblins.sim.anyDown).toBeGreaterThan(0.16);
    expect(goblins.sim.anyDown).toBeLessThan(0.28);
    expect(goblins.sim.anyDeath).toBeLessThan(0.03);

    const text = lessonText(LESSON_BY_ID.get('fair-fights')!).join(' ');
    expect(text).toContain('Three bandits. By the book that’s Easy, and the simulator agrees.');
    expect(text).toContain('Four goblins. By the book that’s Deadly. The simulator calls it Medium');
  });

  it('is written the way a person talks', () => {
    // The owner asked for this (2026-11-28): the first draft read as machine-written. These are the
    // habits that gave it away. Rules for a quoted example ("Read this out") are the same.
    const stiff = /\b(do not|does not|did not|cannot|is not|are not|will not|have not|you will)\b|\b(It is|You are|There is|That is) /;
    for (const l of LESSONS) {
      for (const text of lessonText(l)) {
        expect(text, `${l.id}: “${text.slice(0, 60)}”`).not.toMatch(stiff);
        expect(text, `${l.id}: a dash where a comma or full stop would do`).not.toMatch(/—|–(?!\d)/);
        expect(text, `${l.id}: a bolded label opening a line`).not.toMatch(/^\*\*[^*]+\.\*\*/);
      }
    }
    for (const t of GLOSSARY) expect(`${t.short} ${t.more ?? ''}`, t.id).not.toMatch(stiff);
  });
});

describe('the first adventure', () => {
  const c = starterCampaign(NOW);

  it('is a prepared session one: people, threads, and the scenes as ideas', () => {
    expect(c.name).toBe('Last Ferry to Hollowmere');
    expect(c.session).toBe(1);
    expect(c.points).toHaveLength(5);
    expect(c.points.every((p) => p.kind === 'idea')).toBe(true);
    expect(c.points.filter(inStory)).toHaveLength(0);
    expect(canStartSession(c)).toBe(false);
    expect(c.threads.map((t) => t.title)).toEqual(['The bell under the lake', 'Who pays the smugglers', "Tam's debt"]);
    expect(c.threads.every((t) => t.filled === 0)).toBe(true);
    expect(c.entities).toHaveLength(7);
    expect(c.entities.every((e) => e.blurb.length > 10)).toBe(true);
    expect(plain(c.points[0].text, c)).toMatch(/^Scene 1, the ferry: .*Mirna Vale takes no fare\.$/);
  });

  it('is laid out as a one-session plan, with the read-aloud text and the fight attached', () => {
    expect(c.plan).toMatchObject({ title: 'Last Ferry to Hollowmere', startLevel: 1 });
    expect(c.plan!.sessions).toHaveLength(1);
    expect(c.points.every((p) => p.plan?.session === 1)).toBe(true);
    expect(c.points.filter((p) => p.plan?.readAloud)).toHaveLength(2);
    const fights = c.points.filter((p) => p.plan?.fight);
    expect(fights).toHaveLength(1);
    expect(fights[0].plan!.fight).toEqual({ level: 1, groups: [{ monsterId: 'bandit', count: 3 }] });
    const lesson = lessonText(LESSON_BY_ID.get('first-session')!).join(' ');
    for (const p of c.points.filter((x) => x.plan?.readAloud)) expect(lesson).toContain(p.plan!.readAloud);
  });

  it('links every name in its scenes to someone already prepared', () => {
    expect(c.points.flatMap((p) => p.cast).every((id) => c.entities.some((e) => e.id === id))).toBe(true);
    expect(c.points.flatMap((p) => p.threads).every((id) => c.threads.some((t) => t.id === id))).toBe(true);
    expect(c.points.every((p) => p.threads.length === 1)).toBe(true);
  });

  it('survives being saved and opened as a backup', () => {
    expect(readCampaign(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it('starts quiet: nothing is overdue before the first session', () => {
    expect(whatNext(c)).toEqual([]);
    // Once a scene has been played, the secrets nobody has a clue to are worth a reminder.
    const played = happened(c, c.points[0].id, NOW);
    expect(whatNext(played).map((p) => p.tag)).toContain('Secret');
  });

  it('is the opening of the story the example campaign continues', () => {
    const later = exampleCampaign(NOW);
    for (const t of c.threads) expect(later.threads.map((x) => x.title)).toContain(t.title);
    for (const name of ['Mirna Vale', 'Old Sefa', 'Tam Vale', 'Captain Orsk', 'The Lantern Guild', 'Hollowmere']) {
      expect(c.entities.map((e) => e.name)).toContain(name);
      expect(later.entities.map((e) => e.name)).toContain(name);
    }
  });

  it('has a first fight the simulator calls Easy', () => {
    expect(STARTER_FIGHT.level).toBe(1);
    const r = fight(STARTER_FIGHT.groups);
    expect(r.sim.verdict.tier).toBe('Easy');
    expect(r.sim.tpk).toBe(0);
    const text = lessonText(LESSON_BY_ID.get('first-session')!).join(' ');
    expect(text).toContain('The simulator rates it Easy.');
  });
});

describe('coaching a new DM through the partner', () => {
  it('adds the teaching note only while the DM is learning', () => {
    expect(instructionsFor(false)).toBe(INSTRUCTIONS);
    const coached = instructionsFor(true);
    expect(coached.startsWith(INSTRUCTIONS)).toBe(true);
    expect(coached).toContain('they are new');
    expect(coached).toContain('2014 rules');
  });

  it('offers a coaching question first when the DM is learning', () => {
    const c = starterCampaign(NOW);
    expect(quickAsks(c, 1, null, true).map((a) => a.id)).toEqual(['coach', 'next', 'due', 'recap']);
    expect(quickAsks(c, 1, null, false).map((a) => a.id)).toEqual(['next', 'due', 'recap']);
    expect(quickAsks(c, 1, null).map((a) => a.id)).toEqual(['next', 'due', 'recap']);
  });
});
