# Augury

A dungeon master's companion for 5e, built for someone who has never run a game.
It teaches you how to do it, explains its own words as you go, and then helps
you do it: you type what happens as it happens, and it keeps the threads, the
people and the promises, and tells you what is overdue before the next session.
It also plays a fight out a few thousand times before you run it, and runs the
turn order at the table.

## What it does

- **Learn.** The first screen. A course of 20 short lessons, from "what is this
  game" to running a good table, ending with a complete first adventure to run
  ("Last Ferry to Hollowmere": five scenes, one gentle fight).
  - Lessons have "Try it" buttons that set things up in the app: a practice
    fight, the first adventure, an example campaign three sessions in.
  - Every game word and every Augury word is in a glossary of about 80 entries.
    Words with a dotted underline open their explanation where they stand, on
    every screen. Turn that off on the Learn screen once you no longer need it.
  - `Ctrl+K`, then `what is initiative`, explains a word from anywhere.
- **Story.** Type a point and press Enter: "The party
  spared @Grik at the mill. #[The Black Hand]". `@name` tags a person, place,
  faction or thing and `#thread` ties the point to a plot line; both are created
  the first time you type them, and renaming one renames it everywhere.
  - A point is a beat, a choice, a clue, a loose end, a reward, or a "meanwhile"
    (something that happened off screen). Choices and loose ends stay open until
    you mark them paid off. Start a line with `!` or `?` to make one.
  - A thread can carry a countdown clock ("the ritual completes") that you tick.
  - People and factions have a one-line description, what they want, a secret,
    and how they stand toward the party.
  - **What next** lists what you set up and have not paid off: a clock about to
    strike, open loose ends and choices, threads and people that have gone
    quiet, secrets no clue points at. **A twist** shuffles your own cast and
    threads into a complication.
  - **Last time** is a recap of any session to read to the players, with
    off-screen notes left out unless you ask for them.
  - An **idea** is a point that has not happened yet. Ideas sit in their own
    list above the sessions, stay out of recaps and out of "what next", and
    move into the current session when you press "It happened".
  - **Story partner** (optional, off until you give it a key). Claude reads the
    campaign and answers from it: what could happen next, how a loose end could
    come due, how to play a character, a recap in prose, or anything you type.
    Each suggested line has a Keep button that saves it as an idea. See "The
    story partner" below for what it sends and what it costs.
  - `Ctrl+K`, then `note the mill burned down`, adds a point from any screen.
    Ending a fight on the table adds a line about it.
  - The Campaign menu saves and opens backup files and copies the whole
    campaign as Markdown.
- **Plan a fight.** Build a party and an encounter. Augury simulates the fight
  (initiative, attacks, saves, conditions, death saves, legendary actions, spell
  slots) and reports the odds: party wins, total party kill, who drops, who dies,
  how many rounds, how much it costs them. It puts that next to the by-the-book
  rating so you can see where the book is wrong.
- **Run a fight.** One click turns the encounter into an initiative tracker.
  Click a monster's action to roll it; Augury shows which characters the roll
  hits and applies the damage. Recharge abilities are rolled at the start of the
  monster's turn. Death saves, conditions, concentration checks and legendary
  actions are tracked.
- **Command bar** (`Ctrl+K` or `/`). Type `2d6+3`, `adv+5`, `4d6kh3`, a monster
  name, a condition, a game word, `next`, or `note …` for the story.
- **Player screen.** A second window for the TV: turn order, and monster health
  as a word ("Bloodied") rather than a number.

Everything is saved in the browser. Nothing leaves the machine unless you set up
the story partner and ask it something. Saving in the browser also means that
clearing the browser's site data erases the campaign: save a backup file from
the Campaign menu now and then.

## Run it

