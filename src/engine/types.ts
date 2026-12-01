export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export const ABILITY_KEYS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export type DamageType =
  | 'acid'
  | 'bludgeoning'
  | 'cold'
  | 'fire'
  | 'force'
  | 'lightning'
  | 'necrotic'
  | 'piercing'
  | 'poison'
  | 'psychic'
  | 'radiant'
  | 'slashing'
  | 'thunder';

export const DAMAGE_TYPES: DamageType[] = [
  'acid',
  'bludgeoning',
  'cold',
  'fire',
  'force',
  'lightning',
  'necrotic',
  'piercing',
  'poison',
  'psychic',
  'radiant',
  'slashing',
  'thunder',
];

export type ConditionId =
  | 'blinded'
  | 'charmed'
  | 'deafened'
  | 'frightened'
  | 'grappled'
  | 'incapacitated'
  | 'invisible'
  | 'paralyzed'
  | 'petrified'
  | 'poisoned'
  | 'prone'
  | 'restrained'
  | 'stunned'
  | 'unconscious';

export const CONDITION_IDS: ConditionId[] = [
  'blinded',
  'charmed',
  'deafened',
  'frightened',
  'grappled',
  'incapacitated',
  'invisible',
  'paralyzed',
  'petrified',
  'poisoned',
  'prone',
  'restrained',
  'stunned',
  'unconscious',
];

export interface DamagePart {
  /** e.g. `2d6+3` */
  dice: string;
  type: DamageType;
}

export interface ConditionRider {
  id: ConditionId;
  /** rounds it lasts if never shaken off (default 10, i.e. one minute) */
  rounds?: number;
  /** the target repeats the save at the end of each of its turns */
  repeat?: boolean;
}

/** Something extra that happens to the target of a hit. */
export interface Rider {
  /** save to resist; omitted means it just happens */
  save?: { ability: AbilityKey; dc: number };
  damage?: DamagePart[];
  /** rider damage is halved, not negated, on a successful save */
  half?: boolean;
  condition?: ConditionRider;
}

interface ActionBase {
  name: string;
  /** default `action`. `legendary` = only usable as a legendary action. */
  timing?: 'action' | 'bonus' | 'legendary';
  /** comes back on a d6 roll of this or higher (5 = "Recharge 5-6") */
  recharge?: number;
  /** uses per fight */
  uses?: number;
  /** spell slot level it consumes (the lowest free slot of at least this level is spent) */
  slot?: number;
  /** named pool it draws from, e.g. ki */
  resource?: { key: string; amount: number };
  /** the cost is paid the first time only (Spiritual Weapon) */
  payOnce?: boolean;
  /** counts as a spell: Magic Resistance applies, weapon riders do not */
  spell?: boolean;
  concentration?: boolean;
}

export interface AttackAction extends ActionBase {
  kind: 'attack';
  toHit: number;
  damage: DamagePart[];
  melee: boolean;
  /** attack rolls made (Extra Attack, Scorching Ray, Eldritch Blast beams) */
  count?: number;
  /** no roll needed (Magic Missile) */
  autoHit?: boolean;
  /** gets past resistance to nonmagical weapons */
  magical?: boolean;
  rider?: Rider;
}

export interface SaveAction extends ActionBase {
  kind: 'save';
  ability: AbilityKey;
  dc: number;
  /** may be empty for a pure condition effect */
  damage: DamagePart[];
  /** half damage on a successful save */
  half: boolean;
  /** how many enemies it can catch at once */
  targets: number;
  condition?: ConditionRider;
  /** a creature that saves is immune to it for the rest of the fight (Frightful Presence) */
  immuneOnSave?: boolean;
}

export interface MultiAction extends ActionBase {
  kind: 'multi';
  /** other actions on the same stat block, by name */
  steps: { use: string; count: number }[];
}

export interface HealAction extends ActionBase {
  kind: 'heal';
  dice: string;
  target: 'downed-ally' | 'self-bloodied';
}

export interface BuffSpec {
  /** extra damage on each qualifying hit */
  perHit?: DamagePart[];
  /** which hits qualify (default `any`) */
  appliesTo?: 'melee' | 'weapon' | 'any';
  /** resistance to bludgeoning, piercing and slashing (Rage) */
  resistPhysical?: boolean;
  /** repeating save effect, applied on casting and at the start of each of the caster's turns */
  aura?: { ability: AbilityKey; dc: number; damage: DamagePart[]; half: boolean; targets: number };
  /** an action available for as long as the buff is up; used once immediately on casting */
  grants?: SaveAction | AttackAction;
}

