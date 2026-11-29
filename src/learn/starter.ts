import { addPoint } from '../story/campaign';
import type { Campaign, Entity, Thread } from '../story/types';

/**
 * "Last Ferry to Hollowmere": a first adventure for a first-time DM, prepared the way the
 * course teaches. It is session one of the story the example campaign shows three sessions
 * later. The scenes are ideas, so the DM presses "It happened" on each as it is played.
 */

/** The one fight in it, checked in the simulator: Easy for four level 1 characters. */
export const STARTER_FIGHT = { level: 1, groups: [{ monsterId: 'bandit', count: 3 }] };

const someone = (id: string, name: string, patch: Partial<Entity>): Entity => ({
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

const SCENES = [
  'Scene 1, the ferry: something bumps the hull in the fog, and one low note sounds from under the water. @[Mirna Vale] takes no fare. #[The bell under the lake]',
  'Scene 2, the net sheds: @[Old Sefa] tells of the bell tower, and of strangers at @[The old pier] after dark. #[The bell under the lake]',
  'Scene 3, the pier: three smugglers unloading diving gear from crates stamped with a lantern. Fight, sneak or talk. #[Who pays the smugglers]',
  "Scene 4, the ask: @[Mirna Vale] asks the party to find her brother @[Tam Vale], held by @[The Lantern Guild]. #[Tam's debt]",
  'Scene 5, the toll: a full toll rolls up from under the lake and every dog in @[Hollowmere] howls. End the session here. #[The bell under the lake]',
];

export function starterCampaign(now: number = Date.now()): Campaign {
  let n = 0;
  const ids = (): string => `st${(n++).toString(36)}`;
  let c: Campaign = {
    name: 'Last Ferry to Hollowmere',
    session: 1,
    sessions: [{ n: 1, started: now }],
    points: [],
    threads: [
      thread('st-bell', 'The bell under the lake', {
        truth: 'A bell was sunk in the lake long ago to keep something asleep. Each toll wakes it a little more.',
        clock: 6,
        strikes: 'The bell tolls on its own and the drowned walk ashore',
      }),
      thread('st-smugglers', 'Who pays the smugglers', { truth: 'The Lantern Guild pays them, and Captain Orsk is paid to look away.' }),
      thread('st-debt', "Tam's debt", {
        truth: 'The Guild is holding Tam Vale and making him work off what he owes at the old bell tower.',
        clock: 4,
        strikes: 'Tam is shipped south to the salt works',
      }),
    ],
    entities: [
      someone('st-mirna', 'Mirna Vale', {
        blurb: 'Ferrywoman on the Hollowmere crossing. Says little, and means it.',
        wants: 'Her brother Tam back from the Guild',
        secret: 'She rang the drowned bell once, as a child, and something answered.',
        stance: 'friendly',
      }),
      someone('st-sefa', 'Old Sefa', {
        blurb: 'Net-mender. Remembers the stories about the bell. Talks to her nets.',
        wants: 'Company, a hot drink, and never to hear that bell again',
      }),
      someone('st-tam', 'Tam Vale', {
        blurb: 'Mirna’s younger brother. Borrowed from the Guild and could not pay.',
        wants: 'To get home',
      }),
      someone('st-orsk', 'Captain Orsk', {
        blurb: 'Commands the toll garrison. Speaks slowly and never looks at you.',
        wants: 'The smuggling kept quiet until the auditor has been and gone',
        secret: 'The Guild pays him to look away.',
        stance: 'wary',
      }),
      someone('st-guild', 'The Lantern Guild', {
        kind: 'faction',
        blurb: 'The town’s moneylenders. Their mark is a lantern.',
        wants: 'To raise the bell and sell it',
        secret: 'They have no idea what the bell is for.',
        stance: 'wary',
      }),
      someone('st-hollowmere', 'Hollowmere', { kind: 'place', blurb: 'A fishing town on a lake nobody has found the bottom of. Fog most evenings.' }),
      someone('st-pier', 'The old pier', { kind: 'place', blurb: 'Rotten boards and a locked boathouse. Used only after dark.' }),
    ],
  };
  SCENES.forEach((scene, i) => {
    c = addPoint(c, scene, 'idea', now + i, ids);
  });
  return c;
}
