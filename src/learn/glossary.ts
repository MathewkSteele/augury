/**
 * Every game word and every Augury word a new DM will meet, in plain language.
 * Rules explanations follow the fifth edition rules in the SRD 5.1 (the 2014 rules).
 */

export interface Term {
  id: string;
  /** the word as shown */
  term: string;
  /** other spellings and nicknames, for search */
  also?: string[];
  /** one or two sentences a beginner can act on */
  short: string;
  /** a little more, shown when the term is opened */
  more?: string;
  /** the lesson that teaches it */
  lesson?: string;
}

export const GLOSSARY: Term[] = [
  // ---------- the game ----------
  {
    id: 'dm',
    term: 'Dungeon Master (DM)',
    also: ['game master', 'gm', 'dm'],
    short: 'The person who runs the game: describes the world, plays everyone the players meet, and decides what happens.',
    more: 'That is you. You are not the players’ opponent. You are the world, and the referee.',
    lesson: 'what-is-dnd',
  },
  {
    id: 'pc',
    term: 'Player character (PC)',
    also: ['pc', 'character', 'hero'],
    short: 'A character played by one of the players. The player characters are the heroes of the story.',
    lesson: 'characters',
  },
  {
    id: 'npc',
    term: 'Non-player character (NPC)',
    also: ['npc'],
    short: 'Anyone in the world played by the DM: the innkeeper, the villain, the talking crow.',
    lesson: 'people-who-want-things',
  },
  { id: 'party', term: 'Party', short: 'The group of player characters, taken together.' },
  { id: 'campaign', term: 'Campaign', short: 'One story told over many sessions with the same characters.' },
  { id: 'session', term: 'Session', short: 'One sitting of play, usually two to four hours.' },
  { id: 'one-shot', term: 'One-shot', also: ['oneshot'], short: 'A whole adventure meant to be finished in a single session.' },
  {
    id: 'session-zero',
    term: 'Session zero',
    short: 'A short meeting before play starts, to agree what kind of game this is and how the characters know each other.',
    lesson: 'session-zero',
  },
  {
    id: 'd20',
    term: 'd20 and other dice',
    also: ['dice', 'd4', 'd6', 'd8', 'd10', 'd12', 'die'],
    short: 'A d20 is a twenty-sided die. The number after the “d” is the number of sides.',
    more: '“2d6+3” means roll two six-sided dice, add them together, then add 3. Augury rolls any of these from Ctrl+K.',
    lesson: 'the-one-roll',
  },
  {
    id: 'modifier',
    term: 'Modifier',
    also: ['bonus', 'mod'],
    short: 'A number added to a die roll, such as +3. It comes from the character sheet or the stat block.',
    lesson: 'the-one-roll',
  },
  {
    id: 'ability',
    term: 'Ability scores',
    also: ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma', 'str', 'dex', 'con', 'int', 'wis', 'cha', 'stats'],
    short: 'The six numbers that describe raw talent: Strength, Dexterity, Constitution, Intelligence, Wisdom and Charisma.',
    more: 'Each score gives a modifier, and the modifier is what gets added to rolls. A score of 10 or 11 is +0; every 2 points above or below changes it by 1, so 14 is +2 and 8 is −1.',
    lesson: 'characters',
  },
  {
    id: 'proficiency',
    term: 'Proficiency bonus',
    also: ['proficient', 'prof'],
    short: 'An extra bonus added to things a character is trained in. It is +2 at level 1 and grows to +6 by level 17.',
    lesson: 'characters',
  },
  {
    id: 'skill',
    term: 'Skill',
    also: ['stealth', 'perception', 'persuasion', 'athletics', 'insight', 'investigation', 'deception', 'intimidation'],
    short: 'A narrower use of an ability that a character can be trained in, such as Stealth (Dexterity) or Persuasion (Charisma).',
    lesson: 'characters',
  },
  {
    id: 'check',
    term: 'Ability check',
    also: ['skill check', 'check'],
    short: 'A roll to see whether something uncertain works: d20, plus an ability modifier, plus the proficiency bonus if the character is trained. It succeeds if it meets or beats the DC.',
    lesson: 'the-one-roll',
  },
  {
    id: 'dc',
    term: 'Difficulty Class (DC)',
    also: ['dc', 'difficulty'],
    short: 'The number a roll has to meet or beat. You choose it: 10 is easy, 15 is medium, 20 is hard.',
    lesson: 'the-one-roll',
  },
  {
    id: 'save',
    term: 'Saving throw',
    also: ['save', 'saving throws'],
    short: 'A roll to resist something bad, such as a trap, poison or a spell: d20 plus an ability modifier, against a DC set by the danger.',
    more: 'A stat block that says “DC 13 Dexterity saving throw” means: the target rolls d20 + its Dexterity modifier and needs 13 or more.',
    lesson: 'the-one-roll',
  },
  {
    id: 'advantage',
    term: 'Advantage',
    also: ['adv'],
    short: 'Roll two d20s and keep the higher. You hand it out when circumstances help.',
    more: 'It is the DM’s all-purpose reward: “that’s clever, roll with advantage.”',
    lesson: 'the-one-roll',
  },
  {
    id: 'disadvantage',
    term: 'Disadvantage',
    also: ['dis'],
    short: 'Roll two d20s and keep the lower. One source of advantage and one of disadvantage cancel out.',
    lesson: 'the-one-roll',
  },
  {
    id: 'inspiration',
    term: 'Inspiration',
    short: 'A reward you give a player for great play. They can spend it later to roll once with advantage.',
  },

  // ---------- characters and monsters ----------
  {
    id: 'class',
    term: 'Class',
    also: ['fighter', 'wizard', 'rogue', 'cleric', 'barbarian', 'bard', 'druid', 'monk', 'paladin', 'ranger', 'sorcerer', 'warlock'],
    short: 'A character’s calling, which decides what they are good at: a fighter fights, a wizard casts spells, a rogue sneaks, a cleric heals.',
    lesson: 'characters',
  },
  {
    id: 'level',
    term: 'Level',
    short: 'How experienced a character is, from 1 to 20. New characters start at level 1 and are fragile.',
    lesson: 'characters',
  },
  {
    id: 'xp',
    term: 'Experience points (XP)',
    also: ['xp', 'experience', 'milestone'],
    short: 'Points earned for overcoming challenges; enough of them and a character gains a level.',
    more: 'Many tables skip the counting and simply level everyone up when the story reaches a milestone. For a first campaign that is the easier way.',
  },
  {
    id: 'hp',
    term: 'Hit points (HP)',
    also: ['hp', 'health', 'hit points'],
    short: 'How much harm a creature can take. Damage is subtracted from them, and at 0 the creature falls.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'temp-hp',
    term: 'Temporary hit points',
    also: ['temp hp'],
    short: 'A buffer on top of normal hit points. It is lost first and cannot be healed back.',
  },
  {
    id: 'ac',
    term: 'Armor Class (AC)',
    also: ['ac', 'armor class', 'armour class'],
    short: 'How hard a creature is to hit. An attack hits if its roll meets or beats this number.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'stat-block',
    term: 'Stat block',
    also: ['statblock'],
    short: 'A monster’s numbers in a standard layout: Armor Class, hit points, and what its attacks do.',
    lesson: 'running-monsters',
  },
  {
    id: 'cr',
    term: 'Challenge rating (CR)',
    also: ['cr', 'challenge'],
    short: 'A rough measure of how dangerous a monster is. A CR 1 monster is meant to be a fair fight for four level 1 characters.',
    more: 'It is a rough guide at best, because the number of enemies matters as much as how strong each one is. That is what the fight planner is for.',
    lesson: 'fair-fights',
  },
  {
    id: 'multiattack',
    term: 'Multiattack',
    short: 'A monster ability that lets it make several attacks with a single action.',
  },
  {
    id: 'recharge',
    term: 'Recharge',
    short: 'A powerful ability marked “Recharge 5–6” can be used once; then, at the start of each of the monster’s turns, roll a d6, and on a 5 or 6 it is ready again.',
    more: 'Augury makes this roll for you on the fight screen.',
  },
  {
    id: 'legendary',
    term: 'Legendary actions',
    also: ['legendary resistance'],
    short: 'Extra moves a boss monster takes at the end of other creatures’ turns, so that it is not overwhelmed by numbers.',
    more: 'Legendary resistance is a boss’s limited ability to turn a failed saving throw into a success.',
  },
  {
    id: 'resistance',
    term: 'Resistance, immunity and vulnerability',
    also: ['resistant', 'immune', 'vulnerable'],
    short: 'A creature resistant to a kind of damage takes half of it, an immune one takes none, and a vulnerable one takes double.',
  },

  // ---------- fights ----------
  {
    id: 'encounter',
    term: 'Encounter',
    short: 'One scene with something at stake. People usually mean a fight, but a tense negotiation is an encounter too.',
    lesson: 'fair-fights',
  },
  {
    id: 'initiative',
    term: 'Initiative',
    also: ['init', 'turn order'],
    short: 'The order creatures act in during a fight. Everyone rolls d20 plus their Dexterity modifier when it starts, and the highest goes first.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'round',
    term: 'Round',
    short: 'One trip through the whole initiative order. In the story it lasts about six seconds.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'turn',
    term: 'Turn',
    short: 'One creature’s go within a round: it can move, and take one action.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'action',
    term: 'Action',
    also: ['dash', 'dodge', 'disengage', 'help', 'hide', 'ready'],
    short: 'The main thing done on a turn: attack, cast a spell, dash, dodge, disengage, help, hide, or use an object.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'bonus-action',
    term: 'Bonus action',
    short: 'A quick extra on your turn, available only when a class feature or spell says so. One per turn at most.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'reaction',
    term: 'Reaction',
    short: 'A response made on someone else’s turn, such as an opportunity attack. A creature gets one per round.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'opportunity-attack',
    term: 'Opportunity attack',
    also: ['attack of opportunity'],
    short: 'A free melee attack against an enemy that walks out of your reach without taking the Disengage action.',
  },
  {
    id: 'attack-roll',
    term: 'Attack roll',
    also: ['to hit', 'attack bonus'],
    short: 'A d20 plus the attacker’s bonus, compared with the target’s Armor Class. “+4 to hit” means add 4 to the d20.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'damage',
    term: 'Damage',
    also: ['slashing', 'piercing', 'bludgeoning', 'fire', 'poison', 'necrotic', 'radiant'],
    short: 'What a hit takes off the target’s hit points. “1d8+3 slashing” means roll a d8, add 3; slashing is the kind of damage.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'crit',
    term: 'Critical hit',
    also: ['crit', 'natural 20', 'nat 20', 'natural 1', 'nat 1'],
    short: 'A 20 on the die for an attack roll. It always hits, and the attack’s damage dice are rolled twice.',
    more: 'A 1 on the die always misses. Neither is special on checks and saving throws unless you decide so.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'condition',
    term: 'Condition',
    also: ['prone', 'poisoned', 'stunned', 'frightened', 'grappled', 'restrained', 'blinded', 'charmed', 'paralyzed', 'unconscious'],
    short: 'A lasting state with fixed effects, such as prone, poisoned or frightened.',
    more: 'You do not need to memorise them. Press Ctrl+K and type the name of one to read what it does.',
    lesson: 'running-monsters',
  },
  {
    id: 'death-save',
    term: 'Death saving throw',
    also: ['death saves', 'dying', 'stable', 'stabilize'],
    short: 'A character at 0 hit points rolls a d20 at the start of each of their turns: 10 or more is a success. Three successes and they are stable; three failures and they die.',
    more: 'A 20 puts them back on their feet with 1 hit point, and a 1 counts as two failures. Any healing at all wakes them up.',
    lesson: 'how-a-fight-runs',
  },
  {
    id: 'concentration',
    term: 'Concentration',
    short: 'Some spells last only while the caster concentrates. A caster can hold one at a time, and taking damage can break it.',
    more: 'On taking damage the caster makes a Constitution saving throw against DC 10, or half the damage if that is higher.',
  },
  {
    id: 'spell-slot',
    term: 'Spell slot',
    also: ['slots'],
    short: 'The fuel for spells. Casting a spell of 1st level or higher uses up a slot, and a long rest brings them back.',
  },
  { id: 'cantrip', term: 'Cantrip', short: 'A minor spell that costs nothing and can be cast as often as you like.' },
  {
    id: 'rest',
    term: 'Short rest and long rest',
    also: ['short rest', 'long rest', 'hit dice'],
    short: 'A short rest is about an hour of quiet, in which characters can spend Hit Dice to heal. A long rest is a night’s sleep, and restores hit points and spell slots.',
  },
  {
    id: 'surprise',
    term: 'Surprise',
    also: ['ambush'],
    short: 'Creatures that did not notice the danger when a fight starts cannot move or act on their first turn.',
  },
  {
    id: 'passive-perception',
    term: 'Passive Perception',
    short: 'What a character notices without looking: 10 plus their Wisdom (Perception) modifier. Compare a sneaking creature’s Stealth roll with it.',
  },
  { id: 'cover', term: 'Cover', short: 'Something to hide behind. Half cover adds 2 to Armor Class, and three-quarters cover adds 5.' },
  {
    id: 'tpk',
    term: 'Total party kill (TPK)',
    also: ['tpk', 'wipe'],
    short: 'Every character dead in one fight. It ends most campaigns, so it is the outcome to plan against.',
    lesson: 'fair-fights',
  },
  {
    id: 'theatre',
    term: 'Theatre of the mind',
    also: ['theater of the mind', 'battle map', 'miniatures'],
    short: 'Running a fight by description alone, with no map or miniatures. It is how most first games are played.',
  },

  // ---------- the craft ----------
  {
    id: 'hook',
    term: 'Hook',
    short: 'The reason the characters get involved in the adventure: a plea for help, a debt, a strange sound under the lake.',
    lesson: 'what-to-prepare',
  },
  {
    id: 'read-aloud',
    term: 'Read-aloud text',
    also: ['boxed text'],
    short: 'A short description prepared in advance and read out to the players. Keep it to three sentences.',
    lesson: 'describe-and-pace',
  },
  {
    id: 'railroad',
    term: 'Railroading',
    also: ['railroad'],
    short: 'Forcing the story down one track whatever the players choose. It is the surest way to make their choices feel pointless.',
    lesson: 'what-to-prepare',
  },
  {
    id: 'ruling',
    term: 'Ruling',
    short: 'A decision you make on the spot when you do not know the rule, or there is none. Make it quickly and fairly, and look the rule up after the game.',
    lesson: 'rulings',
  },
  {
    id: 'spotlight',
    term: 'Spotlight',
    short: 'Whose moment it is. Sharing it fairly among the players is one of your main jobs.',
    lesson: 'spotlight',
  },
  {
    id: 'metagaming',
    term: 'Metagaming',
    short: 'Acting on something the player knows and their character could not, such as a monster’s weakness read in a book.',
  },
  { id: 'homebrew', term: 'Homebrew', short: 'Anything you make up yourself: a monster, a town, a rule.' },
  {
    id: 'lines-and-veils',
    term: 'Lines and veils',
    also: ['safety tools', 'limits'],
    short: 'A line is something the table agrees will not appear in the game at all. A veil is something that can happen but is not described.',
    lesson: 'session-zero',
  },

  // ---------- Augury's own words ----------
  {
    id: 'point',
    term: 'Point',
    short: 'One line in Augury’s story log: something that happened, written as it happens.',
    lesson: 'after-the-session',
  },
  { id: 'beat', term: 'Beat', short: 'A point that simply records something that happened.', lesson: 'after-the-session' },
  {
    id: 'choice',
    term: 'Choice',
    short: 'A point recording a decision the party made. Augury keeps it open until you show what it cost or changed.',
    lesson: 'threads-and-clocks',
  },
  { id: 'clue', term: 'Clue', short: 'A point recording something the party learned.', lesson: 'clues-and-secrets' },
  {
    id: 'loose-end',
    term: 'Loose end',
    short: 'A promise, a debt or a question left hanging. Augury keeps it open until you settle it.',
    lesson: 'threads-and-clocks',
  },
  { id: 'reward', term: 'Reward', short: 'A point recording treasure, experience or a favour the party earned.' },
  {
    id: 'meanwhile',
    term: 'Meanwhile',
    also: ['off screen', 'offscreen'],
    short: 'Something that happened where the players could not see it. It is left out of the recap you read to them.',
    lesson: 'threads-and-clocks',
  },
  {
    id: 'idea',
    term: 'Idea',
    short: 'Something that might happen. It is not part of the story until you press “It happened”.',
    more: 'Ideas are where your preparation lives: write the scenes you expect as ideas, and promote each one when the players reach it.',
    lesson: 'what-to-prepare',
  },
  {
    id: 'thread',
    term: 'Thread',
    also: ['plot thread', 'plot line', 'storyline'],
    short: 'A plot line you want to keep hold of across sessions, usually an unanswered question: “Who pays the smugglers?”',
    lesson: 'threads-and-clocks',
  },
  {
    id: 'clock',
    term: 'Countdown clock',
    also: ['clock', 'countdown'],
    short: 'A row of segments on a thread. Fill one each time the danger advances; when the last is filled, the thing happens.',
    more: 'It makes the world move whether or not the players are watching, which is what makes a world feel alive.',
    lesson: 'threads-and-clocks',
  },
  {
    id: 'want',
    term: 'Want',
    also: ['wants', 'motive', 'motivation'],
    short: 'What a character is after. It is the single most useful fact about anyone in your world, because it tells you what they do next.',
    lesson: 'people-who-want-things',
  },
  {
    id: 'secret',
    term: 'Secret',
    also: ['truth'],
    short: 'Something true that the party does not know yet. Secrets are only fun once the players have a way to find them.',
    lesson: 'clues-and-secrets',
  },
  {
    id: 'stance',
    term: 'Stance',
    also: ['attitude', 'hostile', 'friendly', 'ally', 'wary'],
    short: 'How a person or faction feels about the party, from hostile to ally. It should shift with what the party does.',
    lesson: 'people-who-want-things',
  },
  {
    id: 'what-next',
    term: 'What next',
    short: 'Augury’s list of things you set up and have not paid off yet: clocks about to strike, open loose ends, people and threads gone quiet.',
    more: 'It reads only what you wrote down, by fixed rules. It is a reminder list, not a plot.',
    lesson: 'after-the-session',
  },
  {
    id: 'twist',
    term: 'Twist',
    short: 'A complication made by shuffling your own cast and threads at random. Useful when you are stuck.',
    lesson: 'say-yes',
  },
  {
    id: 'recap',
    term: 'Recap',
    also: ['last time', 'previously'],
    short: 'A short reminder of the last session, given at the start of the next one.',
    lesson: 'after-the-session',
  },
  {
    id: 'story-partner',
    term: 'Story partner',
    also: ['claude', 'ai'],
    short: 'An optional helper that reads your campaign notes and answers questions about them. It runs on your own Anthropic API key.',
    lesson: 'say-yes',
  },
  {
    id: 'simulator',
    term: 'Fight simulator',
    also: ['omens', 'odds'],
    short: 'Augury plays a fight out a few thousand times with dice and reports what tends to happen, so you can check it before your players meet it.',
    lesson: 'fair-fights',
  },
  {
    id: 'verdict',
    term: 'Verdict',
    also: ['trivial', 'easy', 'medium', 'hard', 'deadly', 'lethal', 'slaughter', 'weal', 'woe'],
    short: 'The simulator’s one-word summary of a fight, from Trivial to Slaughter. For a first session aim for Easy or Medium.',
    more:
      'Trivial and Easy: nobody is in danger. Medium: a fair fight, and someone may drop to 0. Hard: someone probably drops, and a death is possible. Deadly: a character dies in roughly one fight in seven or more. Lethal and Slaughter: the whole party is often wiped out. “Weal” means it favours the party, “Woe” that it does not.',
    lesson: 'fair-fights',
  },
  {
    id: 'by-the-book',
    term: 'By the book',
    also: ['xp budget', 'adjusted xp'],
    short: 'The official way to rate a fight: add up the monsters’ experience points and compare the total with a table for the party’s level.',
    more: 'It is quick and often wrong, mostly because it guesses at how much the number of enemies matters. Augury shows it beside the simulator’s verdict so you can see when they disagree.',
    lesson: 'fair-fights',
  },
  {
    id: 'walking-in',
    term: 'Walking in',
    also: ['fresh', 'worn', 'spent'],
    short: 'What shape the party is in when the fight starts. A party that has already fought twice today is much easier to kill.',
    lesson: 'fair-fights',
  },
  {
    id: 'formation',
    term: 'Formation',
    also: ['bunched', 'spread'],
    short: 'How tightly the party stands. It decides how many characters one breath of dragon fire, or any other big area, can catch.',
  },
  {
    id: 'ruthless',
    term: 'Ruthless monsters',
    short: 'Whether monsters keep attacking a character who is already down. Most do not; turning this on makes any fight far deadlier.',
    lesson: 'running-monsters',
  },
];

export const TERM_BY_ID = new Map<string, Term>(GLOSSARY.map((t) => [t.id, t]));

/** Terms whose name or nickname matches what was typed, best matches first. */
export function searchTerms(query: string, limit = 5): Term[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const scored: [number, Term][] = [];
  for (const t of GLOSSARY) {
    const names = [t.term.toLowerCase(), ...(t.also ?? []).map((a) => a.toLowerCase())];
    if (names.some((n) => n === q)) scored.push([0, t]);
    else if (names.some((n) => n.startsWith(q))) scored.push([1, t]);
    else if (q.length >= 3 && names.some((n) => n.includes(q))) scored.push([2, t]);
  }
  return scored
    .sort((a, b) => a[0] - b[0])
    .slice(0, limit)
    .map(([, t]) => t);
}
