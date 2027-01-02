/**
 * The ball's paths, drawn in the air: each shot as far as the ball has got, and the rest of it
 * faintly; where it bounced; and, to compare, the same shot as the other choices would play it.
 */
import * as THREE from 'three';
import type { Choice, Flight, Take, Verdict } from '../sim/situation';
import type { Vec3 } from '../sim/vec';

/** The shot a choice is about is in its verdict's colour; the rest are white. */
export const VERDICT_COLORS: Readonly<Record<Verdict, number>> = {
  best: 0x4be37a,
  sometimes: 0xffc83d,
  avoid: 0xff5a4d,
};
const PLAIN = 0xf2f6ff;
const SIDES = 6;
const RADIUS = 0.022;
/** Points along a path, a second of flight. */
const DENSITY = 50;

/** A thin tube through these points. Corners (a bounce) stay sharp. */
function tube(points: readonly Vec3[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const index: number[] = [];
  const along = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(points.length - 1, i + 1)]!;
    along.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
    side.set(-along.z, 0, along.x);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    up.crossVectors(side, along);
    for (let k = 0; k < SIDES; k++) {
      const [c, s] = [Math.cos((k / SIDES) * 2 * Math.PI), Math.sin((k / SIDES) * 2 * Math.PI)];
      pos.push(
        p.x + RADIUS * (c * side.x + s * up.x),
        p.y + RADIUS * (c * side.y + s * up.y),
        p.z + RADIUS * (c * side.z + s * up.z),
      );
      if (i === points.length - 1) continue;
      const [j, n] = [i * SIDES + k, i * SIDES + ((k + 1) % SIDES)];
      index.push(j, n, j + SIDES, n, n + SIDES, j + SIDES);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}

const pathOf = (take: Take, f: Flight, until = f.to): Vec3[] => {
  const n = Math.max(2, Math.ceil((until - f.from) * DENSITY));
  return Array.from({ length: n + 1 }, (_, i) => take.ballAt(f.from + ((until - f.from) * i) / n));
};

const line = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

/** A choice to compare with, in its verdict's colour unless it has one of its own. */
interface Other {
  choice: Choice;
  take: Take;
  color?: number;
}

export class PathView {
  readonly root = new THREE.Group();
  private flights: { flight: Flight; bright: THREE.Mesh; faint: THREE.Mesh; steps: number }[] = [];
  private marks: { t: number; mesh: THREE.Mesh }[] = [];
  private others = new THREE.Group();

  /** Draw this choice, and the others it might be compared with. */
  set(choice: Choice, take: Take, others: readonly Other[]): void {
    this.clear();
    for (const flight of take.flights) {
      const color = flight.shot === choice.key ? VERDICT_COLORS[choice.verdict] : PLAIN;
      const points = pathOf(take, flight);
      const g = tube(points);
      const bright = new THREE.Mesh(g, line(color, 1));
      const faint = new THREE.Mesh(g, line(color, 0.22));
      this.flights.push({ flight, bright, faint, steps: points.length - 1 });
      this.root.add(bright, faint);
    }
    for (const e of take.events) {
      if (e.type !== 'bounce') continue;
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.09, 0.14, 28).rotateX(-Math.PI / 2),
        line(PLAIN, 0.9),
      );
      mesh.position.set(e.at.x, 0.012, e.at.z);
      this.marks.push({ t: e.t, mesh });
      this.root.add(mesh);
    }
    for (const o of others) {
      const f = o.take.flights[o.choice.key]!;
      // Only to where it lands: what happens next isn't part of the choice.
      const bounce = o.take.events.find((e) => e.type === 'bounce' && e.t > f.from && e.t <= f.to);
      const mesh = new THREE.Mesh(
        tube(pathOf(o.take, f, bounce?.t ?? f.to)),
        line(o.color ?? VERDICT_COLORS[o.choice.verdict], 0.6),
      );
      this.others.add(mesh);
    }
    this.root.add(this.others);
  }

  update(t: number, paths: boolean, compare: boolean): void {
    this.flights.forEach(({ flight, bright, faint, steps }) => {
      const begun = t >= flight.from;
      const k = Math.min(1, Math.max(0, (t - flight.from) / (flight.to - flight.from)));
      bright.visible = paths && begun;
      // The one in the air shows where it's going.
      faint.visible = paths && begun && k < 1;
      const drawn = Math.round(k * steps) * SIDES * 6;
      bright.onBeforeRender = () => bright.geometry.setDrawRange(0, drawn);
      bright.onAfterRender = () => bright.geometry.setDrawRange(0, Infinity);
    });
    for (const m of this.marks) m.mesh.visible = paths && t >= m.t;
    this.others.visible = compare;
  }

  private clear(): void {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
    this.root.clear();
    this.others.clear();
    this.flights = [];
    this.marks = [];
  }
}
