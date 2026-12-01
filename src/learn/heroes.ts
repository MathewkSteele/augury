import { mod } from '../engine/rules';
import { ABILITY_KEYS, type AbilityKey, type ClassId, type PcSpec } from '../engine/types';

/**
 * Five ready-made level 1 characters for "Last Ferry to Hollowmere", built by the 2014 rules in
 * the SRD 5.1: the standard array (15, 14, 13, 12, 10, 8) plus racial bonuses, starting gear,
 * and only SRD races, classes and subclasses. Every number on a sheet is worked out here from
 * the scores, so a sheet can't disagree with itself, and the fight screens build the same
 * character from the same scores.
 *
 * The words are written to the player as "you", so anyone can play any of them.
 */

export type SkillId =
  | 'acrobatics'
  | 'animal'
  | 'arcana'
  | 'athletics'
  | 'deception'
  | 'history'
  | 'insight'
  | 'intimidation'
  | 'investigation'
  | 'medicine'
  | 'nature'
  | 'perception'
  | 'performance'
  | 'persuasion'
  | 'religion'
  | 'sleight'
  | 'stealth'
  | 'survival';

export const SKILLS: Record<SkillId, { label: string; ability: AbilityKey }> = {
  acrobatics: { label: 'Acrobatics', ability: 'dex' },
  animal: { label: 'Animal Handling', ability: 'wis' },
  arcana: { label: 'Arcana', ability: 'int' },
  athletics: { label: 'Athletics', ability: 'str' },
  deception: { label: 'Deception', ability: 'cha' },
  history: { label: 'History', ability: 'int' },
  insight: { label: 'Insight', ability: 'wis' },
  intimidation: { label: 'Intimidation', ability: 'cha' },
  investigation: { label: 'Investigation', ability: 'int' },
  medicine: { label: 'Medicine', ability: 'wis' },
  nature: { label: 'Nature', ability: 'int' },
  perception: { label: 'Perception', ability: 'wis' },
  performance: { label: 'Performance', ability: 'cha' },
  persuasion: { label: 'Persuasion', ability: 'cha' },
  religion: { label: 'Religion', ability: 'int' },
  sleight: { label: 'Sleight of Hand', ability: 'dex' },
  stealth: { label: 'Stealth', ability: 'dex' },
  survival: { label: 'Survival', ability: 'wis' },
};

export const ABILITY_NAMES: Record<AbilityKey, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};

export interface HeroAttack {
  name: string;
  /** the ability it uses; spells use the caster's ability and add nothing to damage */
  ability: AbilityKey;
  dice: string;
  type: string;
  spell?: boolean;
  /** range, reach and anything else worth knowing, in a few words */
  note?: string;
}

export interface HeroSpell {
  name: string;
  text: string;
}

export interface Hero {
  id: string;
  name: string;
  klass: ClassId;
  /** as it's printed: "Half-orc fighter" */
  race: string;
  concept: string;
  /** Str, Dex, Con, Int, Wis, Cha, racial bonuses included */
  scores: [number, number, number, number, number, number];
  /** what the race added, in the same order, so a test can check the scores add up */
  racial: [number, number, number, number, number, number];
  hitDie: number;
  ac: number;
  acNote: string;
  speed: number;
  small?: boolean;
  saves: AbilityKey[];
  skills: SkillId[];
  expertise?: SkillId[];
  /** tools and other things they're trained in */
  tools?: string;
  attacks: HeroAttack[];
  features: { name: string; text: string }[];
  spells?: {
    ability: AbilityKey;
    slots: number;
    cantrips: HeroSpell[];
    ready: HeroSpell[];
    /** in the spellbook, or otherwise known, but not ready */
    other?: HeroSpell[];
    note: string;
  };
  equipment: string;
  languages: string;
  /** why they're on the last ferry, to the player */
  hook: string;
  personality: string;
  say: string;
  /** what to do on a turn in a fight, for a first-time player */
  turn: string;
  /** for the DM only: how this character's story ties into the campaign */
  dm: string;
  /** names in the campaign this character is tied to */
  ties: string[];
  levels: { level: 2 | 3; text: string }[];
}

