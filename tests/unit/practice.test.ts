import { describe, expect, it } from 'vitest';
import { inKitchen, isIn, netHeightAt } from '../../src/sim/court';
import { ARM, ATTACK_Y } from '../../src/sim/respond';
import { endOf } from '../../src/sim/situation';
import {
  BALLS,
  PLAY_LESSONS,
  type Played,
  Practice,
  SHOTS,
  type Shot,
  isGood,
} from '../../src/teach/practice';

const lesson = PLAY_LESSONS[0]!;
/** The best moment to press, seconds before the ball arrives: see gradeFor. */
const IDEAL = 0.14;
const KITCHEN = { x: 0, z: -1.4 };

const until = (p: Practice, done: () => boolean) => {
  for (let i = 0; i < 5000 && !done(); i++) p.advance(0.01);
  expect(done()).toBe(true);
};
/** One ball, from sending it to Bob's tip. */
function play(shot: Shot, aim = KITCHEN, before = IDEAL, seed = 1): { p: Practice; it: Played } {
  const p = new Practice(lesson, seed);
  p.aimAt(aim);
  p.send();
  until(p, () => p.timeline.t >= p.hitAt - before);
  expect(p.hit(shot)).toBe(true);
  const it = p.played!;
  until(p, () => p.step === 'over');
  return { p, it };
}

const AIMS = [
  KITCHEN,
  { x: -1.9, z: -1.4 },
  { x: 1.9, z: -1.1 },
  { x: 0, z: -0.6 },
  { x: 0, z: -3 },
  { x: 0.5, z: -5.5 },
  { x: -2.7, z: -6.2 },
];
/** All sorts of shots, well and badly hit. */
const many = SHOTS.flatMap(({ type }) =>
  AIMS.flatMap((aim) =>
    [0.05, IDEAL, 0.25].flatMap((before) =>
      [1, 2, 3, 4].map((seed) => ({
        name: `${type} to ${aim.x}, ${aim.z}, ${before} s before (${seed})`,
        ...play(type, aim, before, seed),
      })),
    ),
  ),
);

