/**
 * Teaching situations, worked out ahead of time: a list of planned shots and moves becomes a
 * `Take`, in which the ball's whole path and everyone's steps are known from start to finish. That's
 * what lets it be paused, slowed and run backwards. The ball flies by the same physics as the game.
 *
 * Players: 0 and 1 are the near team (z > 0), 2 and 3 the far one.
 */
import { COURT, netHeightAt } from './court';
import { clamp } from './num';
import { DEFAULT_PHYSICS, SIM_DT, makeBall, stepBall } from './physics';
import { createRng } from './rng';
import {
  SHOT_PROFILES,
  type ShotProfile,
  type ShotType,
  type TimingGrade,
  applyShotError,
  solveShot,
} from './shots';
import { type Vec3, vec } from './vec';

export interface Spot {
  x: number;
  z: number;
}
export type SwingSide = 'forehand' | 'backhand' | 'overhead' | 'serve';

/** How the hitter meets the ball coming to them. */
export type Meet =
  /** Out of the air, as it gets this far from the net (m). */
  | { volley: number }
  /** After one bounce, this many seconds later. */
  | { bounce: number };

export interface PlannedShot {
  by: number;
  type: ShotType;
  /** The name to show for it. */
  label: string;
  /** Where it's meant to land. */
  to: Spot;
  /** Left out for the first shot, which is hit from the hand. */
  meet?: Meet;
  side?: Exclude<SwingSide, 'serve'>;
  /** How it flies, if not as this type usually does. */
  profile?: ShotProfile;
  /** A mishit: this fast (m/s) and at this angle (degrees up) toward `to`, wherever that ends. */
  launch?: { speed: number; angle: number };
  /** Hit by a student: how well they timed it, and the luck of it, which a seed settles. */
  timed?: { grade: TimingGrade; seed: number };
  /** What Bob says from here on. */
  note: string;
}

export interface PlannedMove {
  by: number;
  to: Spot;
  /** Which shot sets them off (its number in the list), and how long after it, seconds. */
  after: number;
  wait?: number;
  /** Top speed, m/s. */
  speed?: number;
}

/** How a choice should be thought of. */
export type Verdict = 'best' | 'sometimes' | 'avoid';
/** How the ball's story ends: still being rallied, past everyone, in the net, or out. */
export type Ending = 'rally' | 'winner' | 'net' | 'out';

export interface Choice {
  id: string;
  name: string;
  verdict: Verdict;
  /** What to take away from it, said at the end. */
  lesson: string;
  /** Which shot this choice is about: the others set it up, or answer it. */
  key: number;
  shots: readonly PlannedShot[];
  moves?: readonly PlannedMove[];
  ending: Ending;
}

export interface Situation {
  id: string;
  title: string;
  question: string;
  /** The player being taught. */
  focus: number;
  start: readonly [Spot, Spot, Spot, Spot];
  choices: readonly Choice[];
}

export interface Hit {
  /** Its number in the list of shots. */
  shot: number;
  t: number;
  by: number;
  at: Vec3;
  side: SwingSide;
  type: ShotType;
  /** Ball speed off the paddle, m/s. */
  speed: number;
}

/** One shot's flight, from this paddle to the next, or to the end. */
export interface Flight {
  shot: number;
  from: number;
  to: number;
  /** The gap between the bottom of the ball and the net (m); below 0 it was hit into it. Null if it never got there. */
  overNet: number | null;
  /** The ball's highest point, m. */
  top: number;
  /** Where it first touched the ground. */
  lands: Vec3 | null;
}

export type TakeEvent =
  { t: number; type: 'hit'; hit: Hit } | { t: number; type: 'bounce' | 'net'; at: Vec3 };

export interface Take {
  /** Seconds from start to finish. */
  length: number;
  hits: readonly Hit[];
  flights: readonly Flight[];
  /** In order. */
  events: readonly TakeEvent[];
  /** When the first hitter lets go of the ball. */
  dropped: number;
  ballAt(t: number): Vec3;
  feetAt(player: number, t: number): Vec3;
}