export const HEROES: Hero[] = [
  {
    id: 'grell',
    name: 'Grell Thane',
    klass: 'fighter',
    race: 'Half-orc',
    concept: 'An ex-guard from the toll garrison, back in town after quitting.',
    scores: [17, 13, 15, 8, 12, 10],
    racial: [2, 0, 1, 0, 0, 0],
    hitDie: 10,
    ac: 16,
    acNote: 'Chain mail. It’s heavy, so you have disadvantage on Stealth.',
    speed: 30,
    saves: ['str', 'con'],
    skills: ['athletics', 'perception', 'intimidation', 'insight', 'survival'],
    attacks: [
      {
        name: 'Greatsword',
        ability: 'str',
        dice: '2d6',
        type: 'slashing',
        note: 'Two hands. Reach 5 ft.',
      },
      {
        name: 'Handaxe',
        ability: 'str',
        dice: '1d6',
        type: 'slashing',
        note: 'Thrown 20 ft (60 at a stretch). You have two.',
      },
    ],
    features: [
      {
        name: 'Great Weapon Fighting',
        text: 'When you roll a 1 or a 2 on a damage die for the greatsword, roll that die again and use the new roll.',
      },
      {
        name: 'Second Wind',
        text: 'Once between rests, as a bonus action, you get back 1d10 + 1 hit points.',
      },
      {
        name: 'Relentless Endurance',
        text: 'Once per long rest, when something drops you to 0 hit points without killing you outright, you drop to 1 instead.',
      },
      {
        name: 'Savage Attacks',
        text: 'When you score a critical hit with a melee weapon, roll one of its damage dice once more and add it.',
      },
      {
        name: 'Darkvision',
        text: 'You can see in the dark up to 60 feet, in shades of grey.',
      },
    ],
    equipment:
      'Chain mail, greatsword, two handaxes, an explorer’s pack (backpack, bedroll, mess kit, tinderbox, 10 torches, 10 days of rations, waterskin, 50 feet of rope), your old garrison badge, 10 gold pieces.',
    languages: 'Common, Orc',
    hook: 'You did two years in the toll garrison at Hollowmere under Captain Orsk. One night he sent you away from the old pier and told you to forget the crates you’d seen being unloaded there. You quit that spring. You’ve told yourself you’re coming back for the fishing work, but you never did forget those crates.',
    personality: 'Blunt, and slow to trust anyone in charge. You can’t stand bullies, and you used to work for one.',
    say: 'I’ve stood on that pier before. Let me go first.',
    turn: 'Walk up to whoever looks most dangerous and swing the greatsword. If you’re hurt, use Second Wind as well. It’s a bonus action, so you still get your attack.',
    dm: 'Orsk remembers this one and gets twitchy around them, which tells the party something before anyone’s said a word. It’s a straight line to the old pier in session 1 and the toll house in session 2.',
    ties: ['Captain Orsk', 'The old pier'],
    levels: [
      {
        level: 2,
        text: 'Action Surge: once between rests, take one more action on your turn. Most of the time that means a second swing.',
      },
      {
        level: 3,
        text: 'You become a Champion. Improved Critical: your weapon attacks are critical hits on a 19 as well as a 20.',
      },
    ],
  },
  {
    id: 'ama',
    name: 'Ama Ruel',
    klass: 'cleric',
    race: 'Human',
    concept: 'A priest of the crossings, sent to open up a chapel nobody’s prayed in for years.',
    scores: [15, 11, 14, 9, 16, 13],
    racial: [1, 1, 1, 1, 1, 1],
    hitDie: 8,
    ac: 18,
    acNote: 'Chain mail and a shield. The armor’s heavy, so you have disadvantage on Stealth.',
    speed: 30,
    saves: ['wis', 'cha'],
    skills: ['medicine', 'persuasion', 'insight', 'religion'],
    attacks: [
      {
        name: 'Mace',
        ability: 'str',
        dice: '1d6',
        type: 'bludgeoning',
        note: 'Reach 5 ft.',
      },
      {
        name: 'Light crossbow',
        ability: 'dex',
        dice: '1d8',
        type: 'piercing',
        note: 'Range 80 ft (320 at a stretch). 20 bolts.',
      },
      {
        name: 'Sacred Flame',
        ability: 'wis',
        dice: '1d8',
        type: 'radiant',
        spell: true,
        note: 'Not an attack roll: they make a DC 13 Dexterity save.',
      },
    ],
    features: [
      {
        name: 'Disciple of Life',
        text: 'Your healing spells heal more: add 2 + the spell’s level, so +3 for a 1st-level spell. It’s already added in below.',
      },
      {
        name: 'Shelter of the Faithful',
        text: 'Temples of your faith will give you and your friends a meal and a bed.',
      },
    ],
    spells: {
      ability: 'wis',
      slots: 2,
      cantrips: [
        {
          name: 'Sacred Flame',
          text: 'One creature you can see within 60 feet makes a DC 13 Dexterity save or takes 1d8 radiant damage. Hiding behind something doesn’t help it.',
        },
        {
          name: 'Guidance',
          text: 'Touch someone. Once in the next minute, they add 1d4 to an ability check. Concentration.',
        },
        {
          name: 'Spare the Dying',
          text: 'Touch someone at 0 hit points. They stop making death saves and stay down, but stable.',
        },
      ],
      ready: [
        {
          name: 'Bless',
          text: 'Up to three people add 1d4 to their attack rolls and saving throws for a minute. Concentration. Always ready.',
        },
        {
          name: 'Cure Wounds',
          text: 'Touch someone and they get back 1d8 + 6 hit points. Always ready.',
        },
        {
          name: 'Healing Word',
          text: 'Bonus action. Someone you can see within 60 feet gets back 1d4 + 6 hit points.',
        },
        {
          name: 'Guiding Bolt',
          text: 'Ranged spell attack (+5) at someone within 120 feet. 4d6 radiant damage, and the next attack against them before the end of your next turn has advantage.',
        },
        {
          name: 'Sanctuary',
          text: 'Bonus action. Protect someone within 30 feet for a minute: anyone who tries to attack them makes a DC 13 Wisdom save or has to pick another target. It ends if the protected person attacks or casts a spell that hurts someone.',
        },
        {
          name: 'Detect Evil and Good',
          text: 'For up to 10 minutes you can sense undead, fiends and other unnatural things within 30 feet, and where they are. Concentration.',
        },
      ],
      note: 'Each 1st-level spell uses one of your two slots. You get them back after a long rest. After a long rest you can also swap which four spells you have ready, besides Bless and Cure Wounds. If you cast Healing Word, the only other spell you can cast that turn is a cantrip like Sacred Flame.',
    },
    equipment:
      'Chain mail, shield, mace, light crossbow and 20 bolts, a holy symbol of Saint Corran, a priest’s pack (backpack, blanket, 10 candles, tinderbox, alms box, 2 blocks of incense, censer, vestments, 2 days of rations, waterskin), a prayer book, 15 gold pieces.',
    languages: 'Common, Dwarvish, Elvish, Halfling',
    hook: 'You’re a priest of Saint Corran, who looks after crossings and the people who make them. Your shrine in the city got a letter from Hollowmere: the old chapel on the north shore has stood empty for years, half under water, and the fishermen have started leaving offerings at the lake’s edge again. Nobody would say who to. You’ve been sent to open the chapel up and find out.',
    personality: 'Kind, and stubborn with it. You’ll sit with anyone, and you won’t be hurried.',
    say: 'Nobody’s past helping. Sit down and tell me what happened.',
    turn: 'Stay near the others. Cast Sacred Flame at an enemy, or hit one with your mace if it’s next to you. When a friend drops to 0 hit points, Healing Word gets them back up from 60 feet away as a bonus action, and you still get your action.',
    dm: 'The chapel on the north shore is the Ringers’ Chapel, where the story breaks open in session 4. A priest gives Old Sefa a reason to talk sooner, and Turn Undead at level 2 matters a lot once the drowned turn up.',
    ties: ['The Ringers’ Chapel', 'Old Sefa'],
    levels: [
      {
        level: 2,
        text: 'Channel Divinity, once between rests. Turn Undead: every undead creature within 30 feet that can see or hear you makes a DC 13 Wisdom save or runs from you for a minute. Or Preserve Life: share out 10 hit points among hurt people within 30 feet, none above half their maximum. You also get a third 1st-level slot.',
      },
      {
        level: 3,
        text: '2nd-level spells. You have four 1st-level slots and two 2nd-level ones, and Lesser Restoration and Spiritual Weapon are always ready.',
      },
    ],
  },
  {
    id: 'lark',
    name: 'Lark Fennick',
    klass: 'rogue',
    race: 'Lightfoot halfling',
    concept: 'A small-time thief whose debt the Lantern Guild has just bought.',
    scores: [8, 17, 14, 10, 12, 14],
    racial: [0, 2, 0, 0, 0, 1],
    hitDie: 8,
    ac: 14,
    acNote: 'Leather armor.',
    speed: 25,
    small: true,
    saves: ['dex', 'int'],
    skills: ['stealth', 'sleight', 'perception', 'deception', 'investigation', 'persuasion'],
    expertise: ['stealth'],
    tools: 'Thieves’ tools (picking locks, disarming traps): +7',
    attacks: [
      {
        name: 'Rapier',
        ability: 'dex',
        dice: '1d8',
        type: 'piercing',
        note: 'Reach 5 ft. Sneak Attack works with it.',
      },
      {
        name: 'Shortbow',
        ability: 'dex',
        dice: '1d6',
        type: 'piercing',
        note: 'Range 80 ft (320 at a stretch). 20 arrows.',
      },
      {
        name: 'Dagger',
        ability: 'dex',
        dice: '1d4',
        type: 'piercing',
        note: 'Thrown 20 ft (60 at a stretch). You have two.',
      },
    ],
    features: [
      {
        name: 'Sneak Attack',
        text: 'Once per turn, add 1d6 to the damage when you hit with the rapier, the shortbow or a dagger, if you had advantage on the attack, or if one of your friends is right next to the target and you don’t have disadvantage.',
      },
      {
        name: 'Expertise',
        text: 'You’re twice as practised at Stealth and with thieves’ tools as anyone else. It’s already counted in.',
      },
      {
        name: 'Thieves’ Cant',
        text: 'The slang and secret signs crooks use to pass messages. Only other crooks understand it.',
      },
      {
        name: 'Lucky',
        text: 'When you roll a 1 on the d20 for an attack, ability check or saving throw, roll again and use the new roll.',
      },
      {
        name: 'Brave',
        text: 'You have advantage on saving throws against being frightened.',
      },
      {
        name: 'Nimble',
        text: 'You can move through the space of anyone bigger than you.',
      },
      {
        name: 'Naturally Stealthy',
        text: 'You can try to hide even when the only thing hiding you is someone bigger than you.',
      },
    ],
    equipment:
      'Leather armor, rapier, shortbow and 20 arrows, two daggers, thieves’ tools, a burglar’s pack (backpack, bag of 1,000 ball bearings, 10 feet of string, bell, 5 candles, crowbar, hammer, 10 pitons, hooded lantern, 2 flasks of oil, 5 days of rations, tinderbox, waterskin, 50 feet of rope), the Guild’s letter, 8 gold pieces.',
    languages: 'Common, Halfling, Thieves’ Cant',
    hook: 'You owe money. Not a lot, but enough, and last month the Lantern Guild bought your debt off the people you owed. Their letter said to report to their counting house in Hollowmere by the end of the week “to arrange repayment”. You’ve come to find out what they want from you, and to get a look at their books before they get a good look at you.',
    personality: 'Quick, cheerful, and always watching the exits. You’ll do a favour for anyone who might owe you one back.',
    say: 'Nobody saw anything. Least of all me.',
    turn: 'Stay close to a friend who’s fighting. When they’re next to your target, a hit with the rapier or shortbow adds your Sneak Attack. When it gets rough, duck behind someone bigger and hide.',
    dm: 'Dessa Quill knows this name from her books. Her deal at the counting house in session 2 can knock this debt off as well as some of Tam’s, which gives the offer more pull. Tam Vale is in the same trap with more to lose.',
    ties: ['Dessa Quill', 'The Lantern Guild', 'Tam Vale'],
    levels: [
      {
        level: 2,
        text: 'Cunning Action: on each of your turns you can Dash, Disengage or Hide as a bonus action. So you can stab something and then slip away or duck out of sight.',
      },
      {
        level: 3,
        text: 'Sneak Attack goes up to 2d6. You become a Thief: Cunning Action can also pick a lock, pick a pocket or use an object, and climbing costs you no extra movement.',
      },
    ],
  },
  {
    id: 'ilyan',
    name: 'Ilyan Sorrel',
    klass: 'wizard',
    race: 'High elf',
    concept: 'A scholar of old bells, chasing one that isn’t on any map.',
    scores: [8, 16, 13, 16, 12, 10],
    racial: [0, 2, 0, 1, 0, 0],
    hitDie: 6,
    ac: 13,
    acNote: 'No armor. Cast Mage Armor in the morning and it’s 16 all day.',
    speed: 30,
    saves: ['int', 'wis'],
    skills: ['arcana', 'history', 'perception', 'investigation', 'religion'],
    attacks: [
      {
        name: 'Fire Bolt',
        ability: 'int',
        dice: '1d10',
        type: 'fire',
        spell: true,
        note: 'Range 120 ft. Costs nothing, so use it every turn.',
      },
      {
        name: 'Dagger',
        ability: 'dex',
        dice: '1d4',
        type: 'piercing',
        note: 'Reach 5 ft, or thrown 20 ft.',
      },
    ],
    features: [
      {
        name: 'Arcane Recovery',
        text: 'Once a day, when you finish a short rest, you get back one used spell slot.',
      },
      {
        name: 'Rituals',
        text: 'You can cast Detect Magic and Comprehend Languages straight from your spellbook without using a slot, if you take 10 extra minutes over it.',
      },
      {
        name: 'Darkvision',
        text: 'You can see in the dark up to 60 feet, in shades of grey.',
      },
      {
        name: 'Fey Ancestry',
        text: 'You have advantage on saves against being charmed, and magic can’t put you to sleep.',
      },
      {
        name: 'Trance',
        text: 'You don’t sleep. Four hours of quiet meditation does you as much good as eight hours’ sleep.',
      },
    ],
    spells: {
      ability: 'int',
      slots: 2,
      cantrips: [
        {
          name: 'Fire Bolt',
          text: 'Ranged spell attack (+5) at someone within 120 feet. 1d10 fire damage.',
        },
        {
          name: 'Light',
          text: 'Touch an object and it glows like a torch for an hour.',
        },
        {
          name: 'Mage Hand',
          text: 'A ghostly hand appears within 30 feet for a minute. It can pick up, open or carry things up to 10 pounds, but it can’t attack.',
        },
        {
          name: 'Minor Illusion',
          text: 'Make a sound, or a small still picture of an object, somewhere within 30 feet for a minute. Anyone who studies it closely can tell it’s fake.',
        },
      ],
      ready: [
        {
          name: 'Magic Missile',
          text: 'Three glowing darts that always hit, 1d4 + 1 force damage each, within 120 feet. Send them all at one target or split them up.',
        },
        {
          name: 'Shield',
          text: 'Reaction, when something hits you: +5 to your AC until your next turn, which can turn that hit into a miss.',
        },
        {
          name: 'Burning Hands',
          text: 'A 15-foot cone of fire from your hands. Everyone in it makes a DC 13 Dexterity save and takes 3d6 fire damage, or half if they make it. Careful with your friends.',
        },
        {
          name: 'Mage Armor',
          text: 'Touch someone who isn’t wearing armor. For 8 hours their AC is 13 + their Dexterity modifier. On you that’s 16.',
        },
      ],
      other: [
        {
          name: 'Detect Magic',
          text: 'For up to 10 minutes you sense magic within 30 feet and can see a glow around anything magical. Concentration. A ritual.',
        },
        {
          name: 'Comprehend Languages',
          text: 'For an hour you understand any language you hear, and can read any writing you touch. A ritual.',
        },
      ],
      note: 'Each 1st-level spell uses one of your two slots, and you get them back after a long rest. Your spellbook has six 1st-level spells. Each morning you choose four to have ready. The last two are rituals you can cast from the book any time you’ve got 10 minutes.',
    },
    equipment:
      'Dagger, component pouch, spellbook, a scholar’s pack (backpack, book of lore, bottle of ink, pen, 10 sheets of parchment, little bag of sand, small knife), the bell-founder’s notebook, 10 gold pieces.',
    languages: 'Common, Elvish, Draconic, Dwarvish',
    hook: 'You study bells. Old ones, the kind towns used to ring for reasons nobody remembers. A bell-founder’s notebook you picked up in the city mentions a bell “cast in bronze, banded in silver, for the ringers of Hollowmere”, with a warning cast around its rim. Nobody at the college had heard of Hollowmere. You took the last ferry to find out if the bell’s real, and what the warning says.',
    personality: 'Curious, chatty, and no good at knowing when to stop asking questions. You take notes on everything.',
    say: 'Wait. Before anyone touches it, let me write this down.',
    turn: 'Keep your distance and cast Fire Bolt every turn, since it costs nothing. Save your two spell slots for when it counts. Magic Missile never misses, Burning Hands catches a group, and Shield can turn a hit into a miss.',
    dm: 'The warning on the rim is “Six to wake, none to sleep”, and this character can read any writing with Comprehend Languages. Pay it off when Tam mentions the writing in session 3 and at the chapel paintings in session 4.',
    ties: ['The drowned bell'],
    levels: [
      {
        level: 2,
        text: 'You become an Evocation wizard. When you cast a spell like Burning Hands, you can pick friends caught in it (1 + the spell’s level of them) and they take no damage. You also get a third 1st-level slot and two new spells for your book.',
      },
      {
        level: 3,
        text: '2nd-level spells. You have four 1st-level slots and two 2nd-level ones, and two more spells for your book. Scorching Ray is a good first pick.',
      },
    ],
  },
  {
    id: 'ruun',
    name: 'Ruun Saltbreaker',
    klass: 'barbarian',
    race: 'Silver dragonborn',
    concept: 'A deckhand come looking for an old friend who stopped writing.',
    scores: [17, 13, 14, 8, 12, 11],
    racial: [2, 0, 0, 0, 0, 1],
    hitDie: 12,
    ac: 13,
    acNote: 'No armor: 10 + your Dexterity and Constitution modifiers.',
    speed: 30,
    saves: ['str', 'con'],
    skills: ['athletics', 'survival', 'perception', 'intimidation'],
    tools: 'Boats: you can sail and handle one',
    attacks: [
      {
        name: 'Greataxe',
        ability: 'str',
        dice: '1d12',
        type: 'slashing',
        note: 'Two hands. Reach 5 ft. +2 damage while raging.',
      },
      {
        name: 'Handaxe',
        ability: 'str',
        dice: '1d6',
        type: 'slashing',
        note: 'Thrown 20 ft (60 at a stretch). You have two.',
      },
      {
        name: 'Javelin',
        ability: 'str',
        dice: '1d6',
        type: 'piercing',
        note: 'Thrown 30 ft (120 at a stretch). You have four.',
      },
    ],
    features: [
      {
        name: 'Rage',
        text: 'Bonus action, twice per long rest, and it lasts a minute. While you’re raging you do +2 damage with melee weapons, have advantage on Strength checks and saves, and take half damage from weapons. You can’t cast spells. It ends early if a turn goes by without you attacking anyone or getting hurt.',
      },
      {
        name: 'Unarmored Defense',
        text: 'With no armor on, your AC is 10 + your Dexterity and Constitution modifiers. That’s the 13 above.',
      },
      {
        name: 'Breath Weapon',
        text: 'Action, once between rests. Breathe a 15-foot cone of freezing air. Everyone in it makes a DC 12 Constitution save and takes 2d6 cold damage, or half if they make it.',
      },
      { name: 'Cold resistance', text: 'Cold damage only does half to you.' },
    ],
    equipment:
      'Greataxe, two handaxes, four javelins, an explorer’s pack (backpack, bedroll, mess kit, tinderbox, 10 torches, 10 days of rations, waterskin, 50 feet of rope), a fishing net, Tam’s last letter, 6 gold pieces.',
    languages: 'Common, Draconic',
    hook: 'Two summers ago you worked a fishing boat with Tam Vale, a skinny kid from Hollowmere who never stopped talking about his sister’s ferry. He still owes you two silver and a drink. His last letter said he’d found “steady work across the water” and would pay you back soon. That was three months ago, and there’s been nothing since.',
    personality: 'Big, loud and loyal. You trust people until they give you a reason not to, and then you don’t forget it.',
    say: 'Where’s Tam? I’m not asking twice.',
    turn: 'On your first turn in a fight, start a Rage (a bonus action), then get in close and hit something with the greataxe. Save your breath for when three or four enemies are bunched up in front of you.',
    dm: 'A personal reason to find Tam from the first night. Mirna warms to this character faster once she hears they know her brother, and “across the water” points at the bell tower.',
    ties: ['Tam Vale', 'Mirna Vale'],
    levels: [
      {
        level: 2,
        text: 'Reckless Attack: when you attack, you can choose to have advantage on your melee attacks this turn, but attacks against you have advantage until your next turn. Danger Sense: advantage on Dexterity saves against things you can see coming, like traps and spells.',
      },
      {
        level: 3,
        text: 'A third Rage a day. You become a Berserker: while raging you can make one more melee attack as a bonus action each turn, but you’re worn out afterwards (a level of exhaustion, so disadvantage on ability checks until you’ve had a long rest).',
      },
    ],
  },
];

