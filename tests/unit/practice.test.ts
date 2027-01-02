import { describe, expect, it } from 'vitest';
import {
  HALF_LENGTH,
  HALF_WIDTH,
  callServe,
  inKitchen,
  isIn,
  netHeightAt,
} from '../../src/sim/court';
import { ARM, ATTACK_Y } from '../../src/sim/respond';
import { endOf } from '../../src/sim/situation';
import {
  BALLS,
  DEEP_WITHIN,
  PLAY_LESSONS,
  type Played,
  Practice,
  type Shot,
  isGood,
} from '../../src/teach/practice';
import type { Lesson } from '../../src/teach/questions';

const [serving, returning, third, dinking, lobbing] = PLAY_LESSONS as [
  Lesson,
  Lesson,
  Lesson,
  Lesson,
  Lesson,
];
/** The best moment to press, seconds before the ball arrives: see gradeFor. */
const IDEAL = 0.14;
const KITCHEN = { x: 0, z: -1.4 };
const DEEP = { x: -1.7, z: -5.9 };

const until = (p: Practice, done: () => boolean) => {
  for (let i = 0; i < 5000 && !done(); i++) p.advance(0.01);
  expect(done()).toBe(true);
};
/** One ball, from sending it to Bob's tip. */
function play(
  lesson: Lesson,
  shot: Shot,
  aim = KITCHEN,
  before = IDEAL,
  seed = 1,
): { p: Practice; it: Played } {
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
const SERVE_AIMS = [
  DEEP,
  { x: -1.5, z: -4.4 },
  { x: -0.3, z: -5.7 },
  { x: -2.7, z: -5.5 },
  { x: -1.5, z: -6.4 },
  { x: -1.5, z: -2.5 },
];
const goodIn =
  (lesson: Lesson) =>
  (shot: Shot, aim: typeof KITCHEN, before = IDEAL): number =>
    Array.from({ length: 30 }, (_, i) => play(lesson, shot, aim, before, i * 101).it).filter(isGood)
      .length;
/** All sorts of shots, well and badly hit. */
const many = PLAY_LESSONS.flatMap((lesson) =>
  new Practice(lesson, 1).shots.flatMap((shot) =>
    (lesson === serving ? SERVE_AIMS : AIMS).flatMap((aim) =>
      [0.05, IDEAL, 0.25].flatMap((before) =>
        [1, 2, 3, 4].map((seed) => ({
          name: `${lesson.situation.id}: ${shot} to ${aim.x}, ${aim.z}, ${before} s before (${seed})`,
          ...play(lesson, shot, aim, before, seed),
        })),
      ),
    ),
  ),
);
/** What was hit, and what came back. */
const shotOf = ({ take, choice }: Played) => ({
  hit: take.hits[choice.key]!,
  flight: take.flights[choice.key]!,
  answer: take.hits[choice.key + 1],
  back: take.flights[choice.key + 1],
});

describe('playing the shot', () => {
  it('PRC-01 the ball can be hit from its bounce until it arrives, once, and a missed one goes by', () => {
    expect(PLAY_LESSONS.map((l) => new Practice(l, 1).taught)).toEqual([
      'serve',
      'return',
      'drop',
      'dink',
      'lob',
    ]);
    const p = new Practice(dinking, 1);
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
    const before = new Map(PLAY_LESSONS.map((l) => [l, new Practice(l, 1).take]));
    for (const { name, p, it } of many)
      for (let t = 0; t <= p.hitAt; t += 0.05) {
        expect(it.take.ballAt(t), `${name} at ${t}`).toEqual(before.get(p.lesson)!.ballAt(t));
        for (const who of [0, 1, 2, 3]) {
          const [a, b] = [it.take.feetAt(who, t), before.get(p.lesson)!.feetAt(who, t)];
          expect(Math.hypot(a.x - b.x, a.z - b.z), `${name} at ${t}`).toBeLessThan(1e-9);
        }
      }
  });

  it('PRC-03 a well-timed dink or drop into the kitchen is good, and aiming or timing badly tells', () => {
    const good = goodIn(dinking);
    expect(good('dink', KITCHEN)).toBe(30);
    expect(good('dink', { x: -1.9, z: -1.4 })).toBe(30); // as Bob does it
    expect(good('dink', { x: 0, z: -4 })).toBe(0);
    expect(good('drive', KITCHEN)).toBe(0);
    expect(good('lob', { x: 0, z: -6 })).toBe(0);
    // Close to the kitchen line there's less room for a badly timed one.
    const edge = { x: 0, z: -1.95 };
    expect(good('dink', edge, 0.05)).toBeLessThan(good('dink', edge));

    // A drop comes from further back, so it's harder: timing tells anywhere.
    const drops = goodIn(third);
    expect(drops('drop', KITCHEN)).toBeGreaterThanOrEqual(28);
    expect(drops('drop', { x: -1.1, z: -1.3 })).toBeGreaterThanOrEqual(28); // as Bob does it
    for (const badly of [0.05, 0.28]) {
      expect(drops('drop', KITCHEN, badly)).toBeLessThan(28);
      expect(drops('drop', KITCHEN, badly)).toBeGreaterThan(12); // but not hopeless
    }
    expect(drops('drop', { x: 0, z: -4 })).toBe(0);
    expect(drops('drive', { x: 1.1, z: -4.6 })).toBe(0);
  });

  it('PRC-04 the other side only does what people can, and by the rules', () => {
    for (const { name, p, it } of many) {
      const { take, choice } = it;
      const { flight, answer, back } = shotOf(it);
      expect(take.hits.length, name).toBeLessThanOrEqual(choice.key + 2);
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
      if (!flight.lands) expect(inKitchen(feet.x, feet.z), name).toBe(false);
      // A serve and its return both have to bounce, and only who it's served to can return it.
      if (p.taught === 'serve' || p.taught === 'return') expect(flight.lands, name).not.toBeNull();
      if (p.taught === 'serve') expect(answer.by, name).toBe(2);
      for (let t = 0; t < take.length; t += 0.02)
        for (const who of [0, 1, 2, 3])
          expect(take.feetAt(who, t).z * endOf(who), name).toBeGreaterThan(0.2);
      if (it.attacked) expect(answer.at.y, name).toBeGreaterThan(ATTACK_Y - 0.05);
      // And what they hit goes in.
      const { lands, overNet } = back!;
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
      const { hit, flight, answer } = shotOf(it);
      const from = hit.at;
      const serve = p.taught === 'serve';
      const receiver = answer && Math.abs(take.feetAt(answer.by, answer.t).z);
      // Where it would land, if they hit it first.
      const { lands } = it;
      if (flight.lands && lands) expect(lands, at).toEqual(flight.lands);
      claim(
        /^Good (dink|drop)/,
        says.startsWith(`Good ${p.taught}:`) &&
          it.shot === p.taught &&
          lands !== null &&
          inKitchen(lands.x, lands.z) &&
          !it.attacked,
      );
      claim(/^Into the net/, flight.overNet !== null && flight.overNet < 0);
      const call = serve && lands ? callServe('near', 'right', lands.x, lands.z) : null;
      claim(/^Out/, serve ? call !== 'in' : !isIn(lands?.x ?? 0, lands?.z ?? 0));
      const long = Math.abs(lands?.z ?? 0) > HALF_LENGTH;
      claim(/past the baseline/, long);
      claim(/past the sideline/, !long && Math.abs(lands?.x ?? 0) > HALF_WIDTH);
      claim(/beyond the kitchen line/, call === 'short');
      claim(/in the box diagonally/, call === 'wrongSide');
      const short = HALF_LENGTH - Math.abs(lands?.z ?? 0);
      const fair = serve ? call === 'in' : lands !== null && isIn(lands.x, lands.z);
      const deep = fair && short <= DEEP_WITHIN;
      claim(/^Good serve/, deep && serve);
      claim(/^Good (return|lob)/, deep && it.shot === p.taught && !it.attacked);
      claim(/^It’s in/, fair && !deep);
      claim(/^It’s deep/, deep);
      const youAt = answer && take.feetAt(0, answer.t).z;
      claim(/time to get to the kitchen line/, youAt !== undefined && youAt < 2.8);
      claim(/still on your way in/, youAt !== undefined && youAt > 2.7);
      claim(/couldn’t get to it/, answer === undefined);
      claim(/run back for it/, receiver !== undefined && receiver > 4.4);
      const feet = /landed (\d+) ft/.exec(says);
      if (feet) expect(Math.abs(short / 0.3048 - Number(feet[1])), at).toBeLessThan(1);
      claim(/right by the baseline/, short < 0.16);
      claim(/from behind the baseline/, receiver !== undefined && receiver >= HALF_LENGTH);
      claim(/from inside the court/, receiver !== undefined && receiver < HALF_LENGTH);
      // And what's said of the return as it's hit.
      if (serve && answer)
        expect(/from inside/.test(choice.shots[1]!.note), at).toBe(receiver! < HALF_LENGTH);
      claim(/too long for their kitchen/, !inKitchen(lands?.x ?? 0, lands?.z ?? 0));
      claim(/below the/, from.y < netHeightAt(from.x));
      claim(
        /above the net|(?<!couldn’t )hit it down\.|for them to hit down/,
        it.attacked && answer!.at.y > netHeightAt(answer!.at.x),
      );
      claim(/couldn’t hit it down/, !it.attacked);
      claim(/got it back/, answer !== undefined && !it.attacked);
      claim(/still deep in your court/, answer !== undefined && take.feetAt(0, answer.t).z > 5);
      claim(/got past them/, choice.ending === 'winner' && answer === undefined);
      claim(/Practise the/, says.includes(`Practise the ${p.taught}.`));
      claim(/practise the/, says.includes(`practise the ${p.taught}.`));
      claim(/pressed early/, it.grade === 'early');
      claim(/pressed late/, it.grade === 'late');
      claim(/^Good \w+: just/, flight.overNet! < 0.04);
      expect(choice.ending === 'net', at).toBe(says.startsWith('Into the net'));
      expect(choice.ending === 'out', at).toBe(says.startsWith('Out'));
      expect(says.length, at).toBeLessThan(170); // it has to fit
      expect(p.results[0], at).toBe(says.startsWith('Good '));
    }
    // Every one of those has come up, bar the rarest.
    expect(said.size).toBeGreaterThanOrEqual(26);
  });

  it('PRC-06 five balls make a round, with a score; then it starts again', () => {
    const p = new Practice(dinking, 5);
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

  it('PRC-07 a serve is hit as the ball falls from the hand, which is slowed down however slow the page is', () => {
    for (const dt of [0.01, 0.2]) {
      const p = new Practice(serving, 1);
      expect(p.shots).toEqual(['serve', 'high serve']);
      p.send();
      p.advance(0.1);
      expect(p.step).toBe('coming');
      expect(p.hit('serve')).toBe(false); // it's still in the hand
      const held = p.take.ballAt(p.timeline.t);
      let falling = 0;
      for (let i = 0; i < 500 && p.step !== 'away'; i++) {
        p.advance(dt);
        if (p.step === 'now') falling += dt;
      }
      // Time to see it, and press.
      expect(falling).toBeGreaterThan(0.7);
      // Nothing was hit: it drops straight down, and there's no sound of a paddle.
      until(p, () => p.step === 'over');
      expect(p.results).toEqual([false]);
      expect(p.says).toContain('fell past your paddle');
      expect(p.take.events.some((e) => e.type === 'hit')).toBe(false);
      const end = p.take.ballAt(p.take.length);
      expect(Math.hypot(end.x - held.x, end.z - held.z)).toBeLessThan(0.05);
    }
    const p = new Practice(serving, 1);
    p.send();
    until(p, () => p.step === 'now');
    expect(p.hit('high serve')).toBe(true);
    expect(p.hit('serve')).toBe(false);
  });

  it('PRC-08 a serve is aimed in its box, and is good if it lands deep', () => {
    const p = new Practice(serving, 1);
    for (const at of [
      { x: 2, z: -5 },
      { x: -9, z: -9 },
      { x: -1, z: -0.5 },
    ]) {
      p.aimAt(at);
      expect(callServe('near', 'right', p.aim.x, p.aim.z)).toBe('in');
    }
    const good = goodIn(serving);
    for (const shot of ['serve', 'high serve'] as const) {
      expect(good(shot, DEEP), shot).toBeGreaterThanOrEqual(28);
      expect(good(shot, { x: -1.5, z: -4.4 }), shot).toBeLessThan(5); // in, but not deep
      expect(good(shot, { x: -1.5, z: -2.5 }), shot).toBe(0);
      for (const badly of [0.05, 0.25]) {
        expect(good(shot, DEEP, badly), shot).toBeLessThan(28);
        expect(good(shot, DEEP, badly), shot).toBeGreaterThan(9); // but not hopeless
      }
    }
  });

  it('PRC-09 a return or a lob is good if it lands deep, and a short lob gets hit down', () => {
    for (const [lesson, shot] of [
      [returning, 'return'],
      [lobbing, 'lob'],
    ] as const) {
      const good = goodIn(lesson);
      const deep = { x: 0.5, z: -5.9 };
      const p = new Practice(lesson, 1);
      const { to } = p.bob.choice.shots[p.bob.choice.key]!;
      expect(good(shot, to), `${shot}, as Bob does it`).toBeGreaterThanOrEqual(27);
      expect(good(shot, deep), shot).toBeGreaterThanOrEqual(27);
      expect(good(shot, p.aim), `${shot}, without aiming`).toBe(0);
      expect(good('drive', deep), shot).toBe(0);
      for (const badly of [0.05, 0.25]) {
        expect(good(shot, deep, badly), shot).toBeLessThan(good(shot, deep));
        expect(good(shot, deep, badly), shot).toBeGreaterThan(9); // but not hopeless
      }
    }
    expect(play(lobbing, 'lob', { x: 1.2, z: -3.8 }).it.attacked).toBe(true);
  });
});
