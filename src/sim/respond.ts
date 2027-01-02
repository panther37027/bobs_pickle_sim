/**
 * How the other side answers a shot nobody planned: who can get to it, where they meet it, and what
 * they do with it. Pure, and it always answers the same shot the same way.
 */
import { COURT, HALF_LENGTH, callServe, courtHalfAt, courtHalfSign, isIn, sideOf } from './court';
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
/** A serve has to bounce, so they wait for it: the first of these that they can manage, seconds. */
const AFTER_SERVE = [0.28, 0.36, 0.45, 0.55, 0.7];
/** A ball met beyond here has them standing behind their baseline, m from the net. */
const PUSHED_BACK = HALF_LENGTH - 0.5;
/** A ball coming faster than this is only blocked: there's no time to swing at it, m/s. */
const TOO_FAST = 12;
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
  /** Hit down, blocked because it's too fast for that, or just sent back. */
  how: 'attack' | 'block' | 'return';
}

/** `choice` ends with the shot to answer. */
export function respond(start: Situation['start'], choice: Choice): Answered {
  const take = playOut(start, choice);
  const shot = choice.shots.length - 1;
  const flight = take.flights[shot]!;
  const { lands } = flight;
  if (flight.overNet === null || flight.overNet < 0)
    return { take, choice: { ...choice, ending: 'net' }, attacked: false, lands: null };
  const serving = choice.shots[shot]!.type.startsWith('serve');
  const { at } = take.hits[shot]!;
  const box = courtHalfAt(sideOf(at.z), at.x);
  const good =
    lands &&
    (serving ? callServe(sideOf(at.z), box, lands.x, lands.z) === 'in' : isIn(lands.x, lands.z));
  // A ball that's going out is left alone.
  if (!good) return { take, choice: { ...choice, ending: 'out' }, attacked: false, lands };
  // A serve has to bounce before it's hit, and so does its return.
  const returning = choice.shots[shot - 1]?.type.startsWith('serve') ?? false;
  const early = serving || returning;
  const options = serving
    ? returnsOf(start, take, shot)
    : returning
      ? thirdsOf(take, shot, lands)
      : optionsFor(take, shot, lands);
  for (const option of options) {
    const attack = option.how === 'attack';
    // From the back, they come in behind it. Otherwise it's back to where they'd got to, which isn't
    // always where they began.
    const home = early
      ? { x: start[option.by]!.x, z: -endOf(choice.shots[shot]!.by) * 3.4 }
      : (choice.moves?.filter((m) => m.by === option.by).at(-1)?.to ?? start[option.by]!);
    const answered: Choice = {
      ...choice,
      ending: attack ? 'winner' : 'rally',
      shots: [...choice.shots, early ? fromTheBack(option, serving) : answerTo(option)],
      moves: [...(choice.moves ?? []), { by: option.by, to: home, after: shot + 1, wait: 0.5 }],
    };
    const played = playOut(start, answered);
    const hit = played.hits[shot + 1]!;
    const feet = played.feetAt(option.by, hit.t);
    if (Math.hypot(feet.x - hit.at.x, feet.z - hit.at.z) < ARM)
      return { take: played, choice: answered, attacked: attack, lands };
  }
  return { take, choice: { ...choice, ending: 'winner' }, attacked: false, lands };
}

