import { describe, expect, it } from 'vitest';
import { buildPc, CLASSES } from '../data/kits';
import { campaignBrief } from '../story/ai/brief';
import { readCampaign } from '../story/campaign';
import { playing, setPlaying } from '../story/party';
import { starterCampaign } from './starter';
import { HEROES, heroNumbers, heroSpec, STANDARD_ARRAY } from './heroes';

/** What each race adds in the SRD 5.1, Str to Cha. */
const RACES: Record<string, number[]> = {
  'Half-orc': [2, 0, 1, 0, 0, 0],
  Human: [1, 1, 1, 1, 1, 1],
  'Lightfoot halfling': [0, 2, 0, 0, 0, 1],
  'High elf': [0, 2, 0, 1, 0, 0],
  'Silver dragonborn': [2, 0, 0, 0, 0, 1],
};

describe('the ready-made characters', () => {
  it('are built from the standard array plus their race’s bonuses', () => {
    for (const h of HEROES) {
      expect(RACES[h.race], h.name).toEqual(h.racial);
      const before = h.scores.map((s, i) => s - h.racial[i]);
      expect([...before].sort((a, b) => b - a), h.name).toEqual(STANDARD_ARRAY);
    }
  });

  it('are trained in their class’s saving throws, with no skill listed twice', () => {
    for (const h of HEROES) {
      expect([...h.saves].sort(), h.name).toEqual([...CLASSES[h.klass].saves].sort());
      expect(new Set(h.skills).size, h.name).toBe(h.skills.length);
    }
  });

  it('have the same armor class, hit points and initiative on the fight screens as on the sheet', () => {
    for (const h of HEROES) {
      const n = heroNumbers(h);
      const pc = buildPc(heroSpec(h), 'fresh');
      expect(pc.ac, h.name).toBe(h.ac);
      expect(pc.hp, h.name).toBe(n.hp);
      expect(pc.initBonus, h.name).toBe(n.initiative);
      // and they grow the same way
      expect(buildPc(heroSpec(h, 3), 'fresh').hp, h.name).toBe(n.hp + 2 * n.hpPerLevel);
    }
  });

  it('quote the right save DC and spell attack wherever the words give one', () => {
    for (const h of HEROES) {
      const n = heroNumbers(h);
      const spells = h.spells ? [...h.spells.cantrips, ...h.spells.ready, ...(h.spells.other ?? [])] : [];
      for (const s of spells) {
        for (const m of s.text.matchAll(/DC (\d+)/g)) expect(Number(m[1]), `${h.name}: ${s.name}`).toBe(n.spellDc);
        for (const m of s.text.matchAll(/spell attack \(\+(\d+)\)/g)) expect(Number(m[1]), `${h.name}: ${s.name}`).toBe(n.spellAttack);
      }
    }
    const ruun = HEROES.find((h) => h.id === 'ruun')!;
    const breath = ruun.features.find((f) => f.name === 'Breath Weapon')!;
    expect(breath.text).toContain(`DC ${8 + 2 + heroNumbers(ruun).mods.con}`);
  });

  it('work out the numbers a first-time player needs', () => {
    const lark = heroNumbers(HEROES.find((h) => h.id === 'lark')!);
    expect(lark.skills.find((s) => s.id === 'stealth')).toMatchObject({ bonus: 7, expert: true });
    expect(lark.attacks[0]).toMatchObject({ name: 'Rapier', hit: '+5', damage: '1d8 + 3 piercing' });
    const ama = heroNumbers(HEROES.find((h) => h.id === 'ama')!);
    expect(ama.attacks.find((a) => a.name === 'Sacred Flame')).toMatchObject({ hit: 'save', damage: '1d8 radiant' });
    expect(ama.passive).toBe(13);
  });
});

describe('who’s playing', () => {
  it('puts ready-made characters in the party and takes them out again, leaving anyone else', () => {
    const c = { ...starterCampaign(1), party: [{ name: 'Borra', about: 'My own character.' }] };
    const two = setPlaying(c, ['ruun', 'grell']);
    expect(playing(two)).toEqual(['grell', 'ruun']);
    expect(two.party?.[0].name).toBe('Borra');
    expect(setPlaying(two, ['grell', 'ruun'])).toBe(two);
    const none = setPlaying(setPlaying(starterCampaign(1), ['ama']), []);
    expect(none.party).toBeUndefined();
  });

  it('is kept in a saved campaign, and Claude is told who they are', () => {
    const c = setPlaying(starterCampaign(1), ['lark']);
    const back = readCampaign(JSON.parse(JSON.stringify({ campaign: c })))!;
    expect(back.party).toEqual(c.party);
    const brief = campaignBrief(back).text;
    expect(brief).toContain("THE PLAYERS' CHARACTERS");
    expect(brief).toContain('call each of them "they"');
    expect(brief).toContain('- Lark Fennick: Lightfoot halfling rogue.');
    expect(brief).toContain('How it ties in, DM only: Dessa Quill knows this name');
  });
});
