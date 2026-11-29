import { addPoint } from '../story/campaign';
import type { Campaign, Entity, SceneKind, Thread } from '../story/types';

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

const SCENES: { text: string; kind: SceneKind; readAloud?: string; fight?: boolean }[] = [
  {
    text: 'Scene 1, the ferry: something bumps the hull in the fog, and one low note sounds from under the water. @[Mirna Vale] takes no fare. #[The bell under the lake]',
    kind: 'explore',
    readAloud:
      'It’s the last ferry of the day, and the fog’s come down so thick you can’t see the shore you left. The ferrywoman poles in silence. Then something bumps the hull from underneath, slow and heavy, and from a long way down comes a single low note, like a bell.',
  },
  { text: 'Scene 2, the net sheds: @[Old Sefa] tells of the bell tower, and of strangers at @[The old pier] after dark. #[The bell under the lake]', kind: 'talk' },
  {
    text: 'Scene 3, the pier: three smugglers unloading diving gear from crates stamped with a lantern. Fight, sneak or talk. #[Who pays the smugglers]',
    kind: 'fight',
    fight: true,
  },
  { text: "Scene 4, the ask: @[Mirna Vale] asks the party to find her brother @[Tam Vale], held by @[The Lantern Guild]. #[Tam's debt]", kind: 'choice' },
  {
    text: 'Scene 5, the toll: a full toll rolls up from under the lake and every dog in @[Hollowmere] howls. End the session here. #[The bell under the lake]',
    kind: 'explore',
    readAloud:
      'Before anyone can say anything else, it comes again. A full toll this time, rolling up from under the black water, and every dog in Hollowmere starts howling.',
  },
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
    c = addPoint(c, scene.text, 'idea', now + i, ids);
    const point = c.points[c.points.length - 1];
    point.plan = { session: 1, kind: scene.kind, readAloud: scene.readAloud ?? '' };
    if (scene.fight) point.plan.fight = { level: STARTER_FIGHT.level, groups: STARTER_FIGHT.groups.map((g) => ({ ...g })) };
  });
  // The adventure is a plan of one session, so the Story screen can show the pitch and a new plan
  // knows to pick up where it leaves off.
  c.plan = {
    title: 'Last Ferry to Hollowmere',
    pitch:
      'You’ve all taken the last ferry across the lake to Hollowmere, a fishing town where the fog comes in most evenings. Nobody’s quite sure why you came, but you’re about to find a reason to stay.',
    overview:
      'A bell was sunk in the lake long ago to keep something asleep. The Lantern Guild has worked out it’s down there and worth a fortune, and is bringing in diving gear at night. Mirna Vale’s brother Tam owes the Guild money and they’re holding him. Captain Orsk is paid to look away. If nobody stops the Guild, they raise the bell, it rings, and the drowned walk ashore.',
    tone: 'Spooky mystery',
    startLevel: 1,
    endLevel: 1,
    acts: [],
    sessions: [{ n: 1, act: 1, title: 'Last Ferry to Hollowmere', summary: 'The party arrives, finds the smugglers, and hears the bell.', level: 1 }],
    made: now,
  };
  return c;
}