/** Everyone stands ready this long before the ball is dropped for the first shot, seconds. */
const SETTLE = 1;
/** Where the ball is held for that shot, from the hitter's feet, and where it's met (as a serve). */
export const HOLD = { right: 0.2, up: 1.08, forward: 0.4, contact: 0.75 } as const;
/** How long the last ball is followed after its first bounce, seconds. */
const AFTER = 1.3;
/** A ball met above this is hit overhead, m. */
const OVERHEAD_Y = 1.68;
/** How far from their feet someone likes to meet the ball: to the side, and in front, m. */
const COMFORT: Record<SwingSide, readonly [right: number, forward: number]> = {
  forehand: [0.5, 0.45],
  backhand: [-0.35, 0.48],
  overhead: [0.22, 0.28],
  serve: [HOLD.right, HOLD.forward],
};
/** Feet stay this far behind the kitchen line for a volley: a foot is longer than its middle. */
const KITCHEN_FOOT = 0.2;
const TOP_SPEED = 4.5;
const ACCEL = 14;
const REACTION = 0.12;

/** +1 for the near team, -1 for the far one. */
export const endOf = (player: number): 1 | -1 => (player < 2 ? 1 : -1);

/** Somewhere to be, by when. */
interface Goal {
  from: number;
  by: number | null;
  to: Spot;
  speed: number;
}

