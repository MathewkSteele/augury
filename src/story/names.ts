/**
 * Names on the spot, made up here with no waiting: the thing a DM needs most often when the
 * players turn to someone nobody planned for.
 */
import type { Rng } from '../engine/rng';

const FIRST = [
  'Alys', 'Bram', 'Cass', 'Dorran', 'Edda', 'Fen', 'Garrick', 'Hesk', 'Ilsa', 'Jory', 'Kett', 'Lark', 'Maud', 'Nell', 'Osric',
  'Pell', 'Quill', 'Rook', 'Sabine', 'Tobin', 'Ula', 'Vesna', 'Wynn', 'Yorick', 'Zelda', 'Agna', 'Bastien', 'Corra', 'Dax',
  'Elsbet', 'Finch', 'Greta', 'Hobb', 'Ivo', 'Jessamy', 'Kaspar', 'Lio', 'Marrow', 'Nyx', 'Orla', 'Piet', 'Ressa', 'Sorrel',
  'Thea', 'Ulf', 'Vane', 'Wren', 'Ysolde',
];

const FAMILY = [
  'Ashdown', 'Blackwater', 'Coldbrook', 'Dunmore', 'Ember', 'Fallow', 'Greaves', 'Hollin', 'Ironside', 'Juniper', 'Kettle',
  'Larkspur', 'Mossgrave', 'Nettle', 'Oakes', 'Pike', 'Quarry', 'Reed', 'Saltmarsh', 'Thorne', 'Underhill', 'Vance', 'Weller',
  'Yarrow', 'Brindle', 'Crane', 'Drift', 'Fairweather', 'Gallow', 'Harrow', 'Marsh', 'Penhallow', 'Rusk', 'Stoat', 'Tallow',
  'Wick',
];

const SIGN_A = [
  'Drowned', 'Crooked', 'Silver', 'Sleeping', 'Rusty', 'Laughing', 'Golden', 'Broken', 'Lucky', 'Weeping', 'Salted', 'Blind',
  'Copper', 'Last', 'Green', 'Lame',
];

const SIGN_B = [
  'Lantern', 'Eel', 'Anchor', 'Goose', 'Kettle', 'Crown', 'Oar', 'Hound', 'Bell', 'Stag', 'Barrel', 'Fiddle', 'Moth', 'Pike',
  'Boot', 'Gull',
];

const pick = <T,>(xs: T[], rng: Rng): T => xs[Math.floor(rng() * xs.length)];

/** A first name and a family name, such as "Sabine Thorne". */
export function personName(rng: Rng = Math.random): string {
  return `${pick(FIRST, rng)} ${pick(FAMILY, rng)}`;
}

/** The sign over an inn, shop or boat, such as "The Drowned Lantern". */
export function signName(rng: Rng = Math.random): string {
  return `The ${pick(SIGN_A, rng)} ${pick(SIGN_B, rng)}`;
}

/** A handful of different names, none already used in the campaign. */
export function freshNames(make: (rng: Rng) => string, n: number, taken: string[], rng: Rng = Math.random): string[] {
  const used = new Set(taken.map((t) => t.toLowerCase()));
  const out: string[] = [];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const name = make(rng);
    // A new first word each time too, so "Bram Pike" and "Bram Reed" don't turn up together.
    const first = (s: string) => s.replace(/^The /, '').split(' ')[0].toLowerCase();
    if (used.has(name.toLowerCase()) || out.some((o) => first(o) === first(name))) continue;
    out.push(name);
    used.add(name.toLowerCase());
  }
  return out;
}