/** Returning a serve: only the player it's served to, and only once it has bounced. */
function returnsOf(start: Situation['start'], take: Take, shot: number): Option[] {
  const { by: server, at: from } = take.hits[shot]!;
  const way = -endOf(server);
  const side = sideOf(way);
  const box = courtHalfSign(side, courtHalfAt(sideOf(from.z), from.x));
  const by = (way > 0 ? [0, 1] : [2, 3]).find((p) => Math.sign(start[p]!.x) === box)!;
  return bouncesOf(take, shot, [by]);
}
/** The third shot: either of them can take it, whoever's nearer first. */
function thirdsOf(take: Take, shot: number, lands: Vec3): Option[] {
  const { by: hitter, t } = take.hits[shot]!;
  const far = (p: number) => {
    const feet = take.feetAt(p, t);
    return Math.hypot(feet.x - lands.x, feet.z - lands.z);
  };
  const players = endOf(hitter) > 0 ? [2, 3] : [0, 1];
  return bouncesOf(
    take,
    shot,
    players.sort((a, b) => far(a) - far(b)),
  );
}
function bouncesOf(take: Take, shot: number, players: readonly number[]): Option[] {
  const { from, to } = take.flights[shot]!;
  const bounced = take.events.find((e) => e.type === 'bounce' && e.t > from)!.t;
  return (
    AFTER_SERVE.filter((wait) => bounced + wait < to - 0.02)
      .map((wait) => ({ meet: { bounce: wait }, at: take.ballAt(bounced + wait) }))
      // Not one that's come back off the net.
      .filter(({ at }) => at.y > 0.3 && at.y < 1.6 && at.z * endOf(players[0]!) > 0.5)
      .flatMap((way) => players.map((by): Option => ({ ...way, by, how: 'return' })))
  );
}
/** A return of serve, or the third shot. */
function fromTheBack({ by, meet, at }: Option, isReturn: boolean): PlannedShot {
  const s = -endOf(by);
  const back = Math.abs(at.z) > PUSHED_BACK;
  // By the third shot you're at the net, or on your way.
  if (!isReturn && back)
    return {
      by,
      type: 'drop',
      label: 'Their third shot',
      to: { x: 0.9 * s, z: 1.25 * s },
      meet,
      note: 'They have to hit it from the back of the court.',
    };
  return {
    by,
    type: back ? 'drop' : 'drive',
    label: isReturn ? 'Their return' : 'Their third shot',
    to: back ? { x: 0.9 * s, z: 4.9 * s } : { x: 1.2 * s, z: 6 * s },
    meet,
    profile: back
      ? { kind: 'clearance', clearance: 0.9, topspin: 0 }
      : { kind: 'speed', speed: 15, topspin: 60 },
    note: back
      ? 'They have to hit it from the back of the court.'
      : 'They hit it from inside the court, hard and deep.',
  };
}

/** Everything they might try, best first: hit it down, block a fast one, let it bounce, or take it low. */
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
  const low: Option[] = [];
  let next = CLOSEST;
  for (let t = from; t < bounced && next < Math.abs(lands.z); t += 1 / 120) {
    const at = take.ballAt(t);
    if (at.z * way < next) continue;
    const volley = next;
    next += 0.3;
    if (at.y > REACH_Y || at.y < 0.35) continue;
    const before = take.ballAt(t - 1 / 120);
    const speed = Math.hypot(at.x - before.x, at.y - before.y, at.z - before.z) * 120;
    const high = at.y >= ATTACK_Y && volley <= DEEPEST_ATTACK;
    for (const by of reachedBy(at, t)) {
      const option = { by, meet: { volley }, at };
      if (speed > TOO_FAST) blocks.push({ ...option, how: 'block' });
      else if (high) attacks.push({ ...option, how: 'attack' });
      else low.push({ ...option, how: 'return' });
    }
  }
  const bounces: Option[] = [];
  const later = bounced + AFTER_BOUNCE;
  if (later < to - 0.02) {
    const at = take.ballAt(later);
    const how = at.y >= ATTACK_Y && Math.abs(at.z) <= COURT.kitchenDepth + 1 ? 'attack' : 'return';
    // Not one that's spun back to the net, or is too far gone.
    if (at.z * way > 0.5 && at.z * way < 8.5)
      for (const by of reachedBy(at, later))
        bounces.push({ by, meet: { bounce: AFTER_BOUNCE }, at, how });
  }
  // Each one is played out to check it, so not too many.
  return [...attacks.slice(0, 3), ...blocks.slice(0, 3), ...bounces, ...low.slice(0, 2)];
}

function answerTo({ by, meet, at, how }: Option): PlannedShot {
  const s = -endOf(by);
  if (how === 'attack')
    return {
      by,
      type: 'smash',
      label: 'Their put-away',
      to: { x: 0, z: 4.7 * s },
      meet,
      profile: { kind: 'speed', speed: 18, topspin: 60 },
      note: 'They meet it above the net, and hit it down.',
    };
  if (how === 'block')
    return {
      by,
      type: 'drop',
      label: 'Their block',
      to: { x: 0.7 * s, z: 4.9 * s },
      meet,
      profile: { kind: 'clearance', clearance: 0.5, topspin: 0 },
      note: 'They only have to hold the paddle still, and it comes back.',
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
