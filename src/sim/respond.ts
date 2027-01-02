/**
 * How the other side answers a shot nobody planned: who can get to it, where they meet it, and what
 * they do with it. Pure, and it always answers the same shot the same way.
 */
import { COURT, isIn } from './court';
import {
  type Choice,
  type Meet,
  type PlannedShot,
  type Situation,
  type Spot,
  type Take,
  endOf,
  playOut,
} from './situation';
import type { Vec3 } from './vec';

/** A ball met this high can be hit down: the net is about 0.9 m. */
export const ATTACK_Y = 1.05;
const REACH_Y = 2.45;
/** As near the net as a volley can be met without stepping into the kitchen, m. */
const CLOSEST = 1.75;
/** From deeper than this, a ball coming down is left to bounce. */
const DEEPEST_ATTACK = 4.6;
/** A ball met this close to the net can be dinked. */
const DINK_FROM = 3.4;
const AFTER_BOUNCE = 0.28;
/** An arm and a paddle, m: as far from their feet as anyone meets a ball. */
export const ARM = 0.95;

export interface Answered {
  take: Take;
  choice: Choice;
  /** They hit it down, from above the net. */
  attacked: boolean;
  /** Where it lands, or would have if they'd left it alone; null if it never got over. */
  lands: Vec3 | null;
}

interface Option {
  by: number;
  meet: Meet;
  at: Vec3;
  attack: boolean;
}

/** `choice` ends with the shot to answer. */
export function respond(start: Situation['start'], choice: Choice): Answered {
  const take = playOut(start, choice);
  const shot = choice.shots.length - 1;
  const flight = take.flights[shot]!;
  const { lands } = flight;
  if (flight.overNet === null || flight.overNet < 0)
    return { take, choice: { ...choice, ending: 'net' }, attacked: false, lands: null };
  // A ball that's going out is left alone.
  if (!lands || !isIn(lands.x, lands.z))
    return { take, choice: { ...choice, ending: 'out' }, attacked: false, lands };
  for (const option of optionsFor(take, shot, lands)) {
    const answered: Choice = {
      ...choice,
      ending: option.attack ? 'winner' : 'rally',
      shots: [...choice.shots, answerTo(option)],
      moves: [
        ...(choice.moves ?? []),
        { by: option.by, to: start[option.by]!, after: shot + 1, wait: 0.5 },
      ],
    };
    const played = playOut(start, answered);
    const hit = played.hits[shot + 1]!;
    const feet = played.feetAt(option.by, hit.t);
    if (Math.hypot(feet.x - hit.at.x, feet.z - hit.at.z) < ARM)
      return { take: played, choice: answered, attacked: option.attack, lands };
  }
  return { take, choice: { ...choice, ending: 'winner' }, attacked: false, lands };
}

/** Everything they might try, best first: hit it down, let it bounce, or block it out of the air. */
function optionsFor(take: Take, shot: number, lands: Vec3): Option[] {
  const { from, to } = take.flights[shot]!;
  const way = -endOf(take.hits[shot]!.by); // which end it's going to
  const bounced = take.events.find((e) => e.type === 'bounce' && e.t > from)!.t;
  const players = way > 0 ? [0, 1] : [2, 3];
  /** Whoever's nearer first, if they might get there. */
  const reachedBy = (at: Spot, t: number): number[] =>
    players
      .map((by) => {
        const feet = take.feetAt(by, from);
        return { by, far: Math.hypot(feet.x - at.x, feet.z - at.z) };
      })
      .filter(({ far }) => far < ARM + 4.5 * Math.max(0, t - from - 0.15))
      .sort((a, b) => a.far - b.far)
      .map(({ by }) => by);

  const attacks: Option[] = [];
  const blocks: Option[] = [];
  let next = CLOSEST;
  for (let t = from; t < bounced && next < Math.abs(lands.z); t += 1 / 120) {
    const at = take.ballAt(t);
    if (at.z * way < next) continue;
    const volley = next;
    next += 0.3;
    if (at.y > REACH_Y || at.y < 0.35) continue;
    const attack = at.y >= ATTACK_Y && volley <= DEEPEST_ATTACK;
    for (const by of reachedBy(at, t))
      (attack ? attacks : blocks).push({ by, meet: { volley }, at, attack });
  }
  const bounces: Option[] = [];
  const later = bounced + AFTER_BOUNCE;
  if (later < to - 0.02) {
    const at = take.ballAt(later);
    const attack = at.y >= ATTACK_Y && Math.abs(at.z) <= COURT.kitchenDepth + 1;
    // Not one that's spun back to the net, or is too far gone.
    if (at.z * way > 0.5 && at.z * way < 8.5)
      for (const by of reachedBy(at, later))
        bounces.push({ by, meet: { bounce: AFTER_BOUNCE }, at, attack });
  }
  // Each one is played out to check it, so not too many.
  return [...attacks.slice(0, 3), ...bounces, ...blocks.slice(0, 2)];
}

function answerTo({ by, meet, at, attack }: Option): PlannedShot {
  const s = -endOf(by);
  if (attack)
    return {
      by,
      type: 'smash',
      label: 'Their put-away',
      to: { x: 0, z: 4.7 * s },
      meet,
      profile: { kind: 'speed', speed: 18, topspin: 60 },
      note: 'They meet it above the net, and hit it down.',
    };
  if (Math.abs(at.z) <= DINK_FROM)
    return {
      by,
      type: 'dink',
      label: 'Their dink',
      to: { x: 1.3 * s, z: 1.4 * s },
      meet,
      note: 'They can’t hit it down, so it comes back soft.',
    };
  return {
    by,
    type: 'drive',
    label: 'Their drive',
    to: { x: 0.3 * s, z: 5.2 * s },
    meet,
    note: 'They hit it back from deep in the court.',
  };
}
