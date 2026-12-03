# Augury

Augury is a companion app for running Dungeons & Dragons 5th edition, written
for someone who's never run a game before. It teaches you how to do it, keeps
track of your campaign while you play, and lets you check a fight before you
spring it on your players.

It runs in your browser on your own machine. Nothing is sent anywhere unless you
use the story partner and ask it a question.

## The screens

### Learn

Twenty short lessons that start at "what is this game" and end with a complete
first adventure you can run as written (Last Ferry to Hollowmere, five scenes
and one easy fight). Some lessons have a Try it button that sets something up
in the app, like a practice fight or an example campaign.

About 80 game words are explained in a glossary. Anywhere in the app, a word
with a dotted underline explains itself when you click it, and you can switch
that off on the Learn screen once you don't need it. Pressing `Ctrl+K` and
typing `what is initiative` does the same from anywhere.

### Story

This is where the campaign lives. You type a line for anything that happens and
press Enter:

    The party spared @Grik at the mill. #[The Black Hand]

`@name` tags a person, place, faction or thing, and `#thread` ties the line to a
plot line. Both get created the first time you type them, and if you rename one
later it's renamed everywhere.

Each line is a point, and every point has a kind: beat (something happened),
choice, clue, loose end, reward, meanwhile (something off screen) or idea
(something that might happen). Choices and loose ends stay open until you mark
them settled. Ideas sit in their own list and only join the story when you
press It happened.

Also on this screen:

- Threads can have a countdown clock that you fill in as a danger gets closer.
- People and factions have a description, something they want, a secret, and a
  setting for how they feel about the party.
- What next lists things you set up and haven't dealt with yet, like a clock
  that's nearly full, an open loose end, or someone nobody's mentioned for a
  couple of sessions.
- A twist picks at random from your own people and threads to suggest a
  complication.
- Last time gives you a recap of any session to read to the players. It leaves
  out the off-screen notes unless you ask for them.
- The Campaign menu saves and opens backup files, and copies the whole campaign
  as Markdown.

#### Planning a whole campaign

Press Plan a campaign on the Story screen and Claude writes one for you. You can
say what it's about in a line (or leave that empty), pick a feel, a length (about
3, 6 or 10 sessions), how many players and the starting level. A campaign takes
a few minutes to write; the first real one, six sessions long, took about three
and a quarter.

What you get: a pitch to read to the players, what's really going on (for you
only), the threads with their truths and clocks, a cast of people, places,
factions and things with wants and secrets, and every session laid out as three
to six scenes. Opening scenes and big reveals come with a few sentences to read
out. Fights come with monsters from Augury's list and a Check this fight button.

You can look the plan over before it goes in. It keeps everything you've already
written: a person or thread you added only gets its blanks filled in, and
anything that's happened stays as it is. Planning again replaces the scenes from
the last plan that haven't happened yet, but not your own ideas.

Claude picks the monsters, but it's bad at judging how dangerous a fight is. In
the first real campaign it planned, two of seven fights would have killed a
level 1 or 2 party about half the time, and the final fight was a walkover. So
Augury runs every planned fight through the simulator and resizes it: ordinary
fights end up no harder than Medium, and the last session's fights end up
between Medium and Hard. Each fight shows its rating, and a note says when it was
resized. A scene's text can still mention someone who was taken out of the
fight, so read the fights before you run them.

Planning uses the same route as the story partner (Claude Code or an API key).

#### Bending the plan after a session

Players never follow the plan, so after a session you can have Claude rewrite
the sessions still to come to fit what actually happened. It's offered when you
end a night on Game night, and as Bend it to fit what's happened on the plan at
the top of the Story screen. You can tell it things you didn't write down, or
where you'd like the story to go.

The rules it's given: what happened is fixed, anyone out of the story stays out
(and if your notes say someone died but they aren't marked as gone, it marks
them), choices come back around, a thread the party ignored gets worse and its
clock fills, and planned scenes nobody got to get worked in somewhere else or
dropped. It keeps the same central threat and about the same number of sessions.

Before anything changes you get a list of what Claude changed and why, then
every session old against new, every person and place that's new, changed or
gone (field by field), and every thread whose clock or truth moved. Augury works
that list out by comparing your campaign with the new plan, so it doesn't rely
on Claude to report its own changes. If a coming scene still has someone who's
gone in it, that's flagged. Fights are resized by the simulator, the same as when
planning. Keep the changes, try again, or leave the plan as it was. Keeping it
can be undone straight away.

