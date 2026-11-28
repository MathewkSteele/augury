# Augury

A DM command deck for 5e. Its trick: it plays your encounter out a few thousand
times before you run it and tells you what actually tends to happen, instead of
trusting the XP budget.

## What it does

- **Read the omens.** Build a party and an encounter. Augury simulates the fight
  (initiative, attacks, saves, conditions, death saves, legendary actions, spell
  slots) and reports the odds: party wins, total party kill, who drops, who dies,
  how many rounds, how much it costs them. It puts that next to the by-the-book
  rating so you can see where the book is wrong.
- **Run the table.** One click turns the encounter into an initiative tracker.
  Click a monster's action to roll it; Augury shows which characters the roll
  hits and applies the damage. Recharge abilities are rolled at the start of the
  monster's turn. Death saves, conditions, concentration checks and legendary
  actions are tracked.
- **Command bar** (`Ctrl+K` or `/`). Type `2d6+3`, `adv+5`, `4d6kh3`, a monster
  name, a condition, or `next`.
- **Player screen.** A second window for the TV: turn order, and monster health
  as a word ("Bloodied") rather than a number.

Everything is saved in the browser. Nothing leaves the machine.

## Run it

```powershell
npm install
npm run dev      # http://localhost:5820
npm test         # engine, class kits, the SRD import, and every monster through the simulator
npm run typecheck
npm run import-srd   # rebuild the monster list from vendor/5e-database (add -- --all to list warnings)
```

## Where the monsters come from

All 334 monster records of the SRD 5.1, from the open
[5e-database](https://github.com/5e-bits/5e-database) project. The file is vendored at
`vendor/5e-database/` and pinned to one commit (see `SOURCE.md` there).

- `npm run import-srd` reads the SRD wording in each record ("+4 to hit … 7 (2d4 + 2)
  piercing damage … DC 11 Strength saving throw or be knocked prone") and writes
  `src/data/srd.generated.json`. It reads the wording, not the dataset's derived fields,
  because those have a few slips; every disagreement is printed as a warning.
- 73 monsters are also built by hand in `src/data/bestiary.ts`, with riders, targets and
  spell lists tuned for the simulator. Those replace the imported version of the same
  creature. A test compares every number in them with the SRD-derived block; the only
  differences allowed are listed in `src/data/srd/srd.test.ts` with the reason for each.
- The other 261 are used as imported. Their stat block says so, and lists in the SRD's own
  words everything the importer could not turn into something the simulator plays:
  grapples and swallows, charms, curses, auras, anything that depends on movement.

## How honest is the simulator?

It is a model, and it says so. The assumptions are listed in the app under
"What this assumes", every stat block lists the features the simulator skips,
and the verdict shows the blind spots for the monsters in the current fight.
The big ones:

- No map. Position, flight, cover and range are ignored.
- Characters are generic builds per class and level with typical magic gear.
  No feats, no subclass tricks, no control magic. Above level 10 this
  undersells the party.
- Monsters that rely on spells and tricks rather than damage (lich, vampire)
  are undersold. Monsters that rely on raw damage (dragons) are not.
- How much of the party one breath weapon catches is the Formation setting.
- Imported monsters are only as good as what the importer could read. A roper is played
  as its bite alone, because its tendrils are grapples. Six records (frog, sea horse,
  shrieker, rug of smothering, and a vampire's bat and mist forms) have no action the
  simulator can play at all.
- Monster casters use a fixed list of damage spells (`src/data/srd/spells.ts`). Every
  spell left out is named on the stat block.

## Layout

| Path | What |
| --- | --- |
| `src/engine/` | Dice, rules tables, and the simulator (`sim.ts`). No UI imports. |
| `src/data/bestiary.ts` | 73 monsters built by hand, checked against the SRD by the tests. |
| `src/data/srd/` | The importer (`convert.ts`), its spell list, and the cross-check. |
| `src/data/srd.generated.json` | All 334 SRD monsters as imported. Generated; do not edit. |
| `vendor/5e-database/` | The source data, as downloaded. |
| `scripts/import-srd.mjs` | Runs the importer. |
| `src/data/kits.ts` | The twelve classes as level-scaled stat blocks. |
| `src/ui/` | React screens. |
| `src/store.ts` | App state, saved to `localStorage`. |

## Toolchain note

This project is pinned to **Vite 7**. Vite 8 bundles with Rolldown, whose
unsigned native binary is blocked by Windows Application Control on the machine
this was built on, and Rolldown's WebAssembly fallback cannot resolve Windows
drive paths. Vite 7's esbuild and Rollup binaries load fine. Do not upgrade
Vite past 7 without checking that first.

## Legal

This work includes material taken from the System Reference Document 5.1
("SRD 5.1") by Wizards of the Coast LLC, available at
https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is
licensed under the Creative Commons Attribution 4.0 International License,
available at https://creativecommons.org/licenses/by/4.0/legalcode.

The monster records in `vendor/5e-database/` are from the 5e-database project
(https://github.com/5e-bits/5e-database), copyright Adrian Padua and Christopher Ward,
used under the MIT License. The license text is in `vendor/5e-database/LICENSE.md`.

Augury is an independent tool. It is not affiliated with, endorsed, sponsored
or approved by Wizards of the Coast.
