/**
 * The course: how to run the game, starting from never having played.
 *
 * Text may mark a glossary term as [[id]] or [[id|words to show]], and bold as **words**.
 * Rules follow the fifth edition rules in the SRD 5.1 (the 2014 rules).
 *
 * On the voice: this is meant to read like someone who runs games talking a friend
 * through it. Contractions, plain words, no slogans. If a sentence sounds like a poster,
 * rewrite it.
 */

export type Try =
  | { kind: 'go'; tab: 'story' | 'plan' | 'table'; label: string; note?: string }
  | { kind: 'command'; label: string; note?: string }
  | { kind: 'fight'; level: number; groups: { monsterId: string; count: number }[]; label: string; note?: string }
  | { kind: 'starter'; label: string; note?: string }
  | { kind: 'example'; label: string; note?: string };

export type Block =
  | { p: string }
  | { h: string }
  | { list: string[] }
  | { steps: string[] }
  /** words the DM could say out loud */
  | { say: string[]; label?: string }
  /** a worked example or an aside */
  | { box: string[]; title: string }
  | { table: { head: string[]; rows: string[][] } }
  | { tryIt: Try };

export interface Lesson {
  id: string;
  part: string;
  title: string;
  /** reading time */
  minutes: number;
  /** what the lesson covers, in a sentence */
  gist: string;
  blocks: Block[];
}

export const PARTS: { id: string; title: string; about: string }[] = [
  { id: 'game', title: 'The game', about: 'What D&D is and the few rules you’ll use all the time.' },
  { id: 'fights', title: 'Fights', about: 'How combat works and how to keep it fair.' },
  { id: 'prep', title: 'Preparing', about: 'What to get ready before a session.' },
  { id: 'table', title: 'At the table', about: 'Running the night itself.' },
  { id: 'after', title: 'After the session', about: 'Keeping the story going between games.' },
  { id: 'first', title: 'Your first game', about: 'A whole first session you can run as written.' },
];