Bending mid-session leaves the rest of tonight's scenes alone and starts from the
next session.

The first real bend was tested on a copy of Last Ferry where the party killed
Captain Orsk in session 1, with three players. It took about two and a half
minutes through Claude Code with Fable 5.2. Claude marked Orsk as gone from the
notes alone and added a "Who killed Captain Orsk?" thread with a clock. It gave
the garrison a new commander who served with Grell, and moved the unplayed toll
scene into the start of session 2.

### Game night

The screen to have open while you play. It's built from the session you're on
(the one Start session last moved to) and puts everything for it in one place,
so you don't have to jump between the other screens mid-game.

- At the top, the session's title and what's meant to happen in it. Before the
  very first session, the pitch to read to the players. After that, a reminder
  of what happened last time, to sum up in your own words.
- Tonight's planned scenes, one at a time, with numbered steps to jump between
  them. Each shows the words to read out in big type, how to run it, and who and
  where it involves, including what they want and their secrets. Threads it
  touches have their clock right there, with a button to fill a segment.
- A fight scene has Start this fight. That rolls initiative and puts it on Run a
  fight, and ending the fight brings you back to the same scene.
- It happened puts the scene into tonight's story and brings up the next one.
- On the right: the box for writing down what happens, with tonight's notes
  under it, help for when the players go off script, what's on the TV, and a row
  of dice.
- When you're done, We're done for tonight ends the session. Scenes you didn't
  get to move into the next session (you can untick that), and next time the
  screen opens on the new session. Then it offers to bend the plan to fit what
  happened.

The off-script help has four buttons. Someone new makes up a person for you to
play, with a name, a look, how they come across, a line to open with, what they
want and a secret, and Add to the cast keeps them. A place does the same for
somewhere the players wander into. What happens now? gives three things that
could happen next, each of which can go straight into tonight's story or be kept
for later. Just a name is instant and doesn't use Claude at all. There's also a
box for "they want to…", which gets you a quick ruling, and which roll to ask
for if one's needed.

These asks use the same notes and model as the story partner but think less, so
they're quick. Through Claude Code with Fable 5.2, the first real Someone new
took 5 seconds and the first What happens now? took 15. Each answer is built
from your notes and the scene you're on.

#### Characters for your players

Five ready-made level 1 characters written for Last Ferry to Hollowmere: Grell
Thane (half-orc fighter, used to work for Captain Orsk), Ama Ruel (human cleric,
sent to open up the old chapel), Lark Fennick (halfling rogue, whose debt the
Lantern Guild just bought), Ilyan Sorrel (high elf wizard, chasing the bell) and
Ruun Saltbreaker (dragonborn barbarian, looking for Tam). Each has a reason to be
on the last ferry that ties into the story, and a note for you on how it pays
off. The panel is open on Game night before session 1.

Print them one page each (the print window has a Print button; your notes aren't
on the printout). A sheet has every number the player needs, every feature and
spell in plain words, what to do on a turn, and what changes at levels 2 and 3.
They're built by the 2014 rules in the SRD: the standard array plus racial
bonuses, starting gear, SRD races and classes only. The tests check the sums,
and that the fight screens build the same armor class, hit points and
initiative from the same scores.

Tick who's playing and those characters become the party on the fight screens,
and the story partner, the planner and the off-script help are all told who they
are.

#### The TV

The TV screen button at the top opens a second window. Drag it onto the TV and
double-click it to fill the screen. It shows only what you send it, so nothing
secret gets out by accident:

- Show on the TV, on any words to read out (the pitch, a scene's read-aloud, a
  place made up off script). The players read along while you read it out.
- Pictures: choose one or drop it on the TV panel and it goes straight up. The
  last 40 stay in the browser so you can put them up again.
- A handout: type a letter, a notice or a page from a diary and it shows on
  parchment.
- During a fight, the initiative order, with monsters' health as a word rather
  than a number. If something else is showing, the two sit side by side.

### Plan a fight

You pick a party and some monsters, and Augury plays the fight out a few
thousand times and tells you how it tends to go: how often the party wins, how
often someone drops or dies, and how long it takes. It shows the official
difficulty rating next to its own, because the official one is often off.

### Run a fight

Turns the planned fight into an initiative tracker. Click a monster's attack to
roll it and Augury shows which characters it would hit. It keeps track of
rounds, recharge rolls, death saves, conditions and concentration.

