/**
 * A take on film: everyone's whole performance worked out once, from start to finish, and kept as
 * the joint positions the graphics card needs. Showing any moment is then just a matter of looking
 * it up, so slow motion, stepping and running backwards are all exact.
 */
import type { Skeleton, SkinnedMesh } from 'three';
import type { ModelCharacter } from '../render/modelCharacter';
import { STROKE_SIZE } from '../render/strokePlan';
import { FIRST_TAU, LAST_TAU, type Stroke } from '../render/strokes';
import { clamp } from '../sim/num';
import { HOLD, type Take, endOf } from '../sim/situation';
import { type Vec3, vec } from '../sim/vec';
import type { Freeze } from './lesson';
import { FILM_RATE as RATE } from './timeline';

/** The cast gets this long to settle into place before the film starts, seconds. */
const LEAD_IN = 0.8;
/** The furthest a body turns from the net to watch the ball, radians: less when about to hit. */
const WATCH = 0.6;
const WATCH_HITTING = 0.2;
/** Someone begins to shape up for a shot this long before it. */
const SHAPE_UP = 0.9;

const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/**
 * What this player's swing looks like at `t`; null to stand ready. In a lesson, the swing in question
 * and the ones after it wait for the freeze, or someone getting ready would give the answer away.
 */
export function strokeAt(
  take: Take,
  player: number,
  t: number,
  freeze: Freeze | null = null,
): Stroke | null {
  const hit = take.hits.find(
    (h) =>
      h.by === player &&
      t >
        Math.max(
          h.t - SHAPE_UP,
          h.side === 'serve' ? take.dropped : 0,
          freeze && h.shot >= freeze.shot ? freeze.t + 1e-6 : 0,
        ) &&
      t < h.t + LAST_TAU,
  );
  if (!hit) return null;
  const [back, follow, lift] = STROKE_SIZE[hit.side === 'serve' ? 'serveSoft' : hit.type];
  return {
    id: hit.shot + 1,
    kind: hit.side,
    tau: Math.max(FIRST_TAU, t - hit.t),
    back,
    follow,
    lift,
    at: hit.at,
  };
}

/** The players (by number), then anyone watching, each at a fixed spot. */
export interface Cast {
  players: readonly ModelCharacter[];
  watching: readonly { figure: ModelCharacter; spot: Vec3 }[];
  /** Everyone together: see Squad. */
  mesh: SkinnedMesh;
}

export class Film {
  private readonly pictures: Float32Array[] = [];
  private readonly yaw: number[];
  /** The next picture to take: before 0, everyone's still settling. */
  private next = -Math.round(LEAD_IN * RATE);

  /**
   * `live` films each moment only as it's first shown, for a take whose end isn't known yet: see
   * `retake`. The cast can't be in another film until it's finished with.
   */
  constructor(
    private take: Take,
    private readonly cast: Cast,
    private freeze: Freeze | null = null,
    live = false,
  ) {
    // Or the same take would look different each time, and a lesson would jump when it's answered.
    for (const c of [...cast.players, ...cast.watching.map((w) => w.figure)]) c.rewind();
    this.yaw = cast.players.map((_, p) => (endOf(p) > 0 ? 0 : Math.PI));
    this.filmTo(live ? 1 : this.last);
  }

  /** The take has turned out differently from here on. What's been filmed is kept. */
  retake(take: Take, freeze: Freeze): void {
    this.take = take;
    this.freeze = freeze;
  }

  private get last(): number {
    return Math.ceil(this.take.length * RATE);
  }

  private filmTo(last: number): void {
    const { take, cast, freeze, yaw } = this;
    const { skeleton } = cast.mesh;
    const work = Object.getPrototypeOf(skeleton).update as Skeleton['update'];
    const size = skeleton.bones.length * 16;
    const dt = 1 / RATE;
    for (; this.next <= last; this.next++) {
      const t = this.next * dt;
      const ball = take.ballAt(t);
      cast.players.forEach((c, p) => {
        const feet = take.feetAt(p, t);
        const stroke = strokeAt(take, p, t, freeze);
        // Facing the net, and turned some of the way to the ball.
        const net = endOf(p) > 0 ? 0 : Math.PI;
        const most = stroke ? WATCH_HITTING : WATCH;
        const want =
          net + clamp(wrap(Math.atan2(feet.x - ball.x, feet.z - ball.z) - net), -most, most);
        yaw[p] = yaw[p]! + wrap(want - yaw[p]!) * (1 - Math.exp(-dt * 11));
        const first = take.hits[0]!;
        const e = endOf(p);
        c.setServe(
          first.by === p && t < first.t
            ? {
                hold: vec(feet.x + HOLD.right * e, HOLD.up, feet.z - HOLD.forward * e),
                dropped: t > take.dropped ? t - take.dropped : null,
              }
            : null,
        );
        c.setStroke(stroke);
        c.update(feet, vec(feet.x - Math.sin(yaw[p]!), 0, feet.z - Math.cos(yaw[p]!)), t);
        c.root.updateMatrixWorld(true);
      });
      for (const { figure, spot } of cast.watching) {
        figure.update(spot, ball, t);
        figure.root.updateMatrixWorld(true);
      }
      if (this.next < 0) continue;
      work.call(skeleton);
      this.pictures.push(skeleton.boneMatrices!.slice(0, size));
    }
  }

  /** Put everyone as they are at `t`. */
  show(t: number, mesh: SkinnedMesh): void {
    const { skeleton } = mesh;
    this.filmTo(Math.min(Math.floor(t * RATE) + 1, this.last));
    const f = clamp(t * RATE, 0, this.pictures.length - 1);
    const i = Math.min(Math.floor(f), this.pictures.length - 2);
    const [a, b] = [this.pictures[i]!, this.pictures[i + 1]!];
    const k = f - i;
    const out = skeleton.boneMatrices!;
    for (let j = 0; j < a.length; j++) out[j] = a[j]! + (b[j]! - a[j]!) * k;
    if (skeleton.boneTexture) skeleton.boneTexture.needsUpdate = true;
  }
}