export const LESSONS: Lesson[] = [
  // ------------------------------------------------------------------ the game
  {
    id: 'what-is-dnd',
    part: 'game',
    title: 'What this game is and what you do in it',
    minutes: 3,
    gist: 'What D&D actually is, and what the DM’s job comes down to.',
    blocks: [
      {
        p: 'Dungeons & Dragons is a few friends sitting around making up a story together, with dice to settle the uncertain bits. Each player runs one character, a hero in a fantasy world. You run everything else: the weather, the innkeeper, the dragon. That makes you the [[dm]].',
      },
      {
        p: 'In practice the whole evening is one small loop that repeats. You tell the players what’s in front of them, they tell you what their characters do, and you tell them what happens. If it’s obvious what happens, you just say it. If it could go either way, somebody rolls a die. Then you’re back at the start with a slightly different situation.',
      },
      {
        title: 'What that sounds like',
        box: [
          'You: “The bridge is a single rope, slick with spray. There’s a lantern swinging on the far side, like someone’s signalling. What do you do?”',
          'Player: “I tie myself to the post first, then cross.”',
          'You: “Smart. Roll a d20 and add your Dexterity.” She rolls a 14. “You slip once, the rope catches you, and you’re across. The lantern goes out.”',
        ],
      },
      { h: 'Stuff new DMs worry about' },
      {
        p: 'You aren’t playing against the players. You do run the monsters, and the monsters do try to win, but what you’re after is everyone at the table having a good night, and that includes the players winning most of the time.',
      },
      {
        p: 'You also don’t need to know the rules. A handful come up constantly and this course covers those first. The rest you’ll either look up or make up on the spot, and every DM does both.',
      },
      {
        p: 'And you don’t need a script. A script is worse than nothing, because the players won’t follow it. What helps is having a situation, some people in it who want things, and a rough idea of what happens if nobody interferes. There’s a lesson on that later.',
      },
      { h: 'What a good DM does' },
      {
        p: 'Mostly a good DM makes sure the players’ decisions change things, gives everybody a turn at being the centre of attention, and doesn’t let the game bog down. Knowing the rules cold and doing voices are nice extras, and plenty of great DMs do neither.',
      },
      {
        p: 'The lessons are short and they go in order. Some have a Try it button that sets something up in the app so you can poke at it. The last one is a complete first adventure you can run as written. Any word with a dotted line under it will explain itself if you click it.',
      },
    ],
  },
  {
    id: 'the-one-roll',
    part: 'game',
    title: 'The one roll that runs everything',
    minutes: 4,
    gist: 'How dice rolls work. Nearly every rule in the game is a variation on this.',
    blocks: [
      {
        p: 'When a character tries something that might not work, the player rolls a [[d20|d20]], adds a number from their sheet (the [[modifier]]), and you compare the total to a target. If they meet it or beat it, the thing works. That’s most of the rulebook, and what changes from case to case is what the target is.',
      },
      {
        table: {
          head: ['What they’re trying', 'The roll is called', 'The target is'],
          rows: [
            ['Anything uncertain, like climbing, lying or picking a lock', '[[check|an ability check]]', 'a [[dc|DC]] you pick'],
            ['Hitting someone', '[[attack-roll|an attack roll]]', 'the target’s [[ac|Armor Class]]'],
            ['Resisting something, like poison or a fireball', '[[save|a saving throw]]', 'a DC that comes with the danger'],
          ],
        },
      },
      { h: 'Picking the number' },
      {
        p: 'For ability checks you choose the DC yourself. Use 10 for something easy, 15 for something moderately hard and 20 for something properly hard, and don’t agonise about the gaps. For a sense of scale, a brand new character who’s good at the thing adds about +5, so a DC 15 is roughly a coin flip for them. Decide the number before the die lands, otherwise you’ll end up deciding based on what they rolled.',
      },
      { h: 'When to skip the roll' },
      {
        p: 'If there’s nothing interesting about failing, don’t roll. The classic mistake is making players roll to find a clue the adventure can’t continue without, and then having to invent a reason they find it anyway. Just give it to them. The same goes for things that plainly can’t work. Say so up front, because if you let them roll and they get a 20, you’ve got an argument on your hands.',
      },
      { h: 'Advantage and disadvantage' },
      {
        p: 'If the situation is in the character’s favour, tell the player to roll with [[advantage]], which means rolling two d20s and using the higher. If it’s against them, it’s [[disadvantage]], two dice and the lower. You’ll use this constantly because it saves you looking anything up. A player comes up with a smart plan, they get advantage. Someone’s picking a lock in the dark with a hangover, that’s disadvantage.',
      },
      {
        label: 'Things you might say',
        say: ['“That sounds risky. Give me a Dexterity check.”', '“You’ve got the high ground and he hasn’t seen you. Roll with advantage.”', '“You don’t need to roll for that, it just works.”'],
      },
      {
        tryIt: {
          kind: 'command',
          label: 'Open the roller',
          note: 'Type adv+3 and press Enter to roll a d20 with advantage and add 3. Try 2d6+3 as well, and dis for disadvantage.',
        },
      },
    ],
  },
  {
    id: 'characters',
    part: 'game',
    title: 'What’s on a character sheet',
    minutes: 4,
    gist: 'The numbers on a player’s character sheet and what you’ll use them for.',
    blocks: [
      {
        p: 'Every player has a character sheet, and you don’t have to know what’s on each one. It helps to know what the main numbers are, though, partly because monsters are built out of the same ones.',
      },
      {
        p: 'The six [[ability|ability scores]] are Strength, Dexterity, Constitution, Intelligence, Wisdom and Charisma. Each comes with a modifier, somewhere between −1 and +4 for a starting character, and the modifier is the bit that gets added to dice rolls. The score itself hardly ever matters.',
      },
      {
        p: '[[class|Class]] is what kind of adventurer they are (fighter, wizard, rogue and so on) and [[level]] is how experienced, starting at 1. The [[proficiency|proficiency bonus]] is an extra +2 at low levels that gets added to anything the character is trained in, which covers their weapons, a few [[skill|skills]] and a couple of kinds of saving throw.',
      },
      {
        p: 'Then there are the two numbers you’ll hear most in a fight. [[hp|Hit points]] are how much damage a character can take before they drop, and a level 1 character only has about 8 to 12, so they’re fragile. [[ac|Armor Class]] is what an enemy has to roll to hit them. Someone in robes is around 12 and someone in heavy armour with a shield is 16 to 18.',
      },
      { h: 'Which ability to ask for' },
      {
        p: 'Players will ask whether they can do things, and mostly the answer is yes, roll for it. Then you need to name an ability. Go with whatever seems closest and don’t worry about getting it wrong.',
      },
      {
        table: {
          head: ['They want to', 'Ask for'],
          rows: [
            ['Lift, shove, climb, break something', 'Strength'],
            ['Sneak, balance, pick a lock, dodge', 'Dexterity'],
            ['Hold their breath, march all night, shrug off poison', 'Constitution'],
            ['Recall a fact, work out a puzzle, search carefully', 'Intelligence'],
            ['Notice something, sense a lie, follow tracks', 'Wisdom'],
            ['Persuade, bluff, intimidate, perform', 'Charisma'],
          ],
        },
      },
      {
        title: 'Getting characters for a first game',
        box: [
          'Everyone needs a character before you can play, and building them from scratch takes a new group most of an evening. For a first session I’d skip that and use ready-made level 1 characters.',
          'Augury has five, written for Last Ferry to Hollowmere, each with a reason to be on that boat. They’re on the Game night tab under “Characters for your players”, one printed page each, with every rule they use explained on the sheet.',
          'If your players want to make their own later, D&D Beyond, which is the official site, has free rules and a free character builder if you make a free account.',
          'One thing to know. D&D Beyond now teaches the 2024 revision of the rules, and Augury’s monsters and rule summaries are from the 2014 version. They’re very close and you won’t notice in your first few games. If a number on someone’s sheet isn’t what you expected, go with the sheet.',
        ],
      },
    ],
  },
  {
    id: 'three-kinds-of-play',
    part: 'game',
    title: 'Exploring, talking, fighting',
    minutes: 3,
    gist: 'The kinds of scene a session is made of, and when to move between them.',
    blocks: [
      {
        p: 'Most of what happens in a session is one of three things. The characters are poking around somewhere, or they’re talking to someone, or they’re in a fight.',
      },
      {
        p: 'When they’re exploring, you describe the place and answer their questions, and it’s worth making sure there’s something to find when they look. When they’re talking to someone, you play that person as honestly as you can, going off what they want and what they know. A lot of conversations don’t need any dice. Fights are different because they have proper turn-by-turn [[round|rounds]], which the next few lessons cover, and Augury handles most of the bookkeeping for those.',
      },
      {
        p: 'Players have favourites. You’ll get one who perks up whenever a fight starts, one who wants to chat with every shopkeeper, and one who taps on every wall looking for secret doors. Try to get some of each kind of scene into a night so nobody sits through three hours of the thing they like least.',
      },
      { h: 'Skipping time' },
      {
        p: 'You don’t have to play through everything. If the party walks for three days and nothing happens, say that in a sentence and get to the town. Likewise when a scene has obviously run out of steam, wrap it up and ask what they do next.',
      },
      {
        label: 'Things you might say',
        say: ['“Unless anyone wants to do something on the road, you get there at dusk.”', '“While they’re arguing with the guard, what’s everyone else doing?”'],
      },
    ],
  },

  // ------------------------------------------------------------------ fights
  {
    id: 'how-a-fight-runs',
    part: 'fights',
    title: 'How a fight runs',
    minutes: 5,
    gist: 'Turn order, what you can do on a turn, how attacks work, and what happens at 0 hit points.',
    blocks: [
      {
        p: 'A fight starts with everyone rolling [[initiative]], which is a d20 plus their Dexterity modifier. You roll for the monsters. Then you go through everyone from highest to lowest, each taking a [[turn]], and when you reach the bottom you start again at the top. Each pass through the list is a [[round]]. You keep going until one side is dead, has run away or has given up.',
      },
      { h: 'What you can do on a turn' },
      {
        p: 'On your turn you can move, up to your speed, which is 30 feet for most characters, and you can take one [[action]]. You can split the movement up either side of the action.',
      },
      {
        p: 'Attacking and casting a spell are the actions you’ll see nine times out of ten. The others are Dash (move again), Dodge (attacks against you have disadvantage until your next turn), Disengage (walk away from an enemy without it getting a free swing), Help (give an ally advantage on something), Hide, and using an object.',
      },
      {
        p: 'Some characters also get a [[bonus-action|bonus action]], but only when something on their sheet says so. Little things like shouting a warning, drawing a sword or opening a door don’t cost anything.',
      },
      { h: 'Attacking' },
      {
        p: 'The attacker rolls a d20 and adds their attack bonus. If that equals or beats the target’s [[ac|Armor Class]], it’s a hit, and they roll [[damage]] and take it off the target’s [[hp|hit points]]. Rolling a 20 on the die is a [[crit|critical hit]], which always hits and lets you roll the damage dice twice. Rolling a 1 always misses.',
      },
      { h: 'Dropping to 0' },
      {
        p: 'A player character who hits 0 hit points is unconscious and dying, which sounds worse than it usually is. At the start of each of their turns they roll a d20 with nothing added, called a [[death-save|death saving throw]]. A 10 or higher is a success and anything lower is a failure. Three successes and they stabilise, three failures and they’re dead. In practice somebody normally heals them long before that, and any healing at all gets them back up.',
      },
      {
        p: 'Monsters don’t get any of that. At 0 they’re dead, unless the player who dropped them says they wanted to knock them out.',
      },
      { h: 'Keeping it moving' },
      {
        p: 'The thing that makes fights drag is people not knowing it’s their turn. Call out who’s up and who’s after them. If someone’s still dithering after a bit, tell them their character holds back and defends this round, and move on. They’ll be quicker next time.',
      },
      {
        label: 'Things you might say',
        say: ['“Vex, you’re up. Brom, you’re after her, so have a think.”', '“The bandit with the scar goes for you. Does a 14 hit?”'],
      },
      {
        tryIt: {
          kind: 'fight',
          level: 1,
          groups: [{ monsterId: 'bandit', count: 3 }],
          label: 'Set up a practice fight',
          note: 'Loads four level 1 characters against three bandits on the Plan a fight screen. Press Run this fight there and play a few rounds on your own to see how it goes.',
        },
      },
    ],
  },
  {
    id: 'running-monsters',
    part: 'fights',
    title: 'Running the monsters',
    minutes: 4,
    gist: 'How to read a monster’s stat block, use the fight screen, and play enemies so they’re more than a pile of hit points.',
    blocks: [
      { h: 'Reading a stat block' },
      {
        p: 'A [[stat-block|stat block]] is a monster’s character sheet, and it looks like a lot. During a fight you only need a few bits of it. Armor Class is what the players have to roll to hit it. Hit points are how much damage it takes to kill. The attack line tells you what it adds to the d20 (that’s the “+3 to hit” part) and what damage it does. Now and then you’ll need one of its saving throws. You can ignore everything else until you’re curious.',
      },
      { h: 'The fight screen' },
      {
        p: 'On Run a fight, click a monster’s name to see its stat block. Click one of its attacks and Augury rolls to hit and rolls damage, and tells you which characters that roll would hit. To change someone’s hit points, type a number next to them and press Hit or Heal. N moves to the next turn. Augury keeps count of rounds, [[recharge]] rolls and [[death-save|death saves]] for you.',
      },
      { p: 'If a [[condition]] comes up and you can’t remember what it does, press Ctrl+K and type its name.' },
      { h: 'Playing them' },
      {
        p: 'Monsters are more fun when they behave like they want something. Bandits want money and would like to survive the evening, so when two of them go down the others run. Wolves want to eat and won’t fight to the death over it. A captured bandit who’s willing to talk is often more use to your story than a dead one.',
      },
      {
        p: 'It’s also worth spreading attacks around the party, so that one player doesn’t get flattened in the first round while everyone else stands about untouched. And for your first few games, once a character’s down, leave them alone. There’s a [[ruthless|Ruthless monsters]] switch on the Plan a fight screen for that, and it’s off by default.',
      },
      { h: 'Describing it' },
      {
        p: 'Say what the hit looks like along with the number. “Seven damage” is fine for bookkeeping, but “your axe goes through his shield and he staggers” is what people remember. When a player lands the blow that ends the fight, ask them to describe it.',
      },
      {
        label: 'Things you might say',
        say: ['“That drops him. How do you finish it?”', '“She sees two of her friends go down, throws her sword on the ground and yells ‘Enough!’”'],
      },
    ],
  },
  {
    id: 'fair-fights',
    part: 'fights',
    title: 'Is this fight fair?',
    minutes: 5,
    gist: 'How to tell whether a fight is too hard before you run it, and what to do if it goes wrong anyway.',
    blocks: [
      {
        p: 'Every monster has a [[cr|challenge rating]], and the idea is that a CR 1 monster is about right for four level 1 characters. The official way to rate a whole fight, which Augury calls [[by-the-book|by the book]], is to add up the monsters’ experience points and check the total against a table.',
      },
      {
        p: 'That method is unreliable, and the main reason is that it’s bad at accounting for numbers. Four weak monsters get four turns every round, which matters more than how tough any one of them is. The table has a multiplier to deal with that, and it often gets it wrong in one direction or the other.',
      },
      { h: 'Checking a fight' },
      {
        p: 'The Plan a fight screen has a [[simulator]]. You put in your party and the monsters, it plays the fight a few thousand times, and it tells you how those went. The headline is a one-word [[verdict]].',
      },
      {
        table: {
          head: ['Verdict', 'What it means at your table'],
          rows: [
            ['Trivial, Easy', 'Nobody’s in danger. Fine for a first fight, or when you want the players to feel tough.'],
            ['Medium', 'A proper fight. Someone might drop to 0 and get picked back up.'],
            ['Hard', 'Someone probably drops and there’s a real chance of a death. Save it for big moments.'],
            ['Deadly', 'A character dies about one time in seven, or more often than that.'],
            ['Lethal, Slaughter', 'The whole party often gets wiped out.'],
          ],
        },
      },
      {
        title: 'Two examples, with four level 1 characters',
        box: [
          'Three bandits. By the book that’s Easy, and the simulator agrees. The party wins every time in about two rounds, and someone drops in roughly one fight out of ten. It’s a good first fight.',
          'Four goblins. By the book that’s Deadly. The simulator calls it Medium: the party still wins, someone drops in about one fight in five, and a death happens around one time in a hundred. If you’d trusted the table you’d have skipped a perfectly good fight.',
        ],
      },
      {
        tryIt: {
          kind: 'fight',
          level: 1,
          groups: [{ monsterId: 'goblin', count: 4 }],
          label: 'See the goblin fight for yourself',
          note: 'Loads four level 1 characters against four goblins. Change the number of goblins and watch the verdict move.',
        },
      },
      {
        p: 'For your first few sessions I’d stick to Easy and Medium. Your players don’t know what their characters can do yet, and you haven’t had any practice rescuing a fight that’s going badly. You can always add more goblins.',
      },
      { h: 'When a fight goes wrong anyway' },
      {
        p: 'If it’s turning out too hard, you’ve got options the players never see. The enemies can decide they’ve had enough and run, or grab what they came for and leave. A monster can quietly have fewer hit points than its stat block says. And a character who goes down can be dragged off as a prisoner, which hands you next session’s plot.',
      },
      { p: 'If it’s too easy, mostly let them enjoy it. If it really matters, a couple more enemies can turn up at the end of the round.' },
      {
        p: 'The one thing I’d avoid is changing a die roll the players saw. People are fine with a hard fight, but they notice when the dice stop counting.',
      },
      {
        p: 'Bear in mind what the simulator can’t see. It has no map, it plays generic characters, and it skips some monster abilities, all of which it lists on the screen. If what happens at your table disagrees with it, believe your table.',
      },
    ],
  },

  // ------------------------------------------------------------------ preparing
  {
    id: 'what-to-prepare',
    part: 'prep',
    title: 'What to prepare, and what to skip',
    minutes: 5,
    gist: 'What to get ready before a session, how long it should take, and what’s a waste of time.',
    blocks: [
      {
        p: 'The usual first attempt at preparing is to write out a plot. They go to the inn, they meet the stranger, they follow him to the mill, there’s a fight. Then the players decide the stranger is suspicious and tie him up in the first five minutes, and you’re left choosing between throwing away your notes and forcing everyone back onto your track. Forcing them is called [[railroad|railroading]], and players hate it.',
      },
      {
        p: 'What works better is preparing a situation. Know who’s around, what each of them wants, and what’s going to happen if the party does nothing. Then it doesn’t much matter what the players do, because you know how everyone would react.',
      },
      { h: 'What I’d write down' },
      { p: 'This fits on a page, and takes about forty minutes once you’ve done it a couple of times.' },
      {
        steps: [
          'An opening scene where something’s already happening. “You’re in a tavern” is a slow start. “The ferry’s halfway across when something bumps the hull” gets people talking.',
          'Three or four people, each with a name, something they [[want]], and a way of talking.',
          'A place or two worth describing.',
          'A handful of things the party could find out. Write down the facts and leave open where they’re found, so you can hand them over wherever the players happen to look.',
          'A fight you’ve checked in the simulator, plus some way it could be avoided.',
          'A reward of some kind. Money, a favour, a strange object.',
          'Something to end on that makes them want to come back.',
        ],
      },
      { h: 'Putting it in Augury' },
      {
        p: 'People and places go in the list on the left of the Story screen, along with what they want and what they’re hiding. Plot lines go in Threads. Scenes you’re expecting go in as [[idea|ideas]], and then during the game you press It happened on each one as the players get to it.',
      },
      {
        p: 'If you’d rather not write it all yourself, press Plan a campaign on the Story screen. Claude writes a whole campaign this way, session by session, keeping any people and places you’ve already added, and Augury checks every fight in the simulator before you see it. Read it through before you run it and change whatever you like.',
      },
      { h: 'Not worth your time' },
      {
        p: 'Maps of places they might never go. Pages of history nobody’s going to ask about. Speeches written out word for word. A decent test is whether the players will only see the thing if they make one specific choice. If so, leave it.',
      },
      {
        tryIt: {
          kind: 'starter',
          label: 'Load a finished example of this',
          note: 'Loads Last Ferry to Hollowmere, a first adventure prepared this way. Have a look at how little is actually written down.',
        },
      },
    ],
  },
  {
    id: 'people-who-want-things',
    part: 'prep',
    title: 'People who want things',
    minutes: 4,
    gist: 'How to make the people in your world feel real with very little preparation.',
    blocks: [
      {
        p: 'The people the players meet ([[npc|NPCs]], in the jargon) don’t need backstories. Give each one a name, one thing they [[want]], and something about how they talk or carry themselves. “Captain Orsk. Wants the smuggling kept quiet until the auditor’s gone. Speaks slowly and never looks at you.” You could play him for an hour off that.',
      },
      {
        p: 'The want is the important part. Any time you’re stuck on what someone would say or do, think about what they’re after and it’s usually obvious. It also tells you what they get up to while the party’s elsewhere, and that’s where a lot of your future plot comes from.',
      },
      { h: 'Secrets' },
      {
        p: 'For the people who matter, add a [[secret]]. Say the captain’s taking a cut from the smugglers himself. Now he has a reason to lie to the party, and the party has something to dig up.',
      },
      { h: 'Voices' },
      {
        p: 'You don’t have to do them. Plenty of DMs describe the voice once (“she talks fast and never finishes a sentence”) and then speak normally, and the players fill in the rest themselves.',
      },
      { h: 'How they feel about the party' },
      {
        p: 'Augury has a setting for this called [[stance]], running from hostile through to ally. Change it when the party gives someone a reason. If they humiliate a guard he’s going to hold a grudge, and if they rescue the ferrywoman’s brother she’s on their side for good. Players really notice when people in the world remember what they did.',
      },
      {
        title: 'Spare names',
        box: [
          'Players will ask the name of someone you made up four seconds ago. Keep a few unused names on a card so you’re not caught out, and write down whichever one you use, because the players will remember that person long after you’ve forgotten.',
          'In Augury you can type @ and a name while you’re logging a point and that person gets added for you. Fill in what they want after the game.',
        ],
      },
      { tryIt: { kind: 'go', tab: 'story', label: 'Open People & places', note: 'It’s on the left of the Story screen. Add someone and give them a want.' } },
    ],
  },
  {
    id: 'threads-and-clocks',
    part: 'prep',
    title: 'Threads, clocks and consequences',
    minutes: 5,
    gist: 'Keeping track of plot lines, making the world move without the players, and bringing their decisions back later.',
    blocks: [
      { h: 'Threads' },
      {
        p: 'A [[thread]] is a plot line that carries on from one session to the next. They’re easiest to write as questions, like “Who’s paying the smugglers?” or “What’s under the lake?” Two to four on the go is plenty. Past that people lose track, you included.',
      },
      { h: 'Clocks' },
      {
        p: 'A [[clock|countdown clock]] is a way of tracking a danger that’s getting closer. You pick a number of segments, usually four, six or eight, and write down what happens when they’re all filled in, something like “the bell tolls on its own and the drowned walk ashore”. Then you fill a segment whenever time passes, or the party ignores the problem, or something goes wrong.',
      },
      {
        p: 'Clocks only do their job if the players can tell they’re moving, so every time you fill a segment, show them something. A toll at dawn, say, or dead fish on the shore. And when the clock does fill up, let the bad thing happen. It’s tempting to go easy at that point, but if the threat never arrives the players stop believing in threats.',
      },
      { h: 'Choices and loose ends' },
      {
        p: 'When the party makes a real decision, log it as a [[choice]], like “Sold the clapper’s location to the Guild.” When they leave something unfinished, log a [[loose-end|loose end]], like “Promised Mirna to find her brother.” A couple of sessions later, bring one back. Players love finding out that something happening now is because of what they did weeks ago.',
      },
      { h: 'Meanwhile' },
      {
        p: 'Between sessions, have a think about what the main people in your world were doing while the party was busy, and jot it down as a [[meanwhile]] note. Those stay out of the recap you read to the players. A lot of the time they turn into your next session.',
      },
      { h: 'In Augury' },
      {
        p: 'Put # and a name in a point to attach it to a thread. Click a thread to give it a clock. Choices and loose ends stay marked open until you settle them, and [[what-next|What next]] collects everything that’s waiting on you: clocks that are nearly full, open choices, and threads or people nobody’s mentioned in a while.',
      },
      {
        tryIt: {
          kind: 'example',
          label: 'Look at a campaign three sessions in',
          note: 'Loads The Drowned Bell, the same story a few sessions later, so you can see threads, a clock that’s nearly full, and a busy What next list.',
        },
      },
    ],
  },
  {
    id: 'clues-and-secrets',
    part: 'prep',
    title: 'Clues, and not hiding the story behind one roll',
    minutes: 3,
    gist: 'How to make sure the players actually find out what they need to know.',
    blocks: [
      {
        p: 'A common way for a session to grind to a halt goes like this. The clue’s in the desk. A player searches the desk and rolls a 4. You tell them they don’t find anything, because that’s what a 4 means. Now nobody knows what to do next, and the awkward part is that you set it up that way.',
      },
      { h: 'Give them more than one way in' },
      {
        p: 'For anything the players have to learn, come up with about three ways they could learn it. Maybe someone would tell them, there’s something they could find, and there’s something they could see happen. They’ll walk past one and misunderstand another. People call this the three clue rule.',
      },
      { h: 'Don’t nail facts to locations' },
      {
        p: 'Write down what there is to find out and leave where it’s found open. Say the fact is that the crates are stamped with a lantern. If the players never open a crate but they do lean on a dock hand, he mentions the stamp. They get the information through whichever door they picked.',
      },
      { h: 'When they fail the roll' },
      {
        p: 'If you do have them roll for a clue, make the price of failing something other than the clue. It takes an hour and the guards change shift, or they find it but leave an obvious mess, or they only get half the story. The game carries on with the party slightly worse off, which is a lot more interesting than a dead stop.',
      },
      {
        p: 'In Augury, log what they learn as a [[clue]]. If one of your threads or people has a [[secret]] and no clue points at it yet, What next will remind you to plant one.',
      },
    ],
  },

  // ------------------------------------------------------------------ at the table
  {
    id: 'session-zero',
    part: 'table',
    title: 'Before the first session',
    minutes: 4,
    gist: 'A short chat to have with your players before the first game.',
    blocks: [
      {
        p: 'Before you start, have a quick talk with everyone about what you’re all signing up for. People call it [[session-zero|session zero]], and it can be ten minutes at the start of the first night.',
      },
      {
        p: 'Find out what kind of game people want. Silly and swashbuckling is a very different evening from grim and dangerous, and it’s better to know now. Sort out how long sessions will be and how often you’ll play.',
      },
      {
        p: 'Ask if there’s anything people would rather not have come up. You don’t need a formal system, though some tables use [[lines-and-veils|lines and veils]]. It helps if you go first and name something yourself, because then nobody feels awkward for speaking up.',
      },
      {
        p: 'Work out why these characters are travelling together. Starting with a bunch of strangers who then have to decide whether they trust each other eats an hour and often goes badly. Ask each player how their character knows the one to their left and you’re done.',
      },
      {
        p: 'And tell them plainly what you need, which is characters who want to go on an adventure with this group. It heads off the brooding loner who refuses to get involved in anything.',
      },
      { h: 'Tell them you’re new' },
      {
        p: 'It takes the pressure off. Players are much more forgiving when they know, and you’ve given yourself room to stop and look things up.',
      },
      {
        label: 'Things you might say',
        say: [
          '“This is my first time running a game, so I’m going to get rules wrong. When I don’t know one I’ll make a call to keep us moving and look it up afterwards.”',
          '“Is there anything anyone would rather we left out?”',
          '“Before we start, how does your character know the person on your left?”',
        ],
      },
    ],
  },
  {
    id: 'describe-and-pace',
    part: 'table',
    title: 'Describing things, and keeping the game moving',
    minutes: 4,
    gist: 'How to describe a scene without losing people, and how to stop the game dragging.',
    blocks: [
      { h: 'Describing a scene' },
      {
        p: 'Keep descriptions short. Say what they see, add a sound or a smell, and mention one thing they might want to do something about. Then ask what they do. If you talk for much longer than that, people stop listening.',
      },
      {
        title: 'The same room twice',
        box: [
          '“You enter the old pier warehouse. It’s dark and there are crates.”',
          '“The warehouse smells of tar and wet rope. Somewhere inside, a lantern’s moving between the stacks of crates, and you can hear two people arguing in whispers. What do you do?”',
        ],
      },
      { h: 'Pacing' },
      {
        p: 'Travel, shopping and sleeping get a sentence each unless something happens during them. When the table goes quiet or people start checking their phones, make something happen. A knock at the door will do, or a scream outside, or a messenger who’s run the whole way.',
      },
      {
        p: 'If the players are stuck, give them something new to work with. It doesn’t have to be the answer. A fresh fact will do, or someone turning up who wants something from them.',
      },
      { p: 'A quiet table often opens up if you ask about the characters. “What does your character make of this place?” gets people talking.' },
      { h: 'Ending the night' },
      {
        p: 'Start looking for a stopping point about ten minutes before you have to finish. The best place to stop is on a reveal or a question, like a door opening or a letter turning out to be from someone they trusted. Then ask what they’re planning to do next time and write it down, because that’s most of your preparation for the next session done.',
      },
      { label: 'Things you might say', say: ['“And that’s where we’ll stop for tonight.”', '“What are you all planning to do first next time?”'] },
    ],
  },
  {
    id: 'say-yes',
    part: 'table',
    title: 'Saying yes, and making it up',
    minutes: 4,
    gist: 'What to do when a player wants to try something, and how to cope when they go somewhere you didn’t plan for.',
    blocks: [
      { h: 'When a player asks if they can do something' },
      {
        p: 'Lean towards yes. A lot of new DMs say no out of nerves, and the game’s nearly always better when you let people try things.',
      },
      {
        p: 'Often the best answer is yes with a catch. They can swing across on the rope, but it’s old and it might not hold. They can talk their way past the guard, but he’ll remember their faces. If something really can’t work, offer them the nearest thing that could.',
      },
      {
        p: 'Save a flat no for things that would wreck the game for the other players, and don’t use it to protect your plans. If someone’s clever idea skips half of what you prepared, let it work. They’ll be delighted, and you can reuse the stuff they skipped.',
      },
      { h: 'When they go off the map' },
      { p: 'They will, probably in the first hour. A few things help.' },
      {
        p: 'You can reuse what you’ve got. The scene you wrote for the mill works just as well at the lighthouse, and the players can’t see your notes.',
      },
      {
        p: 'You can ask them. “You’ve been to this town before, what do you remember about it?” Players come up with good material, and they love it when their idea turns out to be true.',
      },
      {
        p: 'You can look at what’s already in play, like who hasn’t shown up for a while or which clock hasn’t moved. In Augury that’s what What next and the [[twist]] button are for.',
      },
      { p: 'Or you can ask for a couple of minutes to think. Nobody minds.' },
      {
        p: 'If you’ve set up the [[story-partner|story partner]] you can ask it too. It reads your notes and suggests things. Take what’s useful and ignore the rest.',
      },
      {
        label: 'Things you might say',
        say: ['“Yeah, you can swing across. The rope’s old though, so on a roll under 10 it holds you and then snaps behind you.”', '“You can’t talk the gate open. You could probably talk your way into the guardhouse.”'],
      },
    ],
  },
  {
    id: 'rulings',
    part: 'table',
    title: 'When you don’t know the rule',
    minutes: 3,
    gist: 'What to do when you don’t know the rule, which will be often.',
    blocks: [
      {
        p: 'At some point in every session someone will try something and you won’t know the rule for it. That’s normal, and it stays normal however long you’ve been doing this. Stopping the game for five minutes to hunt through a rulebook is nearly always worse than making something up.',
      },
      { h: 'Making a call' },
      {
        p: 'Pick whichever ability fits best, pick a [[dc|DC]] of 10, 15 or 20, and have them roll. If their plan was a good one, give them advantage. Tell the table that’s how it works for tonight and you’ll check afterwards. The whole thing should take about ten seconds.',
      },
      {
        p: 'If you’re torn, rule in the players’ favour. And once you’ve ruled one way, rule the same way the next time it comes up tonight. After the session, look up the real rule and mention it at the start of the next one. That’s how most groups end up learning the game.',
      },
      { h: 'If a player disagrees' },
      {
        p: 'Let them make their case, briefly, and then decide. If they obviously know the rule better than you do, say thanks and go with theirs. You’re there to keep the game running, and nobody expects you to be the rules expert as well.',
      },
      { h: 'If you got it wrong' },
      {
        p: 'Say so and use the right rule from now on. Don’t go back and redo what already happened unless it was seconds ago. Owning up to a mistake costs you nothing with players.',
      },
      {
        tryIt: { kind: 'command', label: 'Look something up', note: 'Type a word you’re unsure of, like prone or initiative, and Augury explains it.' },
      },
    ],
  },
  {
    id: 'spotlight',
    part: 'table',
    title: 'Giving everyone a turn',
    minutes: 3,
    gist: 'Making sure everyone at the table gets to do things, including the quiet ones.',
    blocks: [
      {
        p: 'Tables drift towards whoever talks most. It’s rarely anyone’s fault, but you’re the only person in a position to do anything about it. DMs call the thing you’re sharing out the [[spotlight]].',
      },
      { p: 'When there’s a lot going on, go round the table and ask each player what their character’s doing, then sort them out one at a time.' },
      {
        p: 'Ask quiet players direct questions, and make them easy ones. “Sefa, you grew up by the water. What do you notice about this lake?” Using the character’s name helps.',
      },
      {
        p: 'Put things in the adventure that suit particular characters, like a lock for the rogue, an old inscription for the wizard, or a scared kid for the cleric to look after.',
      },
      { p: 'With someone who’s taking over, a friendly interruption does it. “Hang on to that. Brom, what are you up to while this is happening?”' },
      { h: 'Splitting the party' },
      {
        p: 'People say never split the party, and it’s fine really. Switch between the groups every few minutes, and try to switch just as something’s about to happen. “You lift the trapdoor and... hold on. What are you two doing back at the inn?” Both halves stay interested because both are waiting to find out.',
      },
      { h: 'What people come for' },
      {
        p: 'After a session or two you’ll have a feel for what each player enjoys. Some want fights, some want to talk to everybody, some like puzzles, and some are mostly there to see their friends. All of that’s fine. Try to get something for each of them into every night.',
      },
    ],
  },
  {
    id: 'when-it-goes-wrong',
    part: 'table',
    title: 'When it goes wrong',
    minutes: 4,
    gist: 'The things that go wrong at most tables sooner or later, and what to do about each.',
    blocks: [
      { h: 'A character’s dying' },
      {
        p: 'You’ve got more time than it feels like. [[death-save|Death saves]] take a few rounds to run out, and any healing stops them. If a character does die, don’t hurry past it. Let them have some last words and let the other players react. After that, the priority is getting the player back in the game, so have their new character turn up in the next scene. In your early sessions it’s completely fair for enemies to take a fallen character prisoner.',
      },
      { h: 'Everybody’s down' },
      {
        p: 'People call this a [[tpk|total party kill]], and it doesn’t have to finish the campaign. The party can wake up in a cell with their money gone, owing a favour to whoever decided to keep them alive. That’s often a better story than the one you’d planned. It’s also a good reason to give your monsters a [[want]] beyond killing people.',
      },
      { h: 'They skipped what you prepared' },
      {
        p: 'Then they’ve found something they care about more, which is good news. Go with it. Whatever they skipped can show up somewhere else later, since the players never knew it existed.',
      },
      { h: 'A rules argument' },
      { p: 'Make a ruling like in the last lesson and keep going. It isn’t worth losing twenty minutes over.' },
      { h: 'Someone’s spoiling it for the others' },
      {
        p: 'Talk to them about it in private, after the session. Tell them what you noticed and what you’d like to change. Trying to fix it inside the game by punishing their character tends to make things worse.',
      },
      { h: 'Your mind’s gone blank' },
      {
        p: 'Call a five minute break. Get a drink, look over your notes or What next, and when everyone’s back, open with something happening.',
      },
      {
        label: 'Things you might say',
        say: ['“Let’s take five. I want to think about what happens next.”', '“You wake up. It’s cold, your hands are tied, and your money’s gone.”'],
      },
    ],
  },

  // ------------------------------------------------------------------ after
  {
    id: 'after-the-session',
    part: 'after',
    title: 'Notes, the recap, and next time',
    minutes: 4,
    gist: 'What to write down, what to do in the five minutes after a game, and how to start the next one.',
    blocks: [
      {
        p: 'Players are impressed out of all proportion when you remember something they did three weeks ago and it comes back. A few notes is all it takes.',
      },
      { h: 'During the game' },
      {
        p: 'On the Story screen, type a line for anything worth remembering and press Enter. Each line is a [[point]]. An ordinary one is a [[beat]]. Mark decisions as a [[choice]], promises and unanswered questions as a [[loose-end|loose end]], and things they found out as a [[clue]]. If typing while you run the game is too much to begin with, do it straight after everyone’s left, before you forget.',
      },
      { h: 'Straight afterwards' },
      {
        steps: [
          'Ask the players what they’re planning to do next time, and write it down.',
          'Fill in a segment on any [[clock]] that ought to have moved.',
          'Think about what the main people were up to while the party was busy and add it as a [[meanwhile]] note.',
          'Read [[what-next|What next]], pick a couple of things from it, and write them up as [[idea|ideas]] for next session.',
        ],
      },
      { h: 'Before the next one' },
      {
        p: 'Press Start session so the new night gets its own section. Last time gives you a [[recap]] to read out, with the off-screen notes left out. You can also ask one of the players to recap first. It’s a good way to find out what they thought mattered, which is often different from what you thought.',
      },
      { tryIt: { kind: 'go', tab: 'story', label: 'Open the Story screen', note: 'Type a line into the box at the top and press Enter to see how it works.' } },
    ],
  },
  {
    id: 'getting-better',
    part: 'after',
    title: 'Getting better at it',
    minutes: 3,
    gist: 'How to keep improving once you’ve got a few sessions behind you.',
    blocks: [
      { h: 'Ask them' },
      {
        p: 'At the end of a session, ask each player for one thing they enjoyed and one thing they’d like more of. Some groups call it stars and wishes. It takes a couple of minutes and you come away knowing what to prepare.',
      },
      { h: 'Notice what they talk about' },
      {
        p: 'Whatever the players are still going on about as they put their coats on is the bit that landed. If they spent ten minutes on a shopkeeper you invented on the spot, she’s a major character now and you should bring her back.',
      },
      { h: 'Borrow' },
      {
        p: 'Every DM lifts plots from films, books and TV. Take the heist from one thing and the family feud from another, change the names, and nobody will know. By the time your players have had a go at it, it won’t look much like the original anyway.',
      },
      { h: 'Rules' },
      {
        p: 'You don’t need to sit down and study. After each session, look up the one or two things that confused you. Ten sessions in, you’ll know the rules better than most of your players.',
      },
      { h: 'Nerves' },
      {
        p: 'You’ll be nervous before the first one, and probably before the fifth. The people at your table want it to go well just as much as you do. If their choices mattered, everyone got to do something and the evening didn’t drag, you ran a good game, whatever else went wrong.',
      },
    ],
  },

  // ------------------------------------------------------------------ first game
  {
    id: 'first-session',
    part: 'first',
    title: 'Run your first session',
    minutes: 8,
    gist: 'A complete first adventure to run, called Last Ferry to Hollowmere. Five scenes and one easy fight, about two and a half hours.',
    blocks: [
      {
        tryIt: {
          kind: 'starter',
          label: 'Load the adventure into Augury',
          note: 'Puts the people, places and plot lines on the Story screen, with the five scenes saved as ideas. Press It happened on each scene as you run it.',
        },
      },
      { h: 'What you need' },
      {
        list: [
          'Three to five players and about two and a half hours.',
          'A level 1 character for each player. The lesson on character sheets says where to get them.',
          'Dice, or Augury’s roller on Ctrl+K.',
          'Ten minutes at the start for the chat from Before the first session.',
        ],
      },
      { h: 'What’s going on' },
      {
        p: 'Hollowmere is a fishing town on a very deep lake. A long time ago somebody sank a bell in that lake to keep something asleep. The Lantern Guild, who are the local moneylenders, have worked out that the bell’s down there and worth a fortune, and they’ve been bringing in diving gear at night. Mirna Vale runs the ferry. Her younger brother Tam owes the Guild money and they’re holding him. Old Sefa mends nets and remembers the old stories about the bell. Captain Orsk commands the garrison and is being paid not to notice any of this.',
      },
      {
        p: 'The players start out knowing none of it. By the end of the night they should have worked out that there’s something under the lake, that the Guild’s after it, and that Mirna needs help.',
      },
      { h: 'Scene 1. The ferry' },
      {
        title: 'Read this out',
        box: [
          '“It’s the last ferry of the day, and the fog’s come down so thick you can’t see the shore you left. The ferrywoman poles in silence. Then something bumps the hull from underneath, slow and heavy, and from a long way down comes a single low note, like a bell.”',
          'Go round and ask each player to describe their character in a sentence, and what they do when they hear the note. Nothing here can hurt them. The scene’s there so that everyone has said something in the first five minutes. When they land, Mirna won’t take their money. “No fare tonight. You heard it too.”',
        ],
      },
      { h: 'Scene 2. The net sheds' },
      {
        p: 'The town’s shut up against the fog, but there’s an old woman mending nets by lamplight. This one’s a conversation. Old Sefa would like some company and a hot drink, and if the players are decent to her she’ll tell them that there used to be a bell tower before the water rose, and that when the bell rings “the lake gives back what it took”. If they’re rude, ask for a Charisma check against DC 10 and give them half of it if they fail. Whatever happens, she mentions strangers unloading at the old pier after dark.',
      },
      { h: 'Scene 3. The old pier' },
      {
        p: 'Three smugglers are unloading crates by lantern light. How the party deals with them is up to the players, so go with whatever they come up with.',
      },
      {
        p: 'If they sneak up, whoever’s noisiest makes a Dexterity (Stealth) check against DC 10. If they try talking or bluffing, that’s a Charisma check against DC 12, and bear in mind these are hired hands who’d much prefer not to get hurt. If it comes to a fight, it’s three bandits, and you can load it with the button below and press Run this fight. Once two of them are down, the last one makes a run for the boat. If one of the characters goes down, the smugglers grab a crate and leave.',
      },
      {
        tryIt: {
          kind: 'fight',
          level: 1,
          groups: [{ monsterId: 'bandit', count: 3 }],
          label: 'Load the pier fight',
          note: 'Four level 1 characters against three bandits. The simulator rates it Easy. Change the party on that screen to match your actual players.',
        },
      },
      {
        p: 'However it goes, make sure they get a look inside a crate. It’s diving helmets and coils of chain, and there’s a lantern stamped on every lid. Anyone in town can tell them that’s the Guild’s mark.',
      },
      { h: 'Scene 4. Mirna asks for help' },
      {
        p: 'Mirna comes and finds them afterwards. Her brother Tam borrowed from the Guild, couldn’t pay it back, and hasn’t been home in three weeks. She can’t pay the party anything and she asks anyway. Let the players answer in character, and write down what they say. If they promise to help, that’s a [[loose-end|loose end]]. If they turn her down, that’s a [[choice]].',
      },
      { h: 'Scene 5. The toll' },
      {
        title: 'Read this out',
        box: [
          '“Before anyone can say anything else, it comes again. A full toll this time, rolling up from under the black water, and every dog in Hollowmere starts howling.”',
          'Stop there. Tell them that’s where you’re ending tonight, and ask what they want to do next time.',
        ],
      },
      { h: 'If it goes sideways' },
      {
        table: {
          head: ['If they', 'Then'],
          rows: [
            ['Skip the net sheds', 'Mirna tells them about the pier herself as she walks them into town.'],
            ['Ignore the pier', 'The smugglers come past carrying a crate, and one of them drops it.'],
            ['Want to leave town', 'There’s no ferry till morning and the fog’s too thick for the road. It’s fine to tell them straight that tonight’s adventure is here.'],
            ['Attack someone friendly', 'Ask if they’re sure, once. Then let it happen, and have the town remember it.'],
            ['Finish early', 'Finish early. A short session that went well is better than one you padded out.'],
          ],
        },
      },
      { h: 'Afterwards' },
      {
        steps: [
          'On the Story screen, add a line for anything that happened outside the scenes.',
          'Open the thread The bell under the lake and fill in one segment of its clock, because it tolled.',
          'Have a read of What next. Press Start session 2 when you next sit down to play.',
        ],
      },
      {
        p: 'If you’d like to see where this could be a few sessions on, load the example campaign from the lesson on threads and clocks. After that it’s yours to do what you like with.',
      },
    ],
  },
];

export const LESSON_BY_ID = new Map<string, Lesson>(LESSONS.map((l) => [l.id, l]));

/** Every piece of prose in a lesson, for checking and for search. */
export function lessonText(l: Lesson): string[] {
  const out = [l.title, l.gist];
  for (const b of l.blocks) {
    if ('p' in b) out.push(b.p);
    else if ('h' in b) out.push(b.h);
    else if ('list' in b) out.push(...b.list);
    else if ('steps' in b) out.push(...b.steps);
    else if ('say' in b) out.push(...b.say);
    else if ('box' in b) out.push(b.title, ...b.box);
    else if ('table' in b) out.push(...b.table.head, ...b.table.rows.flat());
    else out.push(b.tryIt.label, b.tryIt.note ?? '');
  }
  return out;
}
