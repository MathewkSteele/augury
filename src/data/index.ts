import type { ConditionId, MonsterDef } from '../engine/types';
import { BESTIARY } from './bestiary';
import { SRD_ID } from './srd/crosscheck';
import generated from './srd.generated.json';

/** Every SRD 5.1 monster, read from the SRD wording by `npm run import-srd`. */
export const SRD_MONSTERS = generated as unknown as MonsterDef[];

/**
 * The full list. A hand-built monster replaces the imported one of the same creature: it is
 * tuned for the simulator, and the tests hold its numbers to the SRD's.
 */
const handBuilt = new Set(BESTIARY.map((m) => SRD_ID[m.id] ?? m.id));
export const MONSTERS: MonsterDef[] = [...BESTIARY, ...SRD_MONSTERS.filter((m) => !handBuilt.has(m.id))].sort(
  (a, b) => a.cr - b.cr || a.name.localeCompare(b.name),
);
export const MONSTER_BY_ID = new Map<string, MonsterDef>(MONSTERS.map((m) => [m.id, m]));

/** Name search: prefix matches first, then word starts, then anywhere. `cr 5` or `cr 1/4` lists a challenge rating. */
export function searchMonsters(query: string, limit = 400): MonsterDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return MONSTERS.slice(0, limit);
  const cr = /^cr\s*(\d+)(?:\s*\/\s*(\d+))?$/.exec(q);
  if (cr) {
    const want = Number(cr[1]) / Number(cr[2] ?? 1);
    return MONSTERS.filter((m) => m.cr === want).slice(0, limit);
  }
  const scored: { m: MonsterDef; s: number }[] = [];
  for (const m of MONSTERS) {
    const name = m.name.toLowerCase();
    let s = -1;
    if (name === q) s = 0;
    else if (name.startsWith(q)) s = 1;
    else if (name.split(/\s+/).some((w) => w.startsWith(q))) s = 2;
    else if (name.includes(q)) s = 3;
    else if (m.type.toLowerCase().includes(q)) s = 4;
    if (s >= 0) scored.push({ m, s });
  }
  scored.sort((a, b) => a.s - b.s || a.m.cr - b.m.cr || a.m.name.localeCompare(b.m.name));
  return scored.slice(0, limit).map((x) => x.m);
}

export const CONDITIONS: Record<ConditionId, string> = {
  blinded: "Can't see. Its attacks have disadvantage; attacks against it have advantage.",
  charmed: "Can't attack the charmer, who has advantage on social checks against it.",
  deafened: "Can't hear, and fails any check that needs hearing.",
  frightened: "Disadvantage on attacks and checks while the source is in sight. Can't move closer to it.",
  grappled: 'Speed 0.',
  incapacitated: 'No actions or reactions.',
  invisible: "Can't be seen. Its attacks have advantage; attacks against it have disadvantage.",
  paralyzed:
    "Incapacitated; can't move or speak. Fails Str and Dex saves. Attacks against it have advantage, and hits from within 5 ft. are crits.",
  petrified:
    'Turned to stone. Incapacitated, fails Str and Dex saves, resists all damage. Attacks against it have advantage.',
  poisoned: 'Disadvantage on attacks and ability checks.',
  prone:
    'Disadvantage on attacks. Attacks from within 5 ft. have advantage against it; from farther, disadvantage. Standing costs half its movement.',
  restrained: 'Speed 0. Its attacks have disadvantage; attacks against it have advantage. Disadvantage on Dex saves.',
  stunned: "Incapacitated; can't move. Fails Str and Dex saves. Attacks against it have advantage.",
  unconscious:
    'Incapacitated and prone; drops what it holds. Fails Str and Dex saves. Attacks have advantage, and hits from within 5 ft. are crits.',
};
