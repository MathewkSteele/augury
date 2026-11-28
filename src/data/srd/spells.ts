/**
 * The SRD spells the simulator knows how to play for a monster caster: the ones that are
 * mostly damage, plus a few it can express as a save-or-suffer. Everything else on a
 * caster's list is reported as "not played" on its stat block.
 */
import type { Action, BuffAction } from '../../engine/types';
import { atk, save } from '../build';

export interface SpellContext {
  dc: number;
  toHit: number;
  /** for cantrip scaling */
  casterLevel: number;
}

type Maker = (c: SpellContext) => Action;

/** Cantrip dice at caster levels 1, 5, 11 and 17. */
const tier = (c: SpellContext): number => (c.casterLevel >= 17 ? 4 : c.casterLevel >= 11 ? 3 : c.casterLevel >= 5 ? 2 : 1);

const aura = (
  name: string,
  ability: 'wis' | 'con' | 'dex',
  damage: string,
  targets: number,
): Maker => {
  return (c) => {
    const probe = save(name, ability, c.dc, damage, targets);
    const a: BuffAction = {
      kind: 'buff',
      name,
      spell: true,
      concentration: true,
      buff: { aura: { ability, dc: c.dc, damage: probe.damage, half: true, targets } },
    };
    return a;
  };
};