The TV screen (see Game night) shows the turn order during a fight, and how hurt
the monsters look without giving away their numbers.

### Dice

The Dice button at the top opens a tray. There are one-click buttons for a d20,
and for a d20 with advantage or disadvantage. Or you can build a roll: click a
die to add it, right-click to take one away, and set a bonus. It shows every die,
greys out the one advantage throws away, and keeps the last few rolls. Rolls also
go into the Rolls list on Run a fight.

### Ctrl+K

Opens a bar that does a bit of everything. You can roll dice (`2d6+3`, `adv+5`,
`4d6kh3`), add a monster, look up a condition or a game word, or add a line to
the story with `note the mill burned down`.

## Running it as an app

Double-click **Augury** on the desktop, or find it in the Start menu. It opens in
its own window, with no tabs or address bar, and you don't need a terminal open.

What the shortcut does: it starts a small server in the background if it isn't
already running (`app/serve.mjs`, which serves the built app and the Claude
Code helper, only to this computer), then opens the app in Edge's app mode, or
Chrome's if there's no Edge. Node runs with no console window. Closing the
window leaves the server running quietly until you restart the computer, so the
next launch is instant. If something goes wrong starting it, a message box says
what.

To set it up, or after changing the code:

```powershell
npm run app:build     # builds the app into dist/ and the two small programs into app/
npm run app:install   # puts the shortcut on the desktop and in the Start menu
```

If the server's running when you build, `app:build` restarts it on the new code.

`npm run app:stop` stops the background server and `npm run app:remove` takes
the shortcuts away. The app and `npm run dev` use the same address
(localhost:5820), which keeps your saved campaign in one place, so stop one
before starting the other. If the app server's already running, `npm run dev`
says the port's taken.

### Where your campaign is saved

Two places, both as you go. There's no save button.

- In the app itself, in Edge's storage for it. This is the copy the app works
  from.
- As a file, `DocumentsAugury<campaign name>.json` (on this PC that's under
  OneDrive, so it's backed up too). The app sends the campaign to its server a
  moment after each change, and the server writes the file. It's the same
  format as a backup file, so Campaign > Open a backup file opens it.
  Campaign > Show the saved files opens the folder.

Before a save writes over a version from an earlier hour, that version is
copied into `DocumentsAuguryOlder copies`, so there's one copy for each hour
you worked, the last 48 of each campaign. If you save a mistake, open the copy
from before it.

If Edge's copy is ever lost (cleared browsing data, or a different Edge
profile), the Story screen offers the campaigns it finds in the folder, and one
click brings yours back. A campaign with nothing in it is never written to
disk, so a fresh start can't land on top of a real file.

`npm run dev` saves into `saves-dev/` in this folder instead, so test
campaigns stay away from real ones.

## Trying it on the web

There's a copy at https://mathewksteele.github.io/augury/ for anyone to try
without installing anything. It's rebuilt from `main` every time it's pushed (see
`.github/workflows/pages.yml`), and only goes up if the tests pass.

The web copy does everything except two things that need the app on your own
computer:

- The story partner, planning, bending the plan and the off-script help can't
  use a Claude login there. They need an Anthropic API key, pasted into the story
  partner's settings, and each question is billed to it.
- There's no saving to a file. The campaign is kept in that browser only, so save
  a backup from the Campaign menu now and then.

Everything someone does on the web copy stays in their own browser. Nobody else
sees it, you included.

## Working on it

```powershell
npm install
npm run dev      # http://localhost:5820
npm test
npm run typecheck
npm run import-srd   # rebuild the monster list from vendor/5e-database (add -- --all to list warnings)
npm run icons        # redraw the app icon into public/
```

## Your data

Everything's saved in your browser's local storage. That means clearing the
browser's site data wipes the campaign, so save a backup from the Campaign menu
now and then.

There's one campaign at a time. To switch, save a backup and open another. Undo
only covers the last deletion or replacement, and it doesn't survive a reload.

Pictures for the TV are kept in the browser's own database, not in the campaign
file, so a backup doesn't include them. Keep the originals.

## The story partner

An optional panel on the Story screen where you can ask Claude about your
campaign. It can get its answers two ways, and you pick in the panel's settings.

**Claude Code on this computer** is the default. If Claude Code is installed and
signed in, the partner works straight away, with no key, and it uses the
allowance on that Claude account instead of being billed per question. It only
works while the app is running from `npm run dev` (or `npm run preview`) on the
same machine as Claude Code, because a web page can't start programs and the dev
server does that part. Opened as plain files from somewhere else, it isn't
available and the panel says so.