```powershell
npm install
npm run dev      # http://localhost:5820
npm test         # the story rules, engine, class kits, the SRD import, and every monster through the simulator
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

## What the course is, and is not

- The rules it teaches are the 2014 fifth edition rules in the SRD 5.1, the same
  ones the monsters come from. The free rules on D&D Beyond are now the 2024
  revision. The two are close, and the course says so where it matters.
- The advice on running a table is common practice among game masters, written
  for this app. It is one good way to run a game, not the only one.
- It is reading, with things to try. It does not test you, and it cannot watch
  your table. The story partner, if you set it up, coaches from your own notes
  while "Explain game words" is on.
- Two fights are quoted with numbers (three bandits, four goblins). A test
  re-runs both through the simulator, so the text cannot drift from what the
  app shows.
- It does not make characters. Players need their own sheets.

## What the story screen does not do

- "What next" and twists do not write the story. "What next" is a fixed set of
  rules read off your own notes (the app lists them under "How this list is
  worked out"), and a twist is a random draw from your own cast and threads.
  Neither uses AI. The story partner is the only part that does, and it is
  optional.
- It only knows what you typed. A thread nobody tagged looks quiet even if the
  whole session was about it.
- One campaign at a time. To switch, save a backup file and open another.
- Undo covers the last deletion or replacement only, and does not survive a
  reload.

## The story partner

An optional panel on the Story screen that asks Claude about your campaign. It
uses the official Anthropic SDK from the browser with **your own API key**;
there is no server in between.

- **Setting it up.** Press "Set up" in the panel and paste a key. Keys are made
  at https://platform.claude.com/settings/keys. That is Anthropic's developer
  console: it bills separately from a Claude subscription and needs credit on
  it.
- **What is sent.** On each ask: the instructions in `src/story/ai/brief.ts`,
  your campaign written out as text (threads and their truths, people and their
  secrets, every point, your ideas, and the "what next" list), and the last few
  questions and answers in the panel. Nothing is sent at any other time.
  Campaigns over 300 points send the latest 300 in full plus whatever is still
  open from earlier, and the panel says so.
- **What it costs.** Each ask is billed to your key. The panel shows the tokens
  used after every answer and an estimate in cents. The estimate uses list
  prices typed into `src/story/ai/client.ts` in November 2026, so treat it as a
  guide; Anthropic's console has the real figure. One answer is capped at
  16,000 output tokens.
- **Which model.** Claude Fable 5.2 by default, Anthropic's most capable and
  its most expensive. The settings also offer Opus 5.5 (half the price), Sonnet
  5.5 and Haiku 5.5. Every model is asked at `medium` effort, the level meant
  for interactive work.
- **Where the key is kept.** In this browser's `localStorage` under
  `augury-ai`, not encrypted. It is not in backup files or the Markdown export.
  Anyone who can use the browser profile can read it. "Forget the key" removes
  it.
- **If Claude declines a question.** For every model except Haiku, the request
  opts in to Anthropic's server-side fallback, so a declined ask may be answered
  by another model. The panel names the model when that happens.
- **What it is told to do.** Propose, not decide; build on what is already in
  your notes; say when something is its own invention; keep "truth", "secret"
  and off-screen notes out of anything meant for the players. Its answers are
  suggestions. Nothing enters the story unless you keep it, and a kept line is
  an idea until you say it happened.

The tests run the real SDK against a stand-in for the network: the request it
builds, a streamed answer, a mid-answer fallback, a refusal, and each kind of
error.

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
| `src/learn/` | The course (`lessons.ts`), the glossary (`glossary.ts`), the first adventure (`starter.ts`), and reading progress (`store.ts`). |
| `src/story/` | The campaign: points, threads, people (`campaign.ts`), the `@`/`#` text (`text.ts`), "what next" and twists (`next.ts`), recap and export (`recap.ts`). No UI imports. |
| `src/story/ai/` | The story partner: what Claude is told (`brief.ts`), the API call (`client.ts`), the key and the conversation (`partner.ts`). |
| `src/engine/` | Dice, rules tables, and the simulator (`sim.ts`). No UI imports. |
| `src/data/bestiary.ts` | 73 monsters built by hand, checked against the SRD by the tests. |
| `src/data/srd/` | The importer (`convert.ts`), its spell list, and the cross-check. |
| `src/data/srd.generated.json` | All 334 SRD monsters as imported. Generated; do not edit. |
| `vendor/5e-database/` | The source data, as downloaded. |
| `scripts/import-srd.mjs` | Runs the importer. |
| `src/data/kits.ts` | The twelve classes as level-scaled stat blocks. |
| `src/ui/` | React screens. `icons.tsx` holds the line drawings. |
| `src/styles.css`, `src/gilding.css` | Layout, colours and type in the first; the fantasy look (frames, gilding, parchment) in the second, loaded after it. |
| `src/store.ts` | Party, encounter and fight state, saved to `localStorage` (`augury`). |
| `src/story/store.ts` | The campaign, saved separately (`augury-story`). |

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

The typefaces (Cinzel, Cinzel Decorative, Alegreya and Alegreya Sans) are bundled
from the Fontsource packages under the SIL Open Font License 1.1, so the app
doesn't fetch fonts from anyone's server.

Augury is an independent tool. It is not affiliated with, endorsed, sponsored
or approved by Wizards of the Coast.