const SPELLS: Record<string, Maker> = {
  /* Cantrips */
  'Fire Bolt': (c) => atk('Fire Bolt', c.toHit, `${tier(c)}d10 fire`, { ranged: true, spell: true }),
  'Ray of Frost': (c) => atk('Ray of Frost', c.toHit, `${tier(c)}d8 cold`, { ranged: true, spell: true }),
  'Chill Touch': (c) => atk('Chill Touch', c.toHit, `${tier(c)}d8 necrotic`, { ranged: true, spell: true }),
  'Produce Flame': (c) => atk('Produce Flame', c.toHit, `${tier(c)}d8 fire`, { ranged: true, spell: true }),
  'Shocking Grasp': (c) => atk('Shocking Grasp', c.toHit, `${tier(c)}d8 lightning`, { spell: true }),
  'Eldritch Blast': (c) =>
    atk('Eldritch Blast', c.toHit, '1d10 force', { ranged: true, spell: true, count: tier(c) > 1 ? tier(c) : undefined }),
  'Sacred Flame': (c) => save('Sacred Flame', 'dex', c.dc, `${tier(c)}d8 radiant`, 1, { half: false, spell: true }),
  'Acid Splash': (c) => save('Acid Splash', 'dex', c.dc, `${tier(c)}d6 acid`, 2, { half: false, spell: true }),
  'Poison Spray': (c) => save('Poison Spray', 'con', c.dc, `${tier(c)}d12 poison`, 1, { half: false, spell: true }),
  'Vicious Mockery': (c) => save('Vicious Mockery', 'wis', c.dc, `${tier(c)}d4 psychic`, 1, { half: false, spell: true }),

  /* 1st level */
  'Magic Missile': () =>
    atk('Magic Missile', 0, '1d4+1 force', { ranged: true, spell: true, autoHit: true, count: 3 }),
  'Burning Hands': (c) => save('Burning Hands', 'dex', c.dc, '3d6 fire', 2, { spell: true }),
  Thunderwave: (c) => save('Thunderwave', 'con', c.dc, '2d8 thunder', 2, { spell: true }),
  'Guiding Bolt': (c) => atk('Guiding Bolt', c.toHit, '4d6 radiant', { ranged: true, spell: true }),
  'Inflict Wounds': (c) => atk('Inflict Wounds', c.toHit, '3d10 necrotic', { spell: true }),

  /* 2nd level */
  'Scorching Ray': (c) => atk('Scorching Ray', c.toHit, '2d6 fire', { ranged: true, spell: true, count: 3 }),
  'Acid Arrow': (c) => atk('Acid Arrow', c.toHit, '4d4 acid', { ranged: true, spell: true }),
  Shatter: (c) => save('Shatter', 'con', c.dc, '3d8 thunder', 3, { spell: true }),
  'Hold Person': (c) => ({
    ...save('Hold Person', 'wis', c.dc, null, 1, { spell: true, condition: { id: 'paralyzed', repeat: true } }),
    concentration: true,
  }),
  Moonbeam: aura('Moonbeam', 'con', '2d10 radiant', 1),

  /* 3rd level */
  Fireball: (c) => save('Fireball', 'dex', c.dc, '8d6 fire', 4, { spell: true }),
  'Lightning Bolt': (c) => save('Lightning Bolt', 'dex', c.dc, '8d6 lightning', 2, { spell: true }),
  'Call Lightning': aura('Call Lightning', 'dex', '3d10 lightning', 2),
  'Spirit Guardians': aura('Spirit Guardians', 'wis', '3d8 radiant', 3),
  Fear: (c) => ({
    ...save('Fear', 'wis', c.dc, null, 3, { spell: true, condition: { id: 'frightened', repeat: true } }),
    concentration: true,
  }),

  /* 4th level */
  'Ice Storm': (c) => save('Ice Storm', 'dex', c.dc, '2d8 bludgeoning + 4d6 cold', 4, { spell: true }),
  Blight: (c) => save('Blight', 'con', c.dc, '8d8 necrotic', 1, { spell: true }),

  /* 5th level */
  'Cone of Cold': (c) => save('Cone of Cold', 'con', c.dc, '8d8 cold', 6, { spell: true }),
  'Flame Strike': (c) => save('Flame Strike', 'dex', c.dc, '4d6 fire + 4d6 radiant', 3, { spell: true }),
  'Insect Plague': (c) => save('Insect Plague', 'con', c.dc, '4d10 piercing', 4, { spell: true }),
  Cloudkill: (c) => save('Cloudkill', 'con', c.dc, '5d8 poison', 4, { spell: true }),
  'Hold Monster': (c) => ({
    ...save('Hold Monster', 'wis', c.dc, null, 1, { spell: true, condition: { id: 'paralyzed', repeat: true } }),
    concentration: true,
  }),

  /* 6th level */
  'Chain Lightning': (c) => save('Chain Lightning', 'dex', c.dc, '10d8 lightning', 4, { spell: true }),
  'Circle of Death': (c) => save('Circle of Death', 'con', c.dc, '8d6 necrotic', 6, { spell: true }),
  Disintegrate: (c) => save('Disintegrate', 'dex', c.dc, '10d6+40 force', 1, { half: false, spell: true }),
  Harm: (c) => save('Harm', 'con', c.dc, '14d6 necrotic', 1, { spell: true }),

  /* 7th level */
  'Finger of Death': (c) => save('Finger of Death', 'con', c.dc, '7d8+30 necrotic', 1, { spell: true }),
  'Fire Storm': (c) => save('Fire Storm', 'dex', c.dc, '7d10 fire', 6, { spell: true }),
  'Delayed Blast Fireball': (c) => save('Delayed Blast Fireball', 'dex', c.dc, '12d6 fire', 4, { spell: true }),

  /* 8th and 9th level */
  Sunburst: (c) =>
    save('Sunburst', 'con', c.dc, '12d6 radiant', 8, { spell: true, condition: { id: 'blinded', repeat: true } }),
  'Incendiary Cloud': (c) => save('Incendiary Cloud', 'dex', c.dc, '10d8 fire', 4, { spell: true }),
  'Meteor Swarm': (c) => save('Meteor Swarm', 'dex', c.dc, '20d6 fire + 20d6 bludgeoning', 8, { spell: true }),
};

export const PLAYED_SPELLS: string[] = Object.keys(SPELLS);

/** The spell as something the simulator can use, or null if it is not one it plays. */
export function spellAction(name: string, ctx: SpellContext): Action | null {
  const make = SPELLS[name];
  return make ? make(ctx) : null;
}