export interface BuffAction extends ActionBase {
  kind: 'buff';
  buff: BuffSpec;
}

export type Action = AttackAction | SaveAction | MultiAction | HealAction | BuffAction;

/** Passive features the simulator understands. */
export interface Traits {
  /** advantage on attacks while an ally is still up */
  packTactics?: boolean;
  /** advantage on saves against spells */
  magicResistance?: boolean;
  /** regains this much at the start of its turn unless it took one of these damage types */
  regeneration?: { amount: number; stoppedBy: DamageType[] };
  /** Con save (DC 5 + damage) to drop to 1 HP instead of 0, unless radiant or a crit */
  undeadFortitude?: boolean;
  /** failed saves it may turn into successes */
  legendaryResistance?: number;
  /** extra damage on one hit per turn while an ally is up (Sneak Attack, Martial Advantage) */
  oncePerTurn?: DamagePart[];
  /** crits on this d20 roll or higher (default 20) */
  critRange?: number;
  /** attacks in melee with advantage and is attacked with advantage */
  reckless?: boolean;
  /** reaction: halve one hit per round */
  uncannyDodge?: boolean;
  /** Dex saves for half damage become none on a success, half on a failure */
  evasion?: boolean;
  /** reaction: +5 AC against a hit that it would turn into a miss; costs a slot */
  shieldSpell?: boolean;
  /** takes a second action on its turn, this many times per fight */
  actionSurge?: number;
  /** bonus to every save of this character and its front-line allies */
  auraOfProtection?: number;
  /** this character and its front-line allies can't be frightened */
  auraOfCourage?: boolean;
  /** spends spell slots for extra radiant damage on melee hits */
  divineSmite?: boolean;
  /** save DC; spends 1 ki on a melee hit to try to stun */
  stunningStrike?: number;
}

export interface CombatantDef {
  id: string;
  name: string;
  side: 'pc' | 'monster';
  ac: number;
  /** maximum hit points (the average, for monsters) */
  hp: number;
  /** hit points at the start of the fight, if not full */
  startHp?: number;
  /** hit dice, for rolling monster hit points */
  hpDice?: string;
  /** ability scores */
  abilities: Record<AbilityKey, number>;
  /** total saving throw bonuses */
  saves: Record<AbilityKey, number>;
  initBonus: number;
  /** stands in the front line and so draws more attacks */
  front: boolean;
  resist: DamageType[];
  immune: DamageType[];
  vulnerable: DamageType[];
  /** resists or ignores bludgeoning, piercing and slashing from nonmagical attacks */
  nonmagicalPhysical?: 'resist' | 'immune';
  conditionImmune: ConditionId[];
  traits: Traits;
  actions: Action[];
  legendary?: { perRound: number; options: { use: string; cost: number }[] };
  /** spell slots, indexed by level; index 0 unused */
  slots?: number[];
  resources?: Record<string, number>;
  /** on the sheet, but ignored by the simulator. Shown to the DM so nothing is hidden. */
  unmodeled: string[];
  /** on the sheet, with no bearing on a straight fight: senses, breathing, ways of moving */
  asides?: string[];
}

export interface MonsterDef extends CombatantDef {
  side: 'monster';
  cr: number;
  xp: number;
  size: string;
  type: string;
  speed: string;
  /** read from the SRD wording by the importer, not built and tuned by hand */
  auto?: boolean;
}

export type ClassId =
  | 'barbarian'
  | 'bard'
  | 'cleric'
  | 'druid'
  | 'fighter'
  | 'monk'
  | 'paladin'
  | 'ranger'
  | 'rogue'
  | 'sorcerer'
  | 'warlock'
  | 'wizard';

export const CLASS_IDS: ClassId[] = [
  'barbarian',
  'bard',
  'cleric',
  'druid',
  'fighter',
  'monk',
  'paladin',
  'ranger',
  'rogue',
  'sorcerer',
  'warlock',
  'wizard',
];

/** What the DM tells us about a character. Everything else is derived. */
export interface PcSpec {
  id: string;
  name: string;
  klass: ClassId;
  level: number;
  /** override the derived armor class */
  ac?: number;
  /** override the derived maximum hit points */
  hp?: number;
  /** Str, Dex, Con, Int, Wis, Cha at level 1, for a real character instead of the class's usual spread */
  scores?: number[];
  /** the ready-made character this is, if it is one */
  hero?: string;
}

export interface PcDef extends CombatantDef {
  side: 'pc';
  klass: ClassId;
  level: number;
}

/** How beaten up the party is walking in. */
export type PartyCondition = 'fresh' | 'worn' | 'spent';