**An Anthropic API key** works anywhere the app does. It calls Anthropic with the
official SDK straight from the browser, so there's no server in the middle. Get
a key from https://platform.claude.com/settings/keys, which is Anthropic's
developer site. It's billed separately from a Claude subscription and needs some
credit on it.

Things to know before you use either:

- Every question sends the instructions in `src/story/ai/brief.ts`, your whole
  campaign as text (secrets included), and the last few questions and answers.
  Nothing's sent at any other time. Past 300 points it sends the latest 300 in
  full plus anything still open from earlier, and the panel tells you.
- It uses Claude Fable 5.2 unless you pick something else. Opus 5.5 is half the
  price on the API, and Sonnet 5.5 and Haiku 5.5 are cheaper again. All of them
  are asked at medium effort. Through Claude Code, your plan has to include the
  model you pick, or you get an error saying so.
- It's told to suggest things and leave the deciding to you, to build on what's
  already in your notes, to say when it's made something up, and to keep secrets
  out of anything meant for the players. A suggestion you keep is saved as an
  idea. While "Explain game words" is on, it also explains terms as it goes.
- Answers can take a while. Fable thinks before it writes, and a question over a
  small campaign took about 40 seconds on the Claude Code route.

On the API key route:

- Each question is billed to your key. The panel shows the tokens used and a
  rough cost after every answer, worked out from list prices typed into
  `src/story/ai/client.ts` in November 2026, so Anthropic's site is the place
  for the exact figure. A single answer is capped at 16,000 output tokens.
- The key's kept in `localStorage` under `augury-ai`, unencrypted. It's left
  out of backups and the Markdown export, but anyone who can use the browser
  profile can read it. Forget the key removes it.
- If Claude declines a question, Anthropic may pass it to another model, and the
  panel says which one answered. That doesn't apply to Haiku.

On the Claude Code route:

- The helper in `server/claudeCode.ts` runs `claude -p` for each question. Claude
  Code is started with every tool switched off, no MCP servers, no settings
  files and no slash commands, from an empty temp folder, so all it can do is
  send text back. A note in your campaign that says "delete my files" has
  nothing to act with.
