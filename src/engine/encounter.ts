import { bookRating, type BookRating } from './rules';
import type { MonsterDef, PcDef } from './types';

/** Turn "3 goblins and an ogre" into individually named combatants. */
export function expandMonsters(groups: { def: MonsterDef; count: number }[]): MonsterDef[] {
  const out: MonsterDef[] = [];
  for (const g of groups) {
    for (let i = 1; i <= g.count; i++) {
      out.push(g.count > 1 ? { ...g.def, name: `${g.def.name} ${i}` } : g.def);
    }
  }
  return out;
}

export function rateByTheBook(party: PcDef[], monsters: MonsterDef[]): BookRating {
  return bookRating(
    party.map((p) => p.level),
    monsters.map((m) => m.xp),
  );
}
