import { describe, expect, it } from 'vitest';
import { tuneDraft, tuneFight, verdict } from './tune';
import type { PlanDraft } from './plan';

const RANK = { Trivial: 0, Easy: 1, Medium: 2, Hard: 3, Deadly: 4, Lethal: 5, Slaughter: 6 } as const;

describe('keeping planned fights fair', () => {
  // These are fights Claude actually picked in the first campaign it planned, for four players.
  it('rates the fights the way the simulator does', () => {
    expect(verdict([{ monsterId: 'bandit', count: 3 }], 1, 4)).toBe('Easy');
    expect(RANK[verdict([{ monsterId: 'thug', count: 3 }, { monsterId: 'bandit', count: 2 }], 2, 4)]).toBeGreaterThanOrEqual(RANK.Lethal);
  });

  it('shrinks a fight that would likely kill someone, down to Medium at most', () => {
    const t = tuneFight([{ monsterId: 'thug', count: 3 }, { monsterId: 'bandit', count: 2 }], 2, 4, false);
    expect(RANK[t.tier]).toBeLessThanOrEqual(RANK.Medium);
    expect(t.groups.reduce((n, g) => n + g.count, 0)).toBeLessThan(5);
    expect(t.note).toMatch(/^Made smaller: the plan had 3 Thugs and 2 Bandits, which the simulator rated (Lethal|Slaughter)/);
  });

  it('leaves a fight alone when it’s already fair', () => {
    const t = tuneFight([{ monsterId: 'bandit', count: 3 }], 1, 4, false);
    expect(t).toEqual({ groups: [{ monsterId: 'bandit', count: 3 }], tier: 'Easy', note: '' });
  });

  it('makes a walkover finale into a real fight, without going past Hard', () => {
    const t = tuneFight([{ monsterId: 'wight', count: 1 }, { monsterId: 'zombie', count: 2 }], 3, 4, true);
    expect(RANK[t.tier]).toBeGreaterThanOrEqual(RANK.Medium);
    expect(RANK[t.tier]).toBeLessThanOrEqual(RANK.Hard);
    expect(t.note).toMatch(/^Made bigger/);
  });

  it('tunes every fight in a plan, treating the last session as the climax', () => {
    const scene = (groups: { monsterId: string; count: number }[]) => ({ kind: 'fight' as const, text: 'A fight.', readAloud: '', groups });
    const d: PlanDraft = {
      title: 't', pitch: '', overview: '', tone: '', startLevel: 1, endLevel: 3, threads: [], cast: [], acts: [], unknownMonsters: [],
      sessions: [
        { act: 1, title: 'One', summary: '', level: 1, scenes: [scene([{ monsterId: 'thug', count: 1 }, { monsterId: 'bandit', count: 3 }]), { kind: 'talk', text: 'Talk.', readAloud: '', groups: [] }] },
        { act: 1, title: 'Two', summary: '', level: 3, scenes: [scene([{ monsterId: 'wight', count: 1 }, { monsterId: 'zombie', count: 2 }])] },
      ],
    };
    const tuned = tuneDraft(d, 4);
    const [first, talk] = tuned.sessions[0].scenes;
    expect(RANK[first.tier as keyof typeof RANK]).toBeLessThanOrEqual(RANK.Medium);
    expect(talk.tier).toBeUndefined();
    const finale = tuned.sessions[1].scenes[0];
    expect(RANK[finale.tier as keyof typeof RANK]).toBeGreaterThanOrEqual(RANK.Medium);
  });
});