export const HERO_BY_ID = new Map(HEROES.map((h) => [h.id, h]));

/** The scores every hero was built from, before racial bonuses. */
export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];

/** The proficiency bonus for levels 1 to 4. */
export const PROF = 2;

const signed = (n: number): string => (n >= 0 ? `+${n}` : `${n}`);

export interface HeroNumbers {
  mods: Record<AbilityKey, number>;
  saves: Record<AbilityKey, number>;
  skills: {
    id: SkillId;
    label: string;
    ability: AbilityKey;
    bonus: number;
    expert: boolean;
  }[];
  initiative: number;
  passive: number;
  hp: number;
  /** hit points gained at levels 2 and 3, taking the fixed value for the hit die */
  hpPerLevel: number;
  attacks: { name: string; hit: string; damage: string; note?: string }[];
  spellDc?: number;
  spellAttack?: number;
}

/** Everything on the sheet that's worked out from the scores. */
export function heroNumbers(h: Hero): HeroNumbers {
  const mods = {} as Record<AbilityKey, number>;
  const saves = {} as Record<AbilityKey, number>;
  ABILITY_KEYS.forEach((k, i) => {
    mods[k] = mod(h.scores[i]);
    saves[k] = mods[k] + (h.saves.includes(k) ? PROF : 0);
  });
  const skills = h.skills.map((id) => {
    const s = SKILLS[id];
    const expert = !!h.expertise?.includes(id);
    return {
      id,
      label: s.label,
      ability: s.ability,
      bonus: mods[s.ability] + PROF * (expert ? 2 : 1),
      expert,
    };
  });
  const perception = skills.find((s) => s.id === 'perception')?.bonus ?? mods.wis;
  const cast = h.spells?.ability;
  const attacks = h.attacks.map((a) => {
    const m = a.spell && cast ? mods[cast] : mods[a.ability];
    const bonus = m + PROF;
    const damage = a.spell ? `${a.dice} ${a.type}` : `${a.dice}${m ? ` ${m > 0 ? '+' : '−'} ${Math.abs(m)}` : ''} ${a.type}`;
    const save = a.spell && /save/i.test(a.note ?? '');
    return {
      name: a.name,
      hit: save ? 'save' : signed(bonus),
      damage,
      note: a.note,
    };
  });
  return {
    mods,
    saves,
    skills,
    initiative: mods.dex,
    passive: 10 + perception,
    hp: h.hitDie + mods.con,
    hpPerLevel: h.hitDie / 2 + 1 + mods.con,
    attacks,
    spellDc: cast ? 8 + PROF + mods[cast] : undefined,
    spellAttack: cast ? PROF + mods[cast] : undefined,
  };
}

export const showMod = signed;

/** The hero as a member of the party on the fight screens. */
export function heroSpec(h: Hero, level = 1): PcSpec {
  return {
    id: `hero-${h.id}`,
    name: h.name,
    klass: h.klass,
    level: Math.max(1, Math.min(20, level)),
    scores: [...h.scores],
    hero: h.id,
  };
}

/** What Claude is told about a hero who's in the party. */
export function heroAbout(h: Hero): string {
  return `${h.race} ${h.klass}. ${h.concept} Their sheet tells the player: “${h.hook}” How it ties in, DM only: ${h.dm}`;
}