describe('playing the shot', () => {
  it('PRC-01 the ball can be hit from its bounce until it arrives, once, and a missed one goes by', () => {
    const p = new Practice(lesson, 1);
    expect(p.step).toBe('ready');
    expect(p.hit('dink')).toBe(false);
    expect(p.send()).toBe(true);
    expect(p.send()).toBe(false); // one at a time
    until(p, () => p.timeline.t > p.opens - 0.1);
    expect(p.step).toBe('coming');
    expect(p.hit('dink')).toBe(false);
    until(p, () => p.step === 'now');
    expect(p.take.ballAt(p.opens).y).toBeLessThan(0.1); // it's bounced
    expect(p.hit('dink')).toBe(true);
    expect(p.hit('lob')).toBe(false);
    expect(p.aimAt({ x: 1, z: -1 })).toBe(false); // too late for that
    until(p, () => p.step === 'over');
    expect(p.results).toEqual([true]);

    p.send();
    until(p, () => p.step === 'away');
    expect(p.hit('dink')).toBe(false);
    until(p, () => p.step === 'over');
    expect(p.results).toEqual([true, false]);
    expect(p.says).toContain('got past you');
    expect(p.take.hits).toHaveLength(1);
  });

  it('PRC-02 everything’s the same until they hit it, whatever they hit', () => {
    const { take: before, hitAt } = new Practice(lesson, 1);
    for (const { name, it } of many)
      for (let t = 0; t <= hitAt; t += 0.05) {
        expect(it.take.ballAt(t), `${name} at ${t}`).toEqual(before.ballAt(t));
        for (const who of [0, 1, 2, 3]) {
          const [a, b] = [it.take.feetAt(who, t), before.feetAt(who, t)];
          expect(Math.hypot(a.x - b.x, a.z - b.z), `${name} at ${t}`).toBeLessThan(1e-9);
        }
      }
  });

  it('PRC-03 a well-timed dink into the kitchen is good, and aiming or timing badly tells', () => {
    const good = (shot: Shot, aim: typeof KITCHEN, before = IDEAL) =>
      Array.from({ length: 30 }, (_, seed) => play(shot, aim, before, seed * 101).it).filter(isGood)
        .length;
    expect(good('dink', KITCHEN)).toBe(30);
    expect(good('dink', { x: -1.9, z: -1.4 })).toBe(30); // as Bob does it
    expect(good('dink', { x: 0, z: -4 })).toBe(0);
    expect(good('drive', KITCHEN)).toBe(0);
    expect(good('lob', { x: 0, z: -6 })).toBe(0);
    // Close to the kitchen line there's less room for a badly timed one.
    const edge = { x: 0, z: -1.95 };
    expect(good('dink', edge, 0.05)).toBeLessThan(good('dink', edge));
  });

  it('PRC-04 the other side only does what people can, and by the rules', () => {
    for (const { name, it } of many) {
      const { take, choice } = it;
      expect(take.hits.length, name).toBeLessThanOrEqual(3);
      const answer = take.hits[2];
      if (!answer) {
        expect(['net', 'out', 'winner'], name).toContain(choice.ending);
        expect(it.attacked, name).toBe(false);
        continue;
      }
      expect(endOf(answer.by), name).toBe(-1);
      expect(answer.at.z, name).toBeLessThan(0);
      const feet = take.feetAt(answer.by, answer.t);
      expect(Math.hypot(feet.x - answer.at.x, feet.z - answer.at.z), name).toBeLessThan(ARM);
      // They don't volley from the kitchen.
      if (!take.flights[1]!.lands) expect(inKitchen(feet.x, feet.z), name).toBe(false);
      for (let t = 0; t < take.length; t += 0.02)
        for (const who of [0, 1, 2, 3])
          expect(take.feetAt(who, t).z * endOf(who), name).toBeGreaterThan(0.2);
      if (it.attacked) expect(answer.at.y, name).toBeGreaterThan(ATTACK_Y - 0.05);
      // And what they hit goes in.
      const { lands, overNet } = take.flights[2]!;
      expect(overNet, name).toBeGreaterThan(0);
      expect(isIn(lands!.x, lands!.z) && lands!.z > 0, name).toBe(true);
    }
  });

  it('PRC-05 what Bob says about the shot is true of it', () => {
    const said = new Set<string>();
    for (const { name, p, it } of many) {
      const { take, choice } = it;
      const { says } = p;
      const at = `${name}: ${says}`;
      const claim = (words: RegExp, truth: boolean) => {
        if (!words.test(says)) return;
        said.add(words.source);
        expect(truth, at).toBe(true);
      };
      const flight = take.flights[1]!;
      const from = take.hits[1]!.at;
      const answer = take.hits[2];
      // Where it would land, if they hit it first.
      const { lands } = it;
      if (flight.lands && lands) expect(lands, at).toEqual(flight.lands);
      claim(
        /^Good dink/,
        it.shot === 'dink' && lands !== null && inKitchen(lands.x, lands.z) && !it.attacked,
      );
      claim(/^Into the net/, flight.overNet !== null && flight.overNet < 0);
      claim(/^Out/, !isIn(lands?.x ?? 0, lands?.z ?? 0));
      claim(/too long for their kitchen/, !inKitchen(lands?.x ?? 0, lands?.z ?? 0));
      claim(/below the/, from.y < netHeightAt(from.x));
      claim(
        /above the net|(?<!couldn’t )hit it down\.|for them to hit down/,
        it.attacked && answer!.at.y > netHeightAt(answer!.at.x),
      );
      claim(/couldn’t hit it down/, !it.attacked);
      claim(/pressed early/, it.grade === 'early');
      claim(/pressed late/, it.grade === 'late');
      claim(/^Good dink: just/, flight.overNet! < 0.04);
      expect(choice.ending === 'net', at).toBe(says.startsWith('Into the net'));
      expect(choice.ending === 'out', at).toBe(says.startsWith('Out'));
      expect(says.length, at).toBeLessThan(170); // it has to fit
      expect(p.results[0], at).toBe(says.startsWith('Good dink'));
    }
    // Every one of those has come up, bar the rarest.
    expect(said.size).toBeGreaterThanOrEqual(9);
  });

  it('PRC-06 five balls make a round, with a score; then it starts again', () => {
    const p = new Practice(lesson, 5);
    for (let n = 1; n <= BALLS; n++) {
      p.send();
      expect(p.ball).toBe(n);
      if (n % 2) {
        until(p, () => p.timeline.t >= p.hitAt - IDEAL);
        p.hit('dink');
      }
      until(p, () => p.step === 'over');
      expect(p.ball).toBe(n);
      expect(p.finished).toBe(n === BALLS);
      // Seeing it again changes nothing.
      p.replay();
      expect(p.timeline.t).toBeLessThan(p.hitAt);
      expect(p.timeline.playing).toBe(true);
      until(p, () => !p.timeline.playing);
      expect(p.results).toHaveLength(n);
    }
    expect(p.good).toBe(3);
    p.send();
    expect([p.ball, p.good, p.finished]).toEqual([1, 0, false]);
  });
});
