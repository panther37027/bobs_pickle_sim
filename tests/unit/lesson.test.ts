import { beforeAll, describe, expect, it } from 'vitest';
import type { GameAssets } from '../../src/render/assets';
import { playOut } from '../../src/sim/situation';
import { buildCast } from '../../src/teach/cast';
import { Film, strokeAt } from '../../src/teach/film';
import { LessonRun, freezeOf, lessonAfter } from '../../src/teach/lesson';
import { LESSONS } from '../../src/teach/questions';
import { loadBodies } from './helpers/models';

const lessonOn = (id: string) => LESSONS.find((l) => l.situation.id === id)!;
/** Play until it stops by itself. */
const playOn = (run: LessonRun) => {
  if (!run.timeline.playing) run.timeline.toggle();
  for (let i = 0; run.timeline.playing && i < 3000; i++) run.advance(1 / 60);
};

describe('the freeze', () => {
  let assets: GameAssets;
  beforeAll(async () => {
    assets = await loadBodies();
  });

  it('LSN-02 comes before your swing starts, with the ball on its way, and nobody gives it away', () => {
    const cast = buildCast(assets)!;
    for (const { situation: s, questions } of LESSONS)
      for (const q of questions) {
        const played = [...q.answers.map((a) => a.choice), ...(q.slip ? [q.slip] : [])];
        const seen = played.map((choice) => {
          const name = `${s.id}/${choice.id}`;
          const take = playOut(s.start, choice);
          const freeze = freezeOf(take, choice.key);
          const hit = take.hits[choice.key]!;
          expect(freeze.t, name).toBeLessThan(hit.t);
          // After the swing of any shot of yours before it, there's nothing until the freeze.
          for (let t = 0; t <= freeze.t; t += 1 / 120)
            expect(strokeAt(take, s.focus, t, freeze), name).toBeNull();
          expect(strokeAt(take, s.focus, hit.t, freeze), name).toMatchObject({ tau: 0 });
          const before = take.hits[choice.key - 1];
          if (before) {
            expect(freeze.t - before.t, name).toBeGreaterThan(0.2);
            // Far enough to see where it's going: at least up to the net.
            expect(take.ballAt(freeze.t).z, name).toBeGreaterThan(-0.9);
          } else expect(take.ballAt(freeze.t).y, name).toBeCloseTo(take.ballAt(0).y, 3); // in the hand
          // Everyone looks the same, whichever answer it is.
          const film = new Film(take, cast, freeze);
          return [0.3, 0.6, 0.9, 1].map((part) => {
            film.show(freeze.t * part, cast.mesh);
            return cast.mesh.skeleton.boneMatrices!.slice();
          });
        });
        for (const other of seen.slice(1))
          other.forEach((joints, i) => {
            let most = 0;
            joints.forEach((v, j) => (most = Math.max(most, Math.abs(v - seen[0]![i]![j]!))));
            expect(most, `${s.id} picture ${i}`).toBeLessThan(1e-4);
          });
      }
  });
});

describe('going through a lesson', () => {
  it('LSN-03 the steps go in order, and it’s ticked only once an answer has been explained', () => {
    for (const lesson of LESSONS) {
      const run = new LessonRun(lesson);
      lesson.questions.forEach((q, n) => {
        const last = n === lesson.questions.length - 1;
        const [a, b] = q.answers;
        expect([run.question, run.step, run.says]).toEqual([q, 'watch', q.scene]);
        // Nothing can be picked, or skipped, before the question.
        expect([run.pick(a!), run.next()]).toEqual([false, false]);
        run.seek(99);
        expect([run.step, run.timeline.t, run.says]).toEqual(['frozen', run.freeze.t, q.ask]);
        playOn(run); // watch again
        expect([run.step, run.timeline.t]).toEqual(['frozen', run.freeze.t]);
        expect([run.next(), run.done]).toEqual([false, false]);

        expect(run.pick(a!)).toBe(true);
        expect([run.step, run.timeline.t, run.timeline.playing]).toEqual([
          'picked',
          run.freeze.t,
          true,
        ]);
        expect([run.pick(b!), run.next(), run.done]).toEqual([false, false, false]);
        playOn(run);
        expect([run.step, run.says, run.tried(a!), run.tried(b!)]).toEqual([
          'explained',
          a!.choice.lesson,
          true,
          false,
        ]);
        expect(run.done).toBe(last);

        // Another answer, from the same moment.
        expect(run.pick(b!)).toBe(true);
        expect([run.step, run.timeline.t, run.done]).toEqual(['picked', run.freeze.t, last]);
        playOn(run);
        expect([run.step, run.says]).toEqual(['explained', b!.choice.lesson]);
        // Looking back at it doesn't undo anything.
        run.seek(0);
        expect(run.step).toBe('explained');
        expect(run.next()).toBe(!last);
      });
      expect(run.done).toBe(true);
    }
    // An answer from some other question isn't one to pick.
    const serve = new LessonRun(lessonOn('serve'));
    serve.seek(99);
    expect(serve.pick(lessonOn('dink').questions[0]!.answers[0]!)).toBe(false);
  });

  it('LSN-09 what can go wrong is there to see after an answer, and doesn’t count as one', () => {
    const withSlips = LESSONS.filter((l) => new LessonRun(l).slip);
    expect(withSlips.map((l) => l.situation.id)).toEqual(['third-shot', 'dink', 'lob']);
    for (const lesson of withSlips) {
      const run = new LessonRun(lesson);
      const [a, b] = run.question.answers;
      const slip = run.slip!;
      expect(run.slip).toBe(slip); // the same one each time
      expect(run.pick(slip)).toBe(false);
      run.seek(99);
      expect([run.step, run.pick(slip)]).toEqual(['frozen', false]);
      run.pick(a!);
      expect(run.pick(slip)).toBe(false); // not while it plays
      playOn(run);

      expect(run.pick(slip)).toBe(true);
      expect([run.step, run.timeline.t, run.timeline.playing]).toEqual([
        'picked',
        run.freeze.t,
        true,
      ]);
      playOn(run);
      expect([run.step, run.says]).toEqual(['explained', slip.choice.lesson]);
      expect([run.tried(a!), run.tried(b!)]).toEqual([true, false]);
      expect(run.pick(b!)).toBe(true); // and back to the answers
    }
    expect(new LessonRun(lessonOn('serve')).slip).toBeNull();
  });

  it('LSN-07 after each lesson comes the next, and Bob gives nothing away before the pick', () => {
    expect(LESSONS.map(lessonAfter)).toEqual([...LESSONS.slice(1), null]);
    for (const lesson of LESSONS) {
      const run = new LessonRun(lesson);
      const { scene, ask, answers } = run.question;
      const said = new Set<string>();
      run.timeline.toggle();
      while (run.timeline.playing) {
        run.advance(1 / 60);
        said.add(run.says);
      }
      expect([...said]).toEqual([scene, ask]);
      // Then it's his notes on the shot they picked, and what comes of it.
      const { choice } = answers[0]!;
      run.pick(answers[0]!);
      const after = new Set<string>();
      while (run.timeline.playing) {
        run.advance(1 / 60);
        after.add(run.says);
      }
      expect([...after]).toEqual([
        scene,
        ...choice.shots.slice(choice.key).map((shot) => shot.note),
        choice.lesson,
      ]);
    }
  });
});
