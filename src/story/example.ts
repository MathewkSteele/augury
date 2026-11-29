import { addPoint, startSession } from './campaign';
import type { Campaign, Entity, PointKind, Thread } from './types';

/**
 * A short made-up campaign, three sessions in, so the Story screen has something to show.
 * It is written to trip each "what next" rule at least once.
 */

const DAY = 86_400_000;

const person = (id: string, name: string, patch: Partial<Entity>): Entity => ({
  id,
  name,
  kind: 'person',
  blurb: '',
  wants: '',
  secret: '',
  stance: 'neutral',
  gone: false,
  since: 1,
  ...patch,
});

const thread = (id: string, title: string, patch: Partial<Thread>): Thread => ({
  id,
  title,
  truth: '',
  open: true,
  clock: 0,
  filled: 0,
  strikes: '',
  since: 1,
  ...patch,
});

const SESSIONS: [PointKind, string][][] = [
  [
    ['beat', 'The party reached @Hollowmere on the last ferry before the fog. @[Mirna Vale] took no fare.'],
    ['clue', '@[Old Sefa] says the lake had a bell tower once, before the water rose. #[The bell under the lake]'],
    ['beat', 'Caught smugglers unloading unmarked crates at the old pier. They scattered. #[Who pays the smugglers]'],
    ['loose', 'Promised @[Mirna Vale] to find out where her brother @[Tam Vale] is held. #[Tam\'s debt]'],
  ],
  [
    ['beat', 'Fishermen hauled up @[The Bell Clapper] in their nets. #[The bell under the lake]'],
    ['choice', 'Sold the place the clapper was found to @[The Lantern Guild]. #[The bell under the lake]'],
    ['reward', '200 gold from the Guild, and a letter of safe passage.'],
    ['meanwhile', 'The Guild sent divers down at night. Two came back. #[The bell under the lake]'],
  ],
  [
    ['beat', 'Broke into the Guild\'s debt house. @[Tam Vale] was gone; only his coat was left. #[Tam\'s debt]'],
    ['clue', 'The ledger shows Tam was moved to the bell tower dig. #[Tam\'s debt] #[The bell under the lake]'],
    ['choice', 'Let the debt house clerk go in exchange for the ledger.'],
    ['loose', 'Who warned the Guild that the party was coming?'],
  ],
];

export function exampleCampaign(now: number = Date.now()): Campaign {
  let n = 0;
  const ids = (): string => `ex${(n++).toString(36)}`;
  let c: Campaign = {
    name: 'The Drowned Bell',
    session: 1,
    sessions: [{ n: 1, started: now - 15 * DAY }],
    points: [],
    threads: [
      thread('ex-bell', 'The bell under the lake', {
        truth: 'The bell was sunk to keep something asleep. Each toll wakes it a little more.',
        clock: 6,
        filled: 5,
        strikes: 'The bell tolls on its own and the drowned walk ashore',
      }),
      thread('ex-smugglers', 'Who pays the smugglers', { truth: 'Captain Orsk does, with Guild money.' }),
      thread('ex-debt', "Tam's debt", { clock: 4, filled: 1, strikes: 'Tam is shipped south to the salt works' }),
    ],
    entities: [
      person('ex-mirna', 'Mirna Vale', {
        blurb: 'Ferrywoman on the Hollowmere crossing.',
        wants: 'Her brother Tam back from the Guild',
        secret: 'She rang the drowned bell once, as a child, and something answered.',
        stance: 'friendly',
      }),
      person('ex-orsk', 'Captain Orsk', {
        blurb: 'Commands the toll garrison at Saltgate.',
        wants: 'The smuggling quiet before the auditor arrives',
        secret: 'He takes a cut from the smugglers himself.',
        stance: 'wary',
      }),
      person('ex-sefa', 'Old Sefa', {
        blurb: 'Net-mender. Remembers the last time the bell rang.',
        wants: 'To be gone before it rings again',
      }),
      person('ex-tam', 'Tam Vale', {}),
      person('ex-guild', 'The Lantern Guild', {
        kind: 'faction',
        blurb: 'Moneylenders who own half the lakeshore.',
        wants: 'The deed to the old bell tower',
        stance: 'hostile',
      }),
      person('ex-hollowmere', 'Hollowmere', { kind: 'place', blurb: 'A fishing town on a lake nobody has found the bottom of.' }),
      person('ex-clapper', 'The Bell Clapper', { kind: 'thing', blurb: "Bronze, the length of a man's arm, and warm to the touch." }),
    ],
  };
  SESSIONS.forEach((points, i) => {
    const started = now - (15 - i * 7) * DAY;
    if (i > 0) c = startSession(c, started);
    points.forEach(([kind, raw], j) => {
      c = addPoint(c, raw, kind, started + j * 20 * 60_000, ids);
    });
  });
  // One idea, to show where ideas sit. It mentions Captain Orsk without counting as him appearing.
  c = addPoint(
    c,
    '@[Captain Orsk] offers to forget the debt house break-in if the party finds out who pays the smugglers. #[Who pays the smugglers]',
    'idea',
    now - DAY / 2,
    ids,
  );
  return c;
}