export function playOut(start: Situation['start'], choice: Choice): Take {
  const dt = SIM_DT;
  const ball: Vec3[] = [];
  const hits: Hit[] = [];
  const flights: Flight[] = [];
  const events: TakeEvent[] = [];
  const goals: Goal[][] = start.map(() => []);
  /** Where each of them was last asked to be. */
  const last = start.map((s) => ({ ...s }));

  // The first shot: the ball is held out, dropped, and struck.
  const first = choice.shots[0]!;
  const e0 = endOf(first.by);
  const s0 = start[first.by]!;
  const hand = vec(s0.x + HOLD.right * e0, HOLD.up, s0.z - HOLD.forward * e0);
  const fall = Math.sqrt((2 * (HOLD.up - HOLD.contact)) / DEFAULT_PHYSICS.gravity);
  const strike = Math.round((SETTLE + fall) / dt);
  for (let i = 0; i < strike; i++) {
    const down = Math.max(0, i * dt - (strike * dt - fall));
    ball.push({ ...hand, y: hand.y - (DEFAULT_PHYSICS.gravity * down * down) / 2 });
  }

  let at: Vec3 = { ...hand, y: HOLD.contact };
  choice.shots.forEach((shot, n) => {
    const t0 = ball.length * dt;
    const end = endOf(shot.by);
    let side: SwingSide = 'serve';
    if (n > 0) {
      const right = (at.x - last[shot.by]!.x) * end;
      side = shot.side ?? (at.y > OVERHEAD_Y ? 'overhead' : right >= 0 ? 'forehand' : 'backhand');
      const [across, ahead] = COMFORT[side];
      let z = Math.abs(at.z) + ahead;
      if (shot.meet && 'volley' in shot.meet) z = Math.max(z, COURT.kitchenDepth + KITCHEN_FOOT);
      const to = { x: at.x - across * end, z: Math.max(z, 0.5) * end };
      goals[shot.by]!.push({
        from: hits[n - 1]!.t + REACTION,
        by: t0 - 0.1,
        to,
        speed: TOP_SPEED,
      });
      last[shot.by] = to;
    }
    const { v, w } = launched(at, shot);
    const hit: Hit = {
      shot: n,
      t: t0,
      by: shot.by,
      at: { ...at },
      side,
      type: shot.type,
      speed: Math.hypot(v.x, v.y, v.z),
    };
    hits.push(hit);
    events.push({ t: t0, type: 'hit', hit });
    for (const m of choice.moves ?? []) {
      if (m.after !== n) continue;
      goals[m.by]!.push({ from: t0 + (m.wait ?? 0.3), by: null, to: m.to, speed: m.speed ?? 3.2 });
      last[m.by] = m.to;
    }

    // Fly, until the next player meets it or it's done.
    const meet = choice.shots[n + 1]?.meet;
    const flight: Flight = { shot: n, from: t0, to: t0, overNet: null, top: at.y, lands: null };
    let b = makeBall(at, v, w);
    let bounces = 0;
    let stopAt = Infinity;
    let bounced = Infinity;
    for (let i = 0; i < 8 / dt; i++) {
      ball.push({ ...b.p });
      const t = ball.length * dt;
      const res = stepBall(b, dt, DEFAULT_PHYSICS, t - dt);
      const next = res.ball;
      if (flight.overNet === null && Math.sign(b.p.z) !== Math.sign(next.p.z)) {
        const f = b.p.z / (b.p.z - next.p.z);
        const x = b.p.x + (next.p.x - b.p.x) * f;
        const y = b.p.y + (next.p.y - b.p.y) * f;
        flight.overNet = y - DEFAULT_PHYSICS.ballRadius - netHeightAt(x);
      }
      for (const e of res.events) {
        events.push({ t: e.t, type: e.type === 'bounce' ? 'bounce' : 'net', at: e.at });
        if (e.type === 'net')
          flight.overNet = e.at.y - DEFAULT_PHYSICS.ballRadius - netHeightAt(e.at.x);
        if (e.type !== 'bounce') continue;
        bounces++;
        if (bounces === 1) bounced = e.t;
        flight.lands ??= e.at;
        if (!meet && bounces === 1) stopAt = e.t + AFTER;
      }
      b = next;
      if (bounces === 0) flight.top = Math.max(flight.top, b.p.y);
      const met =
        meet &&
        ('volley' in meet
          ? bounces === 0 &&
            b.p.z * endOf(choice.shots[n + 1]!.by) > 0 &&
            Math.abs(b.p.z) >= meet.volley
          : t >= bounced + meet.bounce);
      if (met || bounces >= 2 || t >= stopAt) break;
    }
    flight.to = ball.length * dt;
    flights.push(flight);
    at = b.p;
  });
  if (flights.length) ball.push({ ...at });

  const length = (ball.length - 1) * dt;
  const feet = start.map((s, p) => walk(s, goals[p]!, ball.length, dt));
  events.sort((a, b) => a.t - b.t);
  const between = (path: readonly Vec3[], t: number): Vec3 => {
    const f = clamp(t / dt, 0, path.length - 1);
    const i = Math.min(Math.floor(f), path.length - 2);
    const [a, b] = [path[i]!, path[i + 1]!];
    const k = f - i;
    return vec(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
  };
  return {
    length,
    hits,
    flights,
    events,
    dropped: strike * dt - fall,
    ballAt: (t) => between(ball, t),
    feetAt: (p, t) => between(feet[p]!, t),
  };
}

function launched(from: Vec3, shot: PlannedShot): { v: Vec3; w: Vec3 } {
  if (!shot.launch) {
    const profile = shot.profile ?? SHOT_PROFILES[shot.type];
    const { v, w } = solveShot(from, vec(shot.to.x, 0, shot.to.z), profile);
    if (!shot.timed) return { v, w };
    const { grade, seed } = shot.timed;
    return { v: applyShotError(from, v, { grade }, createRng(seed)), w };
  }
  const [dx, dz] = [shot.to.x - from.x, shot.to.z - from.z];
  const far = Math.hypot(dx, dz);
  const a = (shot.launch.angle * Math.PI) / 180;
  const flat = (Math.cos(a) * shot.launch.speed) / far;
  return { v: vec(dx * flat, Math.sin(a) * shot.launch.speed, dz * flat), w: vec() };
}

/** Steps toward one goal after another, speeding up and slowing down as a person does. */
function walk(from: Spot, goals: readonly Goal[], steps: number, dt: number): Vec3[] {
  const path: Vec3[] = [];
  let { x, z } = from;
  let [vx, vz] = [0, 0];
  for (let i = 0; i < steps; i++) {
    path.push(vec(x, 0, z));
    const t = i * dt;
    // The newest one that has begun.
    const goal = goals.reduce<Goal | null>((g, n) => (n.from <= t ? n : g), null);
    const [dx, dz] = goal ? [goal.to.x - x, goal.to.z - z] : [0, 0];
    const far = Math.hypot(dx, dz);
    let fast = 0;
    if (goal && far > 1e-4) {
      fast = Math.min(goal.speed, Math.sqrt(2 * ACCEL * 0.6 * far), far / dt);
      // No need to rush: get there in good time.
      if (goal.by !== null && goal.by > t) fast = Math.min(fast, (1.6 * far) / (goal.by - t) + 0.4);
    }
    const [wx, wz] = far > 1e-4 ? [(dx / far) * fast, (dz / far) * fast] : [0, 0];
    const change = Math.hypot(wx - vx, wz - vz);
    const k = change > ACCEL * dt ? (ACCEL * dt) / change : 1;
    vx += (wx - vx) * k;
    vz += (wz - vz) * k;
    x += vx * dt;
    z += vz * dt;
  }
  return path;
}