- The helper only answers requests for localhost that come from the Augury page
  (it checks the host, the origin, and a header another site can't add), takes
  one question at a time, caps what it'll accept, and stops Claude Code if a
  question runs past five minutes or you close the page.
- API-key variables are stripped from Claude Code's environment, so it always uses
  the signed-in account and never quietly bills a key.
- It uses whichever account Claude Code is signed in to. The settings panel
  shows the plan, so you can see which one that is.

The tests cover the API route against a fake network, and the helper against a
fake `claude` program (`server/fake-claude.mjs`): who it answers, what it's
allowed to start, each kind of error, the time limit, and stopping Claude Code
when the page walks away. The API route hasn't been run against the live API with
a real key. The Claude Code route has been run for real.

## What the rest doesn't do

What next and twists don't use AI. What next is a fixed set of rules applied to
your notes, and the app lists them. A twist is a random draw. They only know
what you typed, so a thread nobody tagged will look quiet even if the whole
session was about it.

The course teaches the 2014 rules (the SRD 5.1), which is what the monsters use.
The free rules on D&D Beyond are the 2024 revision now. The two are close, and
the course mentions it where it matters. The advice about running a table is one
reasonable way to do it, and there are others. The course doesn't make
characters, so players need their own sheets.

Two fights in the course are quoted with numbers (three bandits and four
goblins). A test re-runs both, so the lesson can't drift away from what the app
shows.

## How far to trust the simulator

It's a model and it leaves things out. The app lists its assumptions under What
this assumes, each stat block lists what the simulator skips for that monster,
and every result names what's missing for the monsters in the current fight.
The main gaps:

- There's no map, so position, flying, cover and range don't exist.
- Characters are generic builds for their class and level with typical magic
  gear. There are no feats, subclass tricks or control spells. Above level 10
  this makes the party look weaker than it is.
- Monsters that win with spells and tricks (lich, vampire) come out weaker than
  they should. Monsters that win with raw damage (dragons) don't have that
  problem.
- How many characters a breath weapon catches depends on the Formation setting.
- Imported monsters are only as good as what the importer could read. A roper
  fights with its bite alone because its tendrils are grapples. Six records
  (frog, sea horse, shrieker, rug of smothering, and the vampire's bat and mist
  forms) have nothing the simulator can play.
- Monster spellcasters use a fixed list of damage spells in
  `src/data/srd/spells.ts`. Any spell left out is named on the stat block.

## Where the monsters come from

All 334 monster records in the SRD 5.1, taken from the open
[5e-database](https://github.com/5e-bits/5e-database) project. The file is kept
in `vendor/5e-database/` and pinned to one commit (`SOURCE.md` in that folder
has the details).

`npm run import-srd` reads the SRD's wording in each record, things like "+4 to
hit … 7 (2d4 + 2) piercing damage", and writes `src/data/srd.generated.json`. It
goes by the wording because the dataset's pre-parsed fields have a few mistakes
in them, and it prints a warning wherever the two disagree.

73 monsters are also built by hand in `src/data/bestiary.ts`, with details tuned
for the simulator, and those replace the imported version of the same creature.
A test checks every number in them against the SRD. The handful of differences
that are allowed are listed in `src/data/srd/srd.test.ts` with the reason for
each.

The other 261 are used as imported. Their stat blocks say so, and list in the
SRD's own words whatever the importer couldn't turn into something the simulator
plays, such as grapples, swallows, charms, curses, auras and anything that
depends on movement.

## Layout

| Path | What |
| --- | --- |
| `src/learn/` | The course (`lessons.ts`), the glossary (`glossary.ts`), the first adventure (`starter.ts`), the ready-made characters (`heroes.ts`), and reading progress (`store.ts`). |
| `src/story/` | The campaign: points, threads and people (`campaign.ts`), the `@`/`#` text (`text.ts`), what next and twists (`next.ts`), recap and export (`recap.ts`), campaign plans (`plan.ts`), bending a plan to fit what happened (`bend.ts`), resizing planned fights (`tune.ts`), saving to disk (`disk.ts`), game night (`night.ts`), who's playing (`party.ts`) and names on the spot (`names.ts`). |
| `src/story/ai/` | The story partner: what Claude is told (`brief.ts`), the API call and the Claude Code call (`client.ts`), the settings and the conversation (`partner.ts`), the campaign planner (`planner.ts`), bending the plan (`bender.ts`), and the quick asks on Game night (`offscript.ts`). |
| `server/` | The Claude Code helper (`claudeCode.ts`), saving campaigns as files (`saves.ts`), the app server that runs without Vite (`serve.ts`), what the shortcut runs (`launch.ts`), and the fake `claude` the tests use. |
| `scripts/` | Building the app and its shortcut, drawing the icon, and importing the SRD. |
| `app/` | The built server and launcher. Generated by `npm run app:build`. |
| `src/engine/` | Dice, rules tables, and the simulator (`sim.ts`). No UI imports. |
| `src/data/bestiary.ts` | 73 monsters built by hand, checked against the SRD by the tests. |
| `src/data/srd/` | The importer (`convert.ts`), its spell list, and the cross-check. |
| `src/data/srd.generated.json` | All 334 SRD monsters as imported. Generated, so don't edit it. |
| `vendor/5e-database/` | The source data, as downloaded. |
| `scripts/import-srd.mjs` | Runs the importer. |
| `src/data/kits.ts` | The twelve classes as level-scaled stat blocks. |
| `src/ui/` | React screens. `icons.tsx` holds the line drawings, `DiceTray.tsx` the dice, `HeroSheet.tsx` the character sheets, `PlayerView.tsx` the TV window and `screen.ts` what it shows (pictures in IndexedDB). |
| `src/styles.css`, `src/gilding.css` | The first has layout, colours and type. The second has the fantasy look (frames, gilding, parchment) and loads after it. |
| `src/store.ts` | Party, encounter and fight state, saved to `localStorage` (`augury`). |
| `src/story/store.ts` | The campaign, saved separately (`augury-story`). |

## Toolchain note

This project is pinned to **Vite 7**. Vite 8 bundles with Rolldown, and
Rolldown's native binary is unsigned, which Windows Application Control blocks
on the machine this was built on. Its WebAssembly fallback can't resolve Windows
drive paths either. Vite 7's esbuild and Rollup binaries load fine, so check
that before upgrading past 7.

## A note on the writing

The lessons and the text on screen are meant to read like a person talking you
through it. If you add to them, use contractions and plain words, and skip the
slogans. There's a test in `src/learn/learn.test.ts` that catches the stiffest
phrasings.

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
