import { describe, expect, it } from 'vitest';
import { COURT, HALF_LENGTH, HALF_WIDTH, inKitchen, netHeightAt } from '../../src/sim/court';
import { type Choice, type Situation, playOut } from '../../src/sim/situation';
import { LESSONS, LESSON_ONLY, type Question } from '../../src/teach/questions';
import { SITUATIONS, findSituation } from '../../src/teach/situations';

const asked = LESSONS.flatMap(({ situation: s, questions }) =>
  questions.map((q, i) => ({ name: `${s.id} question ${i + 1}`, s, q })),
);
const playedBy = (q: Question): Choice[] => [
  ...q.answers.map((a) => a.choice),
  ...(q.slip ? [q.slip] : []),
];
/** The shot an answer is about, and what comes of it. */
const key = (s: Situation, choice: Choice) => {
  const take = playOut(s.start, choice);
  return {
    take,
    hit: take.hits[choice.key]!,
    flight: take.flights[choice.key]!,
    next: take.hits[choice.key + 1],
  };
};
const coach = (situation: string, id: string) => {
  const s = findSituation(situation)!;
  return key(
    s,
    s.choices.find((c) => c.id === id)!,
  );
};
const lessonOnly = (id: string) => {
  const { s, choice } = LESSON_ONLY.find((l) => l.choice.id === id)!;
  return key(s, choice);
};

describe('lesson questions', () => {
  it('LSN-01 the ball and all four players are the same for every answer until you hit it', () => {
    for (const { name, s, q } of asked) {
      const [first, ...others] = playedBy(q).map((c) => key(s, c));
      for (const other of others) {
        expect(other.hit.t, name).toBe(first!.hit.t);
        for (let t = 0; t <= first!.hit.t; t += 1 / 60) {
          expect(other.take.ballAt(t), `${name} at ${t}`).toEqual(first!.take.ballAt(t));
          for (const p of [0, 1, 2, 3])
            expect(other.take.feetAt(p, t), `${name}, player ${p} at ${t}`).toEqual(
              first!.take.feetAt(p, t),
            );
        }
      }
    }
  });

  it('LSN-05 every situation has a lesson, and its wording doesn’t give the answer away', () => {
    expect(LESSONS.map((l) => l.situation)).toEqual(SITUATIONS);
    for (const { name, q } of asked) {
      expect(q.ask, name).toMatch(/\?$/);
      expect(q.scene.length, name).toBeLessThan(110); // as for Bob's other notes
      expect(q.answers.length, name).toBeGreaterThanOrEqual(2);
      expect(q.answers.length, name).toBeLessThanOrEqual(3);
      expect(new Set(q.answers.map((a) => a.text)).size, name).toBe(q.answers.length);
      for (const words of [q.scene, q.ask, ...q.answers.map((a) => a.text)])
        expect(words, name).not.toMatch(/\b(too|best|better|sometimes|avoid|safe|wild|pop-up)\b/i);
      // One best answer each, and a slip is always something to avoid.
      expect(q.answers.filter((a) => a.choice.verdict === 'best').length, name).toBe(1);
      if (q.slip) {
        expect(q.slip.verdict, name).toBe('avoid');
        expect(
          q.answers.map((a) => a.choice),
          name,
        ).not.toContain(q.slip);
      }
    }
    expect(LESSONS.every((l) => l.questions.length > 0)).toBe(true);
    // Always picking the same place in the list doesn't work.
    const places = asked.map(({ q }) => q.answers.findIndex((a) => a.choice.verdict === 'best'));
    for (const place of [0, 1, 2])
      expect(places.filter((p) => p === place).length).toBeLessThan(places.length * 0.75);
  });

  it('LSN-06 what the questions and the lesson-only shots say about the ball is true', () => {
    // The scenes.
    const serve = coach('return', 'deep').take.flights[0]!.lands!;
    expect(serve.z).toBeGreaterThan(HALF_LENGTH * 0.75);
    expect(coach('third-shot', 'drop').take.flights[0]!.lands!.z).toBeGreaterThan(
      HALF_LENGTH * 0.75,
    );
    expect(coach('reset', 'soft').hit.at.y).toBeLessThan(netHeightAt(0)); // at your feet
    expect(coach('smash', 'middle').take.flights[0]!.top).toBeGreaterThan(3); // a lob
    // The answers.
    const pace = (id: string) => coach('serve', id).hit.speed;
    expect(pace('deep')).toBeGreaterThan(pace('high'));
    expect(Math.abs(coach('serve', 'high').flight.lands!.z)).toBeGreaterThan(HALF_LENGTH * 0.75);
    const power = (id: string) => coach('smash', id).hit.speed;
    expect(power('too-hard')).toBeGreaterThan(Math.max(power('middle'), power('angle')));
    expect(Math.abs(coach('smash', 'angle').flight.lands!.x)).toBeGreaterThan(HALF_WIDTH - 0.5);
    // The shots only lessons use.
    expect(LESSON_ONLY.map((l) => l.choice.id)).toEqual(['dink-low', 'dink-high', 'dink']);
    for (const { choice } of LESSON_ONLY) {
      const { flight, next } = lessonOnly(choice.id);
      expect(inKitchen(flight.lands!.x, flight.lands!.z), choice.id).toBe(true);
      expect(next!.at.y, choice.id).toBeLessThan(COURT.netHeightCenter); // they have to hit up
    }
    expect(lessonOnly('dink-low').hit.at.y).toBeLessThan(netHeightAt(0));
    expect(lessonOnly('dink-high').hit.at.y).toBeGreaterThan(netHeightAt(0) + 0.3);
  });
});
