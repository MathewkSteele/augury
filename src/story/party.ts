import { HEROES, heroAbout } from '../learn/heroes';
import type { Campaign } from './types';

/** Which ready-made characters are in the party. */
export function playing(c: Campaign): string[] {
  return (c.party ?? []).map((m) => m.hero).filter((id): id is string => !!id && HEROES.some((h) => h.id === id));
}

/**
 * Puts exactly these ready-made characters in the party, in the order they're listed in.
 * Anyone in the party who isn't a ready-made character stays.
 */
export function setPlaying(c: Campaign, ids: string[]): Campaign {
  const own = (c.party ?? []).filter((m) => !m.hero);
  const heroes = HEROES.filter((h) => ids.includes(h.id)).map((h) => ({
    name: h.name,
    about: heroAbout(h),
    hero: h.id,
  }));
  const party = [...own, ...heroes];
  const same = JSON.stringify(party) === JSON.stringify(c.party ?? []);
  if (same) return c;
  const next: Campaign = { ...c, party };
  if (!party.length) delete next.party;
  return next;
}
