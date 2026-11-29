/** What kind of thing a point records. Two of them stay open until the DM settles them. */
export type PointKind = 'beat' | 'choice' | 'clue' | 'loose' | 'reward' | 'meanwhile' | 'idea';

export const POINT_KINDS: { id: PointKind; label: string; hint: string }[] = [
  { id: 'beat', label: 'Beat', hint: 'Something that happened.' },
  { id: 'choice', label: 'Choice', hint: 'A decision the party made. It stays open until you show what it cost or changed.' },
  { id: 'clue', label: 'Clue', hint: 'Something the party learned.' },
  { id: 'loose', label: 'Loose end', hint: 'A promise, a debt or a question left hanging. It stays open until you settle it.' },
  { id: 'reward', label: 'Reward', hint: 'Treasure, experience or a favour earned.' },
  { id: 'meanwhile', label: 'Meanwhile', hint: 'Something that happened off screen. Left out of the recap you read to the players.' },
  { id: 'idea', label: 'Idea', hint: 'Something that might happen. Not part of the story until you say it happened.' },
];

export const KIND_LABEL = Object.fromEntries(POINT_KINDS.map((k) => [k.id, k.label])) as Record<PointKind, string>;

/** Kinds that stay open until settled. */
export const OPEN_KINDS: PointKind[] = ['choice', 'loose'];

export interface Point {
  id: string;
  /** session number it was written in */
  session: number;
  /** when it was written, epoch ms */
  at: number;
  kind: PointKind;
  /** the text, with people as `@{id}` and threads as `#{id}` */
  text: string;
  threads: string[];
  cast: string[];
  /** choices and loose ends: paid off or tied up */
  settled?: boolean;
}

export interface Thread {
  id: string;
  title: string;
  /** what is really going on; the DM's eyes only */
  truth: string;
  open: boolean;
  /** segments on the countdown clock; 0 means no clock */
  clock: number;
  filled: number;
  /** what happens when the clock fills */
  strikes: string;
  /** session it was opened in */
  since: number;
}

export type EntityKind = 'person' | 'faction' | 'place' | 'thing';

export const ENTITY_KINDS: { id: EntityKind; label: string; plural: string }[] = [
  { id: 'person', label: 'Person', plural: 'People' },
  { id: 'faction', label: 'Faction', plural: 'Factions' },
  { id: 'place', label: 'Place', plural: 'Places' },
  { id: 'thing', label: 'Thing', plural: 'Things' },
];

export type Stance = 'hostile' | 'wary' | 'neutral' | 'friendly' | 'ally';
export const STANCES: Stance[] = ['hostile', 'wary', 'neutral', 'friendly', 'ally'];

export interface Entity {
  id: string;
  name: string;
  kind: EntityKind;
  /** who or what, in a line */
  blurb: string;
  wants: string;
  /** what the party does not know */
  secret: string;
  /** how they stand toward the party; people and factions only */
  stance: Stance;
  /** dead, destroyed, or out of the story */
  gone: boolean;
  since: number;
}

export interface Session {
  n: number;
  started: number;
}

export interface Campaign {
  name: string;
  /** the session being played or prepared */
  session: number;
  sessions: Session[];
  /** oldest first */
  points: Point[];
  threads: Thread[];
  entities: Entity[];
}
