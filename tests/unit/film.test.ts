import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { GameAssets } from '../../src/render/assets';
import { type Choice, type Situation, type Take, playOut } from '../../src/sim/situation';
import { buildCast } from '../../src/teach/cast';
import { Film, strokeAt } from '../../src/teach/film';
import { PathView } from '../../src/teach/paths';
import { type Freeze, freezeOf } from '../../src/teach/lesson';
import { PLAY_LESSONS, Practice } from '../../src/teach/practice';
import { LESSONS, LESSON_ONLY } from '../../src/teach/questions';
import { SITUATIONS } from '../../src/teach/situations';
import { loadBodies, noAssets } from './helpers/models';

const all = [
  ...SITUATIONS.flatMap((s) => s.choices.map((choice) => ({ s, choice }))),
  ...LESSON_ONLY,
].map(({ s, choice: c }) => ({ s, c, take: playOut(s.start, c) }));

/** Every answer, as a lesson films it. */
const inLessons = LESSONS.flatMap(({ situation: s, questions }) =>
  questions.flatMap((q) =>
    q.answers.map(({ choice: c }) => {
      const take = playOut(s.start, c);
      return { s, c, take, freeze: freezeOf(take, c.key) };
    }),
  ),
);

describe('filming a situation', () => {
  let assets: GameAssets;
  beforeAll(async () => {
    assets = await loadBodies();
  });

  /** Film each, and check that the paddle is on the ball at every hit. */
  const meetsEveryBall = (
    films: readonly { s: Situation; c: Choice; take: Take; freeze?: Freeze }[],
  ) => {
    const cast = buildCast(assets)!;
    const face = new THREE.Vector3();
    for (const { s, c, take, freeze } of films) {
      const at = new Map<number, number>();
      // Watch the figures as they're filmed.
      const watched = cast.players.map((p, i) => {
        const update = p.update.bind(p);
        p.update = (feet, toward, t) => {
          update(feet, toward, t);
          p.root.updateMatrixWorld(true);
          for (const h of take.hits)
            if (h.by === i && Math.abs(h.t - t) <= 1 / 120 + 1e-6)
              at.set(h.shot, p.paddleFace(face).distanceTo(new THREE.Vector3().copy(h.at)));
        };
        return () => (p.update = update);
      });
      new Film(take, cast, freeze);
      for (const undo of watched) undo();
      for (const h of take.hits)
        expect(at.get(h.shot), `${s.id}/${c.id} shot ${h.shot}`).toBeLessThan(0.25);
    }
  };

  it('FLM-01 in every situation, the paddle is on the ball at the moment of every hit', () => {
    meetsEveryBall(all);
  });

  it('FLM-05 in a lesson, a swing that waits for the freeze still meets the ball', () => {
    meetsEveryBall(inLessons);
  });

  it('FLM-02 any moment looks the same whether it’s come to forwards, backwards or at random', () => {
    const cast = buildCast(assets)!;
    const { take } = all[3]!;
    const film = new Film(take, cast);
    const { skeleton } = cast.mesh;
    const look = (t: number) => {
      film.show(t, cast.mesh);
      return skeleton.boneMatrices!.slice();
    };
    const times = [0, 0.7, 1.313, 2.5, take.length];
    const forwards = times.map(look);
    const backwards = [...times].reverse().map(look).reverse();
    expect(backwards).toEqual(forwards);
    expect(forwards[1]).not.toEqual(forwards[3]);
    for (const m of forwards) for (const v of m) expect(Number.isFinite(v)).toBe(true);
    // Drawing mustn't put the joints back where the figures happen to be.
    const before = look(1);
    skeleton.update();
    expect(skeleton.boneMatrices).toEqual(before);
  });

  it('FLM-06 a take is filmed the same way every time, whatever the cast did before', () => {
    const cast = buildCast(assets)!;
    const shots = (film: Film, take: Take) =>
      [0, 0.25, 0.5, 0.75, 1].map((part) => {
        film.show(take.length * part, cast.mesh);
        return cast.mesh.skeleton.boneMatrices!.slice();
      });
    const [{ take }, other] = [all[3]!, all[7]!];
    const first = shots(new Film(take, cast), take);
    new Film(other.take, cast);
    const again = shots(new Film(take, cast), take);
    first.forEach((joints, i) => {
      let most = 0;
      joints.forEach((v, j) => (most = Math.max(most, Math.abs(v - again[i]![j]!))));
      expect(most, `picture ${i}`).toBeLessThan(1e-4);
    });
  });

  it('FLM-07 a shot being played is filmed as it happens, and the paddle meets the ball however late the press', () => {
    const cast = buildCast(assets)!;
    const face = new THREE.Vector3();
    // A serve is only falling for 0.26 s.
    const presses = PLAY_LESSONS.flatMap((lesson) =>
      [0.25, 0.14, 0.035].map((before, i) => ({ lesson, before, i })),
    );
    for (const { lesson, before, i } of presses) {
      const p = new Practice(lesson, 3);
      p.send();
      const film = new Film(p.take, cast, p.freeze, true);
      const joints = () => {
        film.show(p.timeline.t, cast.mesh);
        return cast.mesh.skeleton.boneMatrices!.slice();
      };
      let away = Infinity;
      let early: [number, Float32Array] | null = null;
      while (p.step !== 'over') {
        p.advance(1 / 60);
        if (!p.played && p.timeline.t >= p.hitAt - before && p.hit(p.shots[i % p.shots.length]!))
          film.retake(p.take, p.freeze);
        const now = joints();
        if (!early && p.timeline.t > 1) early = [p.timeline.t, now];
        if (Math.abs(p.timeline.t - p.hitAt) <= 1 / 60)
          away = Math.min(
            away,
            cast.players[0]!.paddleFace(face).distanceTo(
              new THREE.Vector3().copy(p.take.ballAt(p.hitAt)),
            ),
          );
      }
      expect(away, `${before} s before`).toBeLessThan(0.25);
      // Run back, it's what was seen the first time.
      film.show(early![0], cast.mesh);
      expect(cast.mesh.skeleton.boneMatrices!.slice()).toEqual(early![1]);
    }
  });

  it('FLM-03 nobody jumps from one picture to the next', () => {
    const cast = buildCast(assets)!;
    const p = new THREE.Vector3();
    const n = cast.mesh.geometry.attributes.position!.count;
    const some = Array.from({ length: 60 }, (_, i) => Math.floor((i * n) / 60));
    for (const { s, c, take } of all.filter((_, i) => i % 4 === 0)) {
      const film = new Film(take, cast);
      let last: THREE.Vector3[] | null = null;
      let most = 0;
      for (let t = 0; t <= take.length; t += 1 / 60) {
        film.show(t, cast.mesh);
        const now = some.map((i) => cast.mesh.getVertexPosition(i, p).clone());
        last?.forEach((q, i) => (most = Math.max(most, q.distanceTo(now[i]!))));
        last = now;
      }
      expect(most, `${s.id}/${c.id}`).toBeLessThan(0.45); // a paddle at 27 m/s
    }
  });

  it('FLM-04 a stroke begins before its ball and ends after it; without models there’s nobody to film', () => {
    const { take } = all[0]!;
    const hit = take.hits[1]!;
    expect(strokeAt(take, hit.by, hit.t - 2)).toBeNull();
    expect(strokeAt(take, hit.by, hit.t)).toMatchObject({ tau: 0, kind: hit.side });
    expect(strokeAt(take, hit.by, hit.t + 1)).toBeNull();
    expect(buildCast(noAssets())).toBeNull();
  });

  it('PTH-01 paths appear as the ball flies, and the other choices only when comparing', () => {
    const s = SITUATIONS[2]!;
    const [a, ...others] = s.choices.map((choice) => ({ choice, take: playOut(s.start, choice) }));
    const view = new PathView();
    view.set(a!.choice, a!.take, others);
    const showing = (t: number, paths: boolean, compare: boolean) => {
      view.update(t, paths, compare);
      let n = 0;
      view.root.traverseVisible((o) => void ((o as THREE.Mesh).isMesh && n++));
      return n;
    };
    expect(showing(0, true, false)).toBe(0);
    expect(showing(a!.take.hits[0]!.t + 0.1, true, false)).toBe(2); // so far, and still to come
    expect(showing(a!.take.length, true, false)).toBeGreaterThan(a!.take.hits.length);
    expect(showing(a!.take.length, false, false)).toBe(0);
    expect(showing(0, true, true)).toBe(others.length);
    // A new choice replaces them all.
    view.set(others[0]!.choice, others[0]!.take, []);
    expect(showing(0, true, true)).toBe(0);
  });
});
