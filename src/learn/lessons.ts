/**
 * The course: how to run the game, from never having played to running a good table.
 *
 * Text may mark a glossary term as [[id]] or [[id|words to show]], and bold as **words**.
 * Rules follow the fifth edition rules in the SRD 5.1 (the 2014 rules). The advice on
 * running a table is common practice among game masters, written fresh for this app.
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
  /** the one thing to take away */
  gist: string;
  blocks: Block[];
}

export const PARTS: { id: string; title: string; about: string }[] = [
  { id: 'game', title: 'The game', about: 'What D&D is and the handful of rules that run it.' },
  { id: 'fights', title: 'Fights', about: 'How combat works, and how to keep it fair.' },
  { id: 'prep', title: 'Preparing', about: 'What to get ready before a session, and what to leave alone.' },
  { id: 'table', title: 'At the table', about: 'Running the night itself.' },
  { id: 'after', title: 'After the session', about: 'Keeping the story going between games.' },
  { id: 'first', title: 'Your first game', about: 'A complete first session, step by step.' },
];

export const LESSONS: Lesson[] = [
  // ------------------------------------------------------------------ the game
  {
    id: 'what-is-dnd',
    part: 'game',
    title: 'What this game is, and what you do in it',
    minutes: 3,
    gist: 'You describe a world, the players say what their characters do, and you decide what happens. That loop is the whole game.',
    blocks: [
      {
        p: 'Dungeons & Dragons is a conversation with dice. A few friends each play one character, a hero in a fantasy world. One person plays everything else: the weather, the innkeeper, the dragon. That person is the [[dm]], and it is you.',
      },
      { p: 'The game moves in a loop of three steps. You will run it hundreds of times in an evening:' },
      {
        steps: [
          'You describe the situation.',
          'The players say what their characters do.',
          'You decide what happens, asking for a dice roll only when the outcome is in doubt. Then you describe the new situation.',
        ],
      },
      {
        title: 'The loop, once',
        box: [
          'You: “The bridge is a single rope, slick with spray. On the far side a lantern is swinging, as if someone is signalling. What do you do?”',
          'Player: “I tie myself to the post first, then cross.”',
          'You: “Smart. Roll a d20 and add your Dexterity.” She rolls 14. “You slip once, the rope bites, and you are across. The lantern goes dark.”',
        ],
      },
      { h: 'Three things beginners believe that are not true' },
      {
        list: [
          '**You are the players’ enemy.** You play the monsters, but you are on the side of a good story. If the players lose every fight, you have lost too.',
          '**You need to know all the rules.** You need about six of them, and this course teaches those first. The rest you look up, or make up, as they come.',
          '**You need a script.** You need a situation and a few people who want things. The players supply the plot by poking at it.',
        ],
      },
      { h: 'What makes a DM great' },
      {
        p: 'It is not rules knowledge and it is not funny voices. It is three things: the players’ choices change what happens, everyone at the table gets their moments, and the game keeps moving. Every lesson here serves one of those three.',
      },
      {
        p: 'The lessons are short. Read them in order, press the buttons that say “Try it”, and the last one walks you through a complete first session with a ready-made adventure. Words with a dotted underline explain themselves when you click them.',
      },
    ],
  },
  {
    id: 'the-one-roll',
    part: 'game',
    title: 'The one roll that runs everything',
    minutes: 4,
    gist: 'Roll a twenty-sided die, add a number, and compare it with a target. Nearly every rule in the game is a version of that.',
    blocks: [
      {
        p: 'When a character tries something that might fail, the player rolls a [[d20|d20]] and adds a [[modifier]] from their character sheet. If the total meets or beats a target number, it works.',
      },
      {
        table: {
          head: ['What is being tried', 'The roll is called', 'The target is'],
          rows: [
            ['Anything uncertain: climbing, lying, picking a lock', '[[check|an ability check]]', 'a [[dc|DC]] that you choose'],
            ['Hitting someone', '[[attack-roll|an attack roll]]', 'the target’s [[ac|Armor Class]]'],
            ['Resisting something: poison, a trap, a fireball', '[[save|a saving throw]]', 'a DC set by the danger'],
          ],
        },
      },
      { h: 'Choosing the number' },
      {
        p: 'For checks, you set the DC, and three numbers cover almost everything: **10 is easy, 15 is medium, 20 is hard.** A new character who is good at something adds about +5, so they pass a DC 15 about half the time. Anything in between is fine. Say the number in your head before the dice land, so the roll decides and not your mood.',
      },
      { h: 'When not to roll' },
      {
        p: 'Ask for a roll only when success and failure are both interesting. If failing would just stall the game (“you do not find the clue”), skip the roll: let it work, or let it work at a cost. And if something cannot possibly work, say so, and do not let them roll and hope for a 20.',
      },
      { h: 'Advantage and disadvantage' },
      {
        p: 'When circumstances help, give [[advantage]]: the player rolls two d20s and keeps the higher. When they hurt, give [[disadvantage]]: keep the lower. This is your all-purpose tool. You never have to hunt for a small bonus in a rulebook. You say “that is clever, roll with advantage” and the game moves on.',
      },
      {
        say: ['“That sounds risky. Give me a Dexterity check.”', '“You have the high ground and he has not seen you. Roll with advantage.”', '“You do not need to roll for that. It just works.”'],
      },
      {
        tryIt: {
          kind: 'command',
          label: 'Open the roller',
          note: 'Type adv+3 and press Enter to roll a d20 with advantage and add 3. Then try 2d6+3, and dis for disadvantage.',
        },
      },
    ],
  },
  {
    id: 'characters',
    part: 'game',
    title: 'What is on a character sheet',
    minutes: 4,
    gist: 'Six ability scores, a class, a level, hit points and Armor Class. You only need to know what they mean, because monsters use the same numbers.',
    blocks: [
      { p: 'Each player has a character sheet. You do not need to memorise theirs. You need to know what the main numbers mean.' },
      {
        list: [
          '**[[ability|Ability scores]].** Strength (muscle), Dexterity (agility and aim), Constitution (toughness), Intelligence (learning), Wisdom (awareness and common sense), Charisma (force of personality). Each has a modifier, usually between −1 and +4, and the modifier is what gets added to rolls.',
          '**[[class|Class]] and [[level]].** What kind of hero, and how experienced. New characters are level 1.',
          '**[[proficiency|Proficiency bonus]].** +2 at level 1. It is added to whatever the character is trained in: their weapons, a few [[skill|skills]], a couple of saving throws.',
          '**[[hp|Hit points]].** How much harm they can take. A level 1 character has about 8 to 12, which is not many.',
          '**[[ac|Armor Class]].** What an attack has to roll to hit them. About 12 in robes, 16 to 18 in heavy armour with a shield.',
        ],
      },
      { h: 'Which ability do I ask for?' },
      {
        p: 'When a player asks “can I do this?”, the answer is nearly always “yes, roll for it”, and the only question is which ability.',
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
          'Each player needs a character. For a first session, do not spend the evening building them. Use ready-made level 1 characters.',
          'Wizards of the Coast’s own site, D&D Beyond, offers free rules, a free character builder and premade characters with a free account.',
          'One thing to know: that site now teaches the 2024 revision of the rules, while Augury’s monsters and rule summaries follow the 2014 rules it revised. The two are close cousins. For your first games the differences will not matter. If a number on a player’s sheet disagrees with what you expected, trust the sheet and keep playing.',
        ],
      },
    ],
  },
  {
    id: 'three-kinds-of-play',
    part: 'game',
    title: 'Exploring, talking, fighting',
    minutes: 3,
    gist: 'A session is a mix of three kinds of scene. A good night has some of each, and you choose when to switch.',
    blocks: [
      {
        list: [
          '**Exploring.** The characters move through a place and poke at it. Your job is to describe, answer questions honestly, and reward curiosity with something to find.',
          '**Talking.** The characters deal with someone. Your job is to play that person fairly: what do they want, what do they know, what would change their mind? Often no dice are needed at all.',
          '**Fighting.** Time slows to turn-by-turn [[round|rounds]] with their own rules. It is the most structured part of the game, and Augury does most of the bookkeeping.',
        ],
      },
      {
        p: 'Different players come alive in different scenes. One wants to fight, one wants to talk to every shopkeeper, one wants to find the secret door. Watch for who leans forward when, and make sure each of them gets their kind of scene at least once a night.',
      },
      { h: 'Time is yours to bend' },
      {
        p: 'You do not have to play out every minute. Three days on the road can be one sentence: “Three wet days later, you see the lights of the town.” Slow down for what matters, and skip the rest. When a scene has run out of interesting choices, end it and move on to the next one.',
      },
      {
        say: ['“Unless anyone wants to do something on the road, you arrive at dusk.”', '“While they argue with the guard, what is everyone else doing?”'],
      },
    ],
  },

  // ------------------------------------------------------------------ fights
  {
    id: 'how-a-fight-runs',
    part: 'fights',
    title: 'How a fight runs',
    minutes: 5,
    gist: 'Everyone rolls for the order, then takes turns. On your turn you can move and do one thing.',
    blocks: [
      {
        steps: [
          'Everyone rolls [[initiative]]: a d20 plus their Dexterity modifier. You roll for the monsters. Highest goes first.',
          'Go down the list. Each creature takes its [[turn]].',
          'After the last one, start again at the top. That is a new [[round]]. Keep going until one side is beaten, runs, or gives up.',
        ],
      },
      { h: 'What a creature can do on its turn' },
      {
        list: [
          '**Move** up to its speed, usually 30 feet, before or after acting, or split around it.',
          '**Take one [[action]]:** attack, cast a spell, Dash (move again), Dodge (attacks against you have disadvantage), Disengage (walk away without being hit), Help (give a friend advantage), Hide, or use an object.',
          '**Maybe a [[bonus-action|bonus action]]**, but only if something on the sheet grants one.',
          'Small things are free: a few words, drawing a sword, opening a door.',
        ],
      },
      { h: 'Attacking' },
      {
        p: 'The attacker rolls a d20 and adds their attack bonus. If the total meets or beats the target’s [[ac|Armor Class]], it hits: roll the [[damage]] and subtract it from the target’s [[hp|hit points]]. A 20 on the die is a [[crit|critical hit]]: roll the damage dice twice. A 1 on the die always misses.',
      },
      { h: 'When a character drops to 0' },
      {
        p: 'They fall unconscious. They are not dead. At the start of each of their turns they make a [[death-save|death saving throw]]: a d20, where 10 or more is a success. Three successes and they are stable. Three failures and they die. Any healing at all puts them back on their feet, so a friend with a healing spell or potion ends the danger at once. Monsters that reach 0 simply die, unless whoever struck the blow says they are knocking them out.',
      },
      { h: 'Keeping it quick' },
      {
        p: 'Fights drag when people wait. Name who is up and who is next, so the next player is already thinking. If someone stalls, give them a gentle ten seconds and then have their character defend themselves this turn.',
      },
      { say: ['“Vex, you are up. Brom, you are next, so start thinking.”', '“The bandit with the scar goes for you. Does a 14 hit?”'] },
      {
        tryIt: {
          kind: 'fight',
          level: 1,
          groups: [{ monsterId: 'bandit', count: 3 }],
          label: 'Set up a practice fight',
          note: 'Loads four level 1 characters against three bandits on the “Plan a fight” screen. Press “Run this fight” there and play a few rounds by yourself. Nobody is watching.',
        },
      },
    ],
  },
  {
    id: 'running-monsters',
    part: 'fights',
    title: 'Running the monsters',
    minutes: 4,
    gist: 'A stat block is a character sheet for a monster. You need four numbers from it, and Augury rolls the rest.',
    blocks: [
      { h: 'Reading a stat block' },
      {
        p: 'A [[stat-block|stat block]] looks dense, but in a fight you use four things: **Armor Class** (what the players must roll to hit it), **hit points** (how much damage it takes to drop), **its attack** (“+3 to hit” is what it adds to the d20, “1d6+1” is the damage), and occasionally **a saving throw**. Everything else can wait until you are curious.',
      },
      { h: 'On the fight screen' },
      {
        list: [
          'Click a monster’s name to see its stat block. Click one of its actions and Augury rolls the attack and the damage, and shows which characters that roll would hit.',
          'Type a number beside anyone and press Hit or Heal to change their hit points.',
          'Press N for the next turn. Augury tracks the round, rolls [[recharge]] abilities, and keeps count of [[death-save|death saves]].',
          'Any [[condition]] you are unsure of: press Ctrl+K and type its name.',
        ],
      },
      { h: 'Playing them like creatures, not like targets' },
      {
        list: [
          '**Monsters want things too.** Bandits want coin and want to live. Wolves want to eat and will not die for it. Ask what this creature wants, and you will know what it does.',
          '**Fights do not have to end in death.** Enemies run when half of them are down. They surrender. They bargain. A captured bandit who talks is worth more to your story than a dead one.',
          '**Spread the attacks around.** Do not pile every monster onto one character, and in your first games leave characters who are already down alone. That is the [[ruthless|Ruthless]] switch in the fight planner, and it is off for a reason.',
        ],
      },
      { h: 'Describe the hit, not the number' },
      {
        p: '“You hit for 7” is bookkeeping. “Your axe bites through his shield arm and he staggers back” is a story. Give one line of description with each blow. And when a player lands the blow that ends the fight, hand it to them:',
      },
      { say: ['“That drops him. How do you finish it?”', '“She sees two of her friends fall, throws down her sword and shouts ‘Enough!’”'] },
    ],
  },
  {
    id: 'fair-fights',
    part: 'fights',
    title: 'Is this fight fair?',
    minutes: 5,
    gist: 'The official difficulty maths is rough. Check a fight before you run it, and remember you can still adjust it while it is happening.',
    blocks: [
      {
        p: 'Every monster has a [[cr|challenge rating]]. The idea is that a CR 1 monster is a fair fight for four level 1 characters. The official method, called rating a fight [[by-the-book|by the book]], adds up the monsters’ experience points and compares the total with a table.',
      },
      {
        p: 'It is often wrong, and mostly for one reason: **numbers matter more than strength.** Four weak monsters get four turns a round. The table tries to correct for that with a multiplier, and frequently overcorrects or undercorrects.',
      },
      { h: 'A second opinion' },
      {
        p: 'On the “Plan a fight” screen, Augury’s [[simulator]] plays your fight out a few thousand times and tells you what tends to happen. It gives a one-word [[verdict]]:',
      },
      {
        table: {
          head: ['Verdict', 'What it means at your table'],
          rows: [
            ['Trivial, Easy', 'Nobody is in real danger. Good for a first fight, or to let the players feel strong.'],
            ['Medium', 'A fair fight. Someone may drop to 0 hit points, and they will get back up.'],
            ['Hard', 'Someone probably drops, and a death is possible. Use it for a climax.'],
            ['Deadly', 'A character dies about one time in seven, or more often. Run it only on purpose.'],
            ['Lethal, Slaughter', 'The whole party is often wiped out. Do not run this by accident.'],
          ],
        },
      },
      {
        title: 'Two real examples, for four level 1 characters',
        box: [
          '**Three bandits.** By the book: Easy. Played out: Easy. The party wins every time, in about two rounds, and someone drops in roughly one fight in ten. This is a good first fight.',
          '**Four goblins.** By the book: Deadly. Played out: Medium. The party still wins, someone drops about one fight in five, and a death is around one in a hundred. The book would have scared you off a perfectly good fight.',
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
      { h: 'For your first sessions, aim for Easy or Medium' },
      {
        p: 'New players do not yet know their characters’ tricks, and you do not yet know how to rescue a fight that is going badly. Start gentle. You can always send in more goblins.',
      },
      { h: 'Fixing a fight while it is happening' },
      {
        list: [
          '**Too hard:** the enemies run, surrender or get what they came for and leave. A monster can have fewer hit points than its stat block says; nobody sees that number but you. A downed character can be captured and not killed.',
          '**Too easy:** let them enjoy it. If it matters, more enemies arrive at the end of the round.',
          '**What not to do:** do not change a die you rolled in the open. Players forgive a hard fight. They do not forgive a rigged one.',
        ],
      },
      {
        p: 'The simulator has limits, and lists them on the screen: it has no map, it plays generic characters, and it skips some monster tricks. Treat it as a second opinion, and trust what you see at your own table more.',
      },
    ],
  },

  // ------------------------------------------------------------------ preparing
  {
    id: 'what-to-prepare',
    part: 'prep',
    title: 'What to prepare, and what to skip',
    minutes: 5,
    gist: 'Prepare a situation, not a script: a strong opening, a few people who want things, a place, some secrets and one fight.',
    blocks: [
      {
        p: 'The classic first mistake is to write a plot: first they go to the inn, then they meet the stranger, then they follow him to the mill. The players will do none of it in that order, and you will spend the night dragging them back onto your track. That is [[railroad|railroading]], and it is the surest way to make their choices feel pointless.',
      },
      {
        p: 'Prepare a **situation**: who is here, what does each of them want, and what happens if nobody interferes. Then whatever the players do, you know how the world reacts.',
      },
      { h: 'One page, about forty minutes' },
      {
        steps: [
          '**An opening scene** that begins with something already happening. Not “you are in a tavern”. “The ferry is halfway across when something bumps the hull.”',
          '**Three or four people**, each with a name, a [[want]] and a way of speaking.',
          '**One or two places** worth describing.',
          '**Three to five things the party could learn.** Write the facts, not where they are found. You will hand them out wherever the players look.',
          '**One fight** that you have checked, and a reason it might not turn into a fight.',
          '**A reward:** coin, a favour owed, a strange object.',
          '**A question to end on.**',
        ],
      },
      { h: 'Where it goes in Augury' },
      {
        list: [
          'People and places go in “People & places”, with what they want and what they hide.',
          'Plot lines go in “Threads”.',
          'Scenes you expect go in as [[idea|ideas]]. During the game, press “It happened” on each one as the players reach it, and it moves into the story.',
        ],
      },
      { h: 'What to skip' },
      {
        p: 'Maps of places they may never visit. Pages of history nobody will hear. Speeches written out word for word. If you catch yourself preparing something the players will only see if they make one particular choice, stop.',
      },
      {
        tryIt: {
          kind: 'starter',
          label: 'Load a finished example of this',
          note: 'Loads “Last Ferry to Hollowmere”, a first adventure prepared exactly this way. Look at how little is written down.',
        },
      },
    ],
  },
  {
    id: 'people-who-want-things',
    part: 'prep',
    title: 'People who want things',
    minutes: 4,
    gist: 'Someone in your world needs a name, a want, and one way of talking. The want is what brings them to life.',
    blocks: [
      {
        p: 'An [[npc|NPC]] does not need a history. They need three things: **a name, something they [[want]], and one manner** you can hold on to. “Captain Orsk. Wants the smuggling kept quiet until the auditor has gone. Speaks slowly and never looks at you.” That is enough to play him for an hour.',
      },
      {
        p: 'The want does the work. Whenever you do not know what someone would say or do, ask what they want, and the answer appears. It also tells you what they do when the players are not there, which is how your world starts to move on its own.',
      },
      { h: 'A secret, sometimes' },
      {
        p: 'Give the important ones a [[secret]]: the captain takes a cut from the smugglers himself. Now the players have something to discover, and you have a reason for him to lie.',
      },
      { h: 'You do not have to do voices' },
      {
        p: 'If voices are not your thing, describe the voice in a line and then speak normally: “She talks fast and never finishes a sentence.” The players will hear it in their heads.',
      },
      { h: 'How they feel about the party' },
      {
        p: 'Augury calls this [[stance]]: hostile, wary, neutral, friendly or ally. Move it when the party earns it. A guard they humiliated becomes hostile. A ferrywoman whose brother they rescue becomes an ally. Players love to see that the world remembers.',
      },
      {
        title: 'Keep a list of spare names',
        box: [
          'Players will ask the name of someone you never planned. Keep six unused names on a card and cross them off as you use them. Then write the new person down, because the players will remember them even if you do not.',
          'In Augury, type @ and a name while you are logging a point, and that person is added for you. Fill in what they want after the game.',
        ],
      },
      { tryIt: { kind: 'go', tab: 'story', label: 'Open People & places', note: 'It is on the left of the Story screen. Add one person, and give them a want.' } },
    ],
  },
  {
    id: 'threads-and-clocks',
    part: 'prep',
    title: 'Threads, clocks and consequences',
    minutes: 5,
    gist: 'A thread is an unanswered question. A clock makes the world move without the players. Choices should come back.',
    blocks: [
      { h: 'Threads' },
      {
        p: 'A [[thread]] is a plot line that runs across sessions, and the easiest way to write one is as a question: “Who pays the smugglers?” “What is under the lake?” Keep two to four open at a time. More than that and nobody, including you, remembers them.',
      },
      { h: 'Clocks' },
      {
        p: 'A [[clock|countdown clock]] is a row of four, six or eight empty segments attached to a danger, with a note of what happens when it fills: “The bell tolls on its own and the drowned walk ashore.” Fill a segment whenever time passes, the party ignores the problem, or something goes wrong.',
      },
      {
        p: 'Two rules make clocks work. **Every tick should show.** The players should notice something each time: a toll at dawn, fish floating belly up. And **when it fills, it happens.** Do not flinch. A world where the bad thing arrives if you ignore it is a world the players take seriously.',
      },
      { h: 'Choices and loose ends' },
      {
        p: 'When the party makes a real decision, write it down as a [[choice]]: “Sold the clapper’s location to the Guild.” When they leave something hanging, write a [[loose-end|loose end]]: “Promised Mirna to find her brother.” Then bring it back two sessions later. The moment a player says “oh no, that is because of what we did” is the best feeling this game has.',
      },
      { h: 'Meanwhile' },
      {
        p: 'Between sessions, ask what each important person did while the party was busy. Write it as a [[meanwhile]] note. It stays out of the recap you read to the players, and it is where your next session comes from.',
      },
      { h: 'In Augury' },
      {
        list: [
          'Type # and a name in a point to tie it to a thread. Click a thread to give it a clock.',
          'Choices and loose ends stay marked “open” until you settle them.',
          '[[what-next|What next]] gathers all of it: clocks about to fill, open choices, threads and people nobody has mentioned for two sessions.',
        ],
      },
      {
        tryIt: {
          kind: 'example',
          label: 'Look at a campaign three sessions in',
          note: 'Loads “The Drowned Bell”, the same story a few sessions later, so you can see threads, a clock one tick from full, and a busy “What next” list.',
        },
      },
    ],
  },
  {
    id: 'clues-and-secrets',
    part: 'prep',
    title: 'Clues, and never hiding the story behind one roll',
    minutes: 3,
    gist: 'If the players must learn something for the game to continue, give them three ways to learn it, and make none of them depend on a single roll.',
    blocks: [
      {
        p: 'Here is how a session dies. The only clue is in the desk. The player searches the desk and rolls a 4. You say “you find nothing”. Everyone looks at each other. The story has stopped, and you are the one who stopped it.',
      },
      { h: 'Three ways in' },
      {
        p: 'For anything the players need to know, prepare three different ways they could find it out: a person who would tell them, a thing they could find, a scene they could witness. They will miss one, misread another, and catch the third. Game masters often call this the three clue rule.',
      },
      { h: 'Let the facts float' },
      {
        p: 'Write down **what** can be learned, not **where**. “The crates are stamped with a lantern.” If the players never open the crates but do question a dock hand, the dock hand mentions the lantern stamp. The fact reaches them by whatever door they chose.',
      },
      { h: 'A failed roll still moves things' },
      {
        p: 'If you do roll for a clue, make failure cost something other than the clue: it takes an hour and the guard changes; they find it but leave a mess; they learn half of it. The story goes on either way, just differently.',
      },
      {
        p: 'In Augury, log what the party learns as a [[clue]]. If a thread or a person has a [[secret]] and no clue points at it yet, “What next” will tell you to plant one.',
      },
    ],
  },

  // ------------------------------------------------------------------ at the table
  {
    id: 'session-zero',
    part: 'table',
    title: 'Before the first session',
    minutes: 4,
    gist: 'Agree what kind of game this is, how the characters know each other, and what nobody wants in it. Ten minutes now saves months later.',
    blocks: [
      {
        p: 'A [[session-zero|session zero]] can be a ten minute chat before you start. Four things to settle:',
      },
      {
        list: [
          '**What kind of game.** Swashbuckling and silly, or grim and dangerous? How long is a session, and how often will you play?',
          '**What stays out.** Ask plainly whether there is anything people do not want in the game. Some tables call these [[lines-and-veils|lines and veils]]: a line never appears; a veil can happen but is not described. Say yours first so it is easy for others.',
          '**Why these characters are together.** Do not start with strangers in a tavern deciding whether to trust each other. Ask each player how their character knows the one to their left.',
          '**What you need from them.** Say it out loud: “Please make characters who want to go on an adventure with these people.” It prevents the lone wolf who refuses every hook.',
        ],
      },
      { h: 'Tell them you are new' },
      {
        p: 'It is the best thing you can do for your nerves. Players are far kinder to a DM who says so, and it gives you permission to pause, look things up and make mistakes.',
      },
      {
        say: [
          '“This is my first time running a game. I will get rules wrong. When I do not know one, I will make a call so we keep moving, and look it up afterwards.”',
          '“Is there anything anyone would rather not have in the game?”',
          '“Before we start: how does your character know the person on your left?”',
        ],
      },
    ],
  },
  {
    id: 'describe-and-pace',
    part: 'table',
    title: 'Describing things, and keeping the game moving',
    minutes: 4,
    gist: 'Describe in two or three details, end with “what do you do?”, and cut any scene that has stopped being interesting.',
    blocks: [
      { h: 'Three details and a question' },
      {
        p: 'Long descriptions lose people. Give something they see, one thing from another sense, and one thing that invites action. Then stop talking and ask.',
      },
      {
        title: 'Flat, and better',
        box: [
          'Flat: “You enter the old pier warehouse. It is dark and there are crates.”',
          'Better: “The warehouse smells of tar and wet rope. Somewhere inside, a lantern is moving between stacked crates, and you hear two voices arguing in whispers. What do you do?”',
        ],
      },
      { h: 'Pacing' },
      {
        list: [
          '**Skip the dull parts.** Travel, shopping and sleeping are one sentence each unless something happens.',
          '**When the energy drops, something happens.** A knock at the door. A scream outside. A messenger out of breath.',
          '**When they are stuck, give them something.** Not the answer: a new fact, or someone arriving who needs something.',
          '**Ask what the characters feel.** “What does your character make of this place?” gets a quiet table talking.',
        ],
      },
      { h: 'How to end a session' },
      {
        p: 'Start looking for an ending ten minutes before time. Stop on a question or a reveal, not when everyone is tired: the door opens, the bell tolls, the letter turns out to be signed by a friend. Then ask what they plan to do next time. Their answer is your preparation list.',
      },
      { say: ['“And that is where we will stop tonight.”', '“What are you all planning to do first next time?”'] },
    ],
  },
  {
    id: 'say-yes',
    part: 'table',
    title: 'Saying yes, and making it up',
    minutes: 4,
    gist: 'When a player has an idea, your first answer should be “yes, and here is what it costs”. When they go somewhere you did not prepare, use what you already have.',
    blocks: [
      { h: 'Four answers to “can I…?”' },
      {
        list: [
          '**Yes.** It works. Use this more than feels natural.',
          '**Yes, and.** It works, and something extra happens because of it.',
          '**Yes, but.** It works at a cost, or with a complication. This is the most useful one.',
          '**No, but.** That cannot work, and here is something close that could.',
        ],
      },
      {
        p: 'A flat “no” is for things that would spoil the game for others. Never use it to protect your plan. If a clever idea skips your whole evening’s preparation, let it, and enjoy how pleased they are.',
      },
      { h: 'When they go off the map' },
      {
        list: [
          '**Reuse.** The scene you prepared for the mill works at the lighthouse. The players never see your notes, so they cannot tell.',
          '**Ask them.** “You have been to this town before. What do you remember about it?” Players give you better material than you would invent, and they are delighted when it becomes true.',
          '**Use what is already in play.** Who has not appeared for a while? Which clock has not ticked? In Augury, “What next” and the [[twist]] button are for exactly this moment.',
          '**Buy time.** “Give me two minutes” is a complete sentence. Nobody minds.',
        ],
      },
      {
        p: 'If you have set up the [[story-partner|story partner]], you can also ask it mid-game: it reads your notes and suggests what could happen next. Treat what it says as a suggestion from a friend who has read your notes. You decide.',
      },
      { say: ['“Yes, you can swing across. But the rope is old, so if you roll under 10 it holds you and then snaps behind you.”', '“You cannot talk the gate open. You could talk your way into the guardhouse, though.”'] },
    ],
  },
  {
    id: 'rulings',
    part: 'table',
    title: 'When you do not know the rule',
    minutes: 3,
    gist: 'Make a fair call in ten seconds, say you will check after the game, and move on.',
    blocks: [
      {
        p: 'You will not know the rule. Often. Experienced DMs do not either. What they have learned is that five minutes of page-flipping costs more than getting it slightly wrong.',
      },
      { h: 'The ten second ruling' },
      {
        steps: [
          'Decide which ability fits.',
          'Pick a [[dc|DC]]: 10, 15 or 20.',
          'Have them roll. Give advantage if the plan was clever.',
          'Say: “That is how it works tonight. I will look it up after.”',
        ],
      },
      {
        list: [
          '**When unsure, favour the players.** A generous mistake is forgotten. A stingy one is remembered.',
          '**Be consistent.** If it worked that way for one player, it works that way for the next.',
          '**Look it up afterwards**, and tell everyone next session what the real rule is. That is how the whole table learns.',
        ],
      },
      { h: 'When a player argues' },
      {
        p: 'Hear them out once, briefly. Then decide. “I hear you. For tonight it works like this, and we will check after.” If they know the rule better than you, thank them and use it. You are the referee, not the expert.',
      },
      { h: 'When you get it wrong' },
      {
        p: 'Say so, fix it going forward, and do not rewind more than a moment. “I had that wrong last week. From now on it works this way.” Nobody thinks less of you. They think more.',
      },
      {
        tryIt: { kind: 'command', label: 'Look something up', note: 'Type a word you are unsure of, such as prone, initiative or advantage, and Augury explains it.' },
      },
    ],
  },
  {
    id: 'spotlight',
    part: 'table',
    title: 'Giving everyone a turn in the light',
    minutes: 3,
    gist: 'Notice who has not spoken lately, and ask them a direct question by their character’s name.',
    blocks: [
      {
        p: 'Left alone, a table drifts toward its loudest player. Sharing the [[spotlight]] is a job nobody else at the table is doing.',
      },
      {
        list: [
          '**Go round.** In a busy scene, ask each player in turn what their character is doing, and resolve them one at a time.',
          '**Ask the quiet ones directly**, by character name, with an easy question: “Sefa, you grew up near water. What do you notice about this lake?”',
          '**Give each character something only they can do.** A lock for the rogue, an old inscription for the wizard, a frightened child for the cleric.',
          '**Steer the loud ones kindly.** “Hold that thought. Brom, what are you doing while this is going on?”',
        ],
      },
      { h: 'When the party splits up' },
      {
        p: 'It is fine. Cut between the groups every few minutes, and cut at a small cliffhanger: “You open the trapdoor and see… hold on. Back at the inn, what are you two doing?” Both groups stay interested because both are waiting.',
      },
      { h: 'Find out what each player came for' },
      {
        p: 'One wants fights, one wants to talk to everyone, one wants puzzles, one mostly wants to hang out with friends. None of them is wrong. After a session or two you will know, and you can drop one thing into each night for each of them.',
      },
    ],
  },
  {
    id: 'when-it-goes-wrong',
    part: 'table',
    title: 'When it goes wrong',
    minutes: 4,
    gist: 'Characters die, preparation gets skipped and arguments happen. Each has a calm answer.',
    blocks: [
      { h: 'A character is dying' },
      {
        p: '[[death-save|Death saves]] give the table time, and any healing ends the danger. If a character does die, let it matter: give them last words, let the others react, do not rush on. Then get that player back into the game fast, with a new character who arrives in the next scene. In your first few sessions, it is perfectly fair to have enemies capture a fallen character and not kill them.',
      },
      { h: 'Everyone is down' },
      {
        p: 'A [[tpk|total party kill]] does not have to end the campaign. They wake in a cell, robbed and in debt to whoever spared them. That is a better story than starting over, and it is why monsters with a [[want]] are more useful than monsters who only kill.',
      },
      { h: 'They skipped everything you prepared' },
      {
        p: 'Good. They found something they care about more. Follow them, improvise, and move your unused scenes to wherever they go next. Nothing you prepared is wasted until the players have seen it.',
      },
      { h: 'An argument about the rules' },
      { p: 'Make a ruling and move on, as in the last lesson. Do not let it eat the night.' },
      { h: 'A player is spoiling it for others' },
      {
        p: 'Do not fix it inside the game, by punishing the character. Talk to the person, privately, after the session, and be plain about what you saw and what you need.',
      },
      { h: 'You have frozen' },
      {
        p: 'Call a five minute break. Get a drink. Look at your notes, or at “What next”. When you come back, start with something happening. It works every time.',
      },
      { say: ['“Let us take five. I want to think about what happens next.”', '“You wake up. It is cold, your hands are tied, and your coin is gone.”'] },
    ],
  },

  // ------------------------------------------------------------------ after
  {
    id: 'after-the-session',
    part: 'after',
    title: 'Notes, the recap, and next time',
    minutes: 4,
    gist: 'Five minutes after each session: write down what happened, tick the clocks, and ask the players what they want to do next.',
    blocks: [
      {
        p: 'A campaign is a memory you keep on the players’ behalf. If you remember what they did three weeks ago, and it matters tonight, they will think you are a genius.',
      },
      { h: 'During the game' },
      {
        p: 'On the Story screen, type one line for anything worth remembering and press Enter. Each line is a [[point]]. A plain one is a [[beat]]. Mark decisions as a [[choice]], promises and questions as a [[loose-end|loose end]], and discoveries as a [[clue]]. If typing during play is too much at first, do it in the five minutes after everyone leaves, while you still remember.',
      },
      { h: 'Right after' },
      {
        steps: [
          'Ask the players what they plan to do next time. Write it down.',
          'Fill a segment on any [[clock]] that should have moved.',
          'Ask what the important people did while the party was busy, and add it as a [[meanwhile]] note.',
          'Read [[what-next|What next]]. Pick two things from it and write them as [[idea|ideas]] for next session.',
        ],
      },
      { h: 'Before the next one' },
      {
        p: 'Press “Start session” so the new night has its own page. Then open “Last time” for a [[recap]] to read aloud, with the off-screen notes left out. Better still, ask a player to recap first. You will learn what they thought was important, which is rarely what you expected.',
      },
      { tryIt: { kind: 'go', tab: 'story', label: 'Open the Story screen', note: 'Type one line into “What just happened?” and press Enter to see how it works.' } },
    ],
  },
  {
    id: 'getting-better',
    part: 'after',
    title: 'Getting better at it',
    minutes: 3,
    gist: 'Ask your players what they enjoyed, steal from everything you love, and run more games.',
    blocks: [
      { h: 'Ask two questions' },
      {
        p: 'At the end of a session, ask each player for one thing they enjoyed and one thing they would like more of. Some tables call it stars and wishes. It takes two minutes, and it tells you exactly what to prepare.',
      },
      { h: 'Listen to what they talk about afterwards' },
      {
        p: 'What the players are still discussing on the way out is what the game is about. If they spent ten minutes on a throwaway shopkeeper, she is now important. Bring her back.',
      },
      { h: 'Steal' },
      {
        p: 'Every DM does. Take the heist from a film, the feud from a novel, the villain from a show. Change the names. By the time your players have been through it, it will be yours.',
      },
      { h: 'Learn rules as they come up' },
      {
        p: 'You do not need to study. After each session, look up the one or two things that came up and confused you. In ten sessions you will know more rules than most players.',
      },
      { h: 'The whole job, again' },
      {
        list: [
          'Their choices change what happens.',
          'Everyone gets a moment.',
          'The game keeps moving.',
        ],
      },
      {
        p: 'If you managed those three, it was a good session, whatever else went wrong. And you will be nervous before the first one. Everybody is. The people at your table want this to be fun as much as you do, and they are on your side.',
      },
    ],
  },

  // ------------------------------------------------------------------ first game
  {
    id: 'first-session',
    part: 'first',
    title: 'Run your first session',
    minutes: 8,
    gist: 'A complete first adventure, “Last Ferry to Hollowmere”: five scenes, one gentle fight, about two and a half hours.',
    blocks: [
      {
        tryIt: {
          kind: 'starter',
          label: 'Load the adventure into Augury',
          note: 'Puts the people, places and plot lines on the Story screen, with the five scenes as ideas. Press “It happened” on each scene as you run it.',
        },
      },
      { h: 'Before the night' },
      {
        list: [
          'Three to five players, and about two and a half hours.',
          'A level 1 character for each player (see “What is on a character sheet”).',
          'Dice, or Augury’s roller on Ctrl+K.',
          'Ten minutes at the start for the chat in “Before the first session”.',
        ],
      },
      { h: 'What is really going on' },
      {
        p: 'Hollowmere is a fishing town on a lake nobody has found the bottom of. Long ago a bell was sunk in it to keep something asleep. **The Lantern Guild**, the town’s moneylenders, have worked out that the bell is valuable and are quietly bringing in diving gear by night. **Mirna Vale**, the ferrywoman, has a younger brother, **Tam**, who the Guild is holding over a debt. **Old Sefa**, a net-mender, remembers the stories. **Captain Orsk** of the toll garrison is paid to look away. The players know none of this at the start. By the end of the night they should know there is something under the lake, that the Guild is after it, and that Mirna needs help.',
      },
      { h: 'Scene 1. The ferry' },
      {
        box: [
          'Read aloud: “It is the last ferry of the day, and the fog has come down so thick you cannot see the shore you left. The ferrywoman poles in silence. Then something bumps the hull from below, slow and heavy, and from deep under the water comes one low note, like a bell.”',
          'Ask each player to describe their character in a sentence, and what they do when the note sounds. There is no danger here. This scene exists so everyone gets to speak. When they land, Mirna waves away their coins: “No fare tonight. You heard it too.”',
        ],
        title: 'Start with something happening',
      },
      { h: 'Scene 2. The net sheds' },
      {
        p: 'Hollowmere is shuttered against the fog, but an old woman is mending nets by lamplight. This is a talking scene. Old Sefa wants company and a hot drink. If the players are kind to her, she tells them freely: there was a bell tower once, before the water rose, and when the bell rings “the lake gives back what it took”. If they are rude, ask for a Charisma check, DC 10, and she tells them half. Either way she mentions strangers unloading at the old pier after dark.',
      },
      { h: 'Scene 3. The old pier' },
      {
        p: 'Three smugglers are unloading crates by lantern light. The players can deal with this however they like, and you should let them:',
      },
      {
        list: [
          '**Sneak up:** a Dexterity (Stealth) check from the noisiest character against DC 10.',
          '**Talk or bluff:** a Charisma check, DC 12. The smugglers are hired hands who do not want trouble.',
          '**Fight:** three bandits. Load it below, then press “Run this fight”. If two of them drop, the third runs for the boat. If a character drops, the smugglers grab one crate and flee.',
        ],
      },
      {
        tryIt: {
          kind: 'fight',
          level: 1,
          groups: [{ monsterId: 'bandit', count: 3 }],
          label: 'Load the pier fight',
          note: 'Four level 1 characters against three bandits. The simulator calls it Easy. Change the party on that screen to match your players.',
        },
      },
      {
        p: 'Whatever happens, they get a look in a crate: diving helmets, coils of chain, and a lantern stamped into every lid. That is the Guild’s mark, and anyone in town can tell them so.',
      },
      { h: 'Scene 4. Mirna’s ask' },
      {
        p: 'Mirna finds them afterwards. Her brother Tam borrowed from the Guild and could not pay, and three weeks ago he stopped coming home. She cannot pay them. She asks anyway. Let the players answer in character. Whatever they say, write it down: a promise is a [[loose-end|loose end]], and a refusal is a [[choice]].',
      },
      { h: 'Scene 5. The toll' },
      {
        box: [
          'Read aloud: “Before anyone can say more, it comes again. Not a note this time. A full toll, rolling up from under the black water, and every dog in Hollowmere starts to howl.”',
          'Stop there. Say “and that is where we end tonight”, and ask what they want to do next time.',
        ],
        title: 'End on a question',
      },
      { h: 'If it goes sideways' },
      {
        table: {
          head: ['If they', 'Then'],
          rows: [
            ['Skip the net sheds', 'Mirna tells them about the pier herself on the walk into town.'],
            ['Ignore the pier', 'The smugglers come past them, carrying a crate, and one drops it.'],
            ['Want to leave town', 'There is no ferry until morning, and the fog is too thick for the road. Be honest that tonight’s adventure is here.'],
            ['Attack someone friendly', 'Ask “are you sure?” once. Then let it happen, and let the town remember.'],
            ['Finish early', 'End early. A short good session beats a padded one.'],
          ],
        },
      },
      { h: 'Afterwards' },
      {
        steps: [
          'On the Story screen, add a line for anything that happened that was not one of the scenes.',
          'Open the thread “The bell under the lake” and fill one segment of its clock. It tolled.',
          'Read “What next”, and press “Start session 2” when you next sit down.',
        ],
      },
      {
        p: 'To see where this story could be three sessions from now, load the example campaign from the lesson on threads and clocks. Then make it your own.',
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
