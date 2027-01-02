import { describe, expect, it } from 'vitest';
import { COURT, HALF_LENGTH, callServe, inKitchen, isIn, netHeightAt } from '../../src/sim/court';
import { type Choice, type Take, endOf, playOut } from '../../src/sim/situation';
import { LESSON_ONLY } from '../../src/teach/questions';
import { SITUATIONS, findSituation } from '../../src/teach/situations';

/** The coach's choices, and the ones only lessons use. */
const all = [
  ...SITUATIONS.flatMap((s) => s.choices.map((choice) => ({ s, choice }))),
  ...LESSON_ONLY,
].map(({ s, choice }) => ({
  name: `${s.id}/${choice.id}`,
  s,
  choice,
  take: playOut(s.start, choice),
}));
const find = (name: string) => all.find((a) => a.name === name)!;
/** The shot a choice is about. */
const key = ({ choice, take }: { choice: Choice; take: Take }) => ({
  hit: take.hits[choice.key]!,
  flight: take.flights[choice.key]!,
  next: take.hits[choice.key + 1],
});

describe('situations', () => {
  it('SIT-01 each has a name of its own, two or three choices, and a word from Bob on every shot', () => {
    expect(SITUATIONS).toHaveLength(8);
    expect(new Set(SITUATIONS.map((s) => s.id)).size).toBe(8);
    for (const s of SITUATIONS) {
      expect(s.choices.length).toBeGreaterThanOrEqual(2);
      expect(s.choices.length).toBeLessThanOrEqual(3);
      expect(new Set(s.choices.map((c) => c.id)).size).toBe(s.choices.length);
      expect(s.question).toMatch(/\?$/);
      const extra = LESSON_ONLY.filter((l) => l.s === s).map((l) => l.choice);
      for (const c of [...s.choices, ...extra]) {
        expect(c.lesson.length).toBeLessThan(200); // it has to fit
        for (const shot of c.shots) {
          expect(shot.note.length, shot.note).toBeGreaterThan(10);
          expect(shot.note.length, shot.note).toBeLessThan(110);
        }
        // It's about something you do.
        expect(c.shots[c.key]!.by).toBe(s.focus);
      }
    }
    expect(findSituation('dink')?.title).toBe('The dink');
    expect(findSituation('nothing')).toBeUndefined();
  });

  it('SIT-02 every ball goes over the net and lands where it was sent, or ends as it’s meant to', () => {
    for (const { name, choice, take } of all) {
      expect(
        take.hits.map((h) => h.by),
        name,
      ).toEqual(choice.shots.map((s) => s.by));
      take.flights.forEach((f, i) => {
        const at = `${name} shot ${i}`;
        const final = i === take.flights.length - 1;
        if (final && choice.ending === 'net') {
          expect(f.overNet, at).toBeLessThan(0);
          // Back on the side it came from.
          expect(Math.sign(f.lands!.z), at).toBe(endOf(take.hits[i]!.by));
          return;
        }
        expect(f.overNet, at).toBeGreaterThan(0.05);
        if (final && choice.ending === 'out') {
          expect(isIn(f.lands!.x, f.lands!.z), at).toBe(false);
          return;
        }
        if (!f.lands) return; // hit out of the air
        expect(isIn(f.lands.x, f.lands.z), at).toBe(true);
        const { to } = choice.shots[i]!;
        expect(Math.hypot(f.lands.x - to.x, f.lands.z - to.z), at).toBeLessThan(0.1);
      });
    }
  });

  it('SIT-03 the rules are kept: serves go in, two bounces first, no volleys from the kitchen', () => {
    for (const { name, s, choice, take } of all) {
      const first = choice.shots[0]!;
      if (first.type.startsWith('serve')) {
        const server = s.start[first.by]!;
        expect(Math.abs(server.z), name).toBeGreaterThan(HALF_LENGTH);
        const land = take.flights[0]!.lands!; // it bounced
        expect(callServe(first.by < 2 ? 'near' : 'far', 'right', land.x, land.z), name).toBe('in');
        if (take.flights.length > 2) expect(take.flights[1]!.lands, name).not.toBeNull();
      }
      take.hits.forEach((h, i) => {
        if (i === 0) return;
        const at = `${name} shot ${i}`;
        // Each side in turn, and on their own side of the net.
        expect(endOf(h.by), at).toBe(-endOf(take.hits[i - 1]!.by));
        expect(h.at.z * endOf(h.by), at).toBeGreaterThan(0);
        if (take.flights[i - 1]!.lands) return;
        for (const t of [h.t - 0.2, h.t, h.t + 0.3]) {
          const feet = take.feetAt(h.by, Math.min(t, take.length));
          expect(inKitchen(feet.x, feet.z), `${at} at ${t}`).toBe(false);
        }
      });
    }
  });

  it('SIT-04 everyone gets to the ball, at a speed a person can run, without crossing the net', () => {
    for (const { name, take } of all) {
      for (const h of take.hits) {
        const feet = take.feetAt(h.by, h.t);
        const away = Math.hypot(feet.x - h.at.x, feet.z - h.at.z);
        expect(away, `${name} shot ${h.shot}`).toBeLessThan(0.95);
        expect(away, `${name} shot ${h.shot}`).toBeGreaterThan(0.2);
      }
      let fastest = 0;
      let nearest = Infinity;
      let closest = Infinity;
      const dt = 1 / 60;
      for (let t = 0; t + dt < take.length; t += dt) {
        const feet = [0, 1, 2, 3].map((p) => take.feetAt(p, t));
        feet.forEach((a, p) => {
          const b = take.feetAt(p, t + dt);
          fastest = Math.max(fastest, Math.hypot(b.x - a.x, b.z - a.z) / dt);
          nearest = Math.min(nearest, a.z * endOf(p));
        });
        for (const [a, b] of [
          [0, 1],
          [2, 3],
        ] as const)
          closest = Math.min(closest, Math.hypot(feet[a]!.x - feet[b]!.x, feet[a]!.z - feet[b]!.z));
      }
      expect(fastest, name).toBeLessThan(4.6);
      expect(nearest, name).toBeGreaterThan(0.4);
      expect(closest, `${name}: partners in each other’s way`).toBeGreaterThan(0.7);
    }
  });

  it('SIT-05 the ball never jumps, and events come in order', () => {
    for (const { name, take } of all) {
      let most = 0;
      let lowest = Infinity;
      for (let t = 0; t + 1 / 120 < take.length; t += 1 / 120) {
        const [a, b] = [take.ballAt(t), take.ballAt(t + 1 / 120)];
        most = Math.max(most, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
        lowest = Math.min(lowest, a.y);
      }
      expect(most, name).toBeLessThan(0.2); // 24 m/s
      expect(lowest, name).toBeGreaterThan(0.03);
      const times = take.events.map((e) => e.t);
      expect(times, name).toEqual([...times].sort((a, b) => a - b));
      for (const h of take.hits) {
        const p = take.ballAt(h.t);
        expect(Math.hypot(p.x - h.at.x, p.y - h.at.y, p.z - h.at.z), name).toBeLessThan(0.02);
      }
    }
  });

  it('SIT-06 what Bob says about the ball is true', () => {
    const above = (name: string) => {
      const { next } = key(find(name));
      return next!.at.y - netHeightAt(next!.at.x);
    };
    // "Deep" and "short" serves and returns.
    expect(Math.abs(key(find('serve/deep')).flight.lands!.z)).toBeGreaterThan(HALF_LENGTH - 1);
    expect(Math.abs(key(find('serve/short')).flight.lands!.z)).toBeLessThan(
      COURT.kitchenDepth + 1.5,
    );
    expect(Math.abs(key(find('serve/deep')).next!.at.z)).toBeGreaterThan(HALF_LENGTH); // pushed back
    expect(Math.abs(key(find('serve/short')).next!.at.z)).toBeLessThan(HALF_LENGTH - 1); // steps in
    // A deep return gives you time to be at the line for their next shot; a short one doesn't.
    const up = find('return/deep');
    expect(up.take.feetAt(0, up.take.hits[3]!.t).z).toBeLessThan(3.2);
    const caught = find('return/short');
    expect(caught.take.feetAt(0, caught.take.hits[2]!.t).z).toBeGreaterThan(4);
    expect(Math.abs(caught.take.hits[2]!.at.z)).toBeLessThan(HALF_LENGTH); // from inside the court
    // The drop: highest on your side, falling over the net, into the kitchen, and low after it.
    const drop = find('third-shot/drop');
    const { flight, hit, next } = key(drop);
    let top = { y: 0, z: 0 };
    for (let t = flight.from; t < flight.to; t += 0.01) {
      const p = drop.take.ballAt(t);
      if (p.y > top.y) top = p;
    }
    expect(top.z).toBeGreaterThan(1);
    expect(inKitchen(flight.lands!.x, flight.lands!.z)).toBe(true);
    expect(hit.at.z).toBeGreaterThan(HALF_LENGTH - 1);
    expect(next!.at.y).toBeLessThan(netHeightAt(0));
    expect(drop.take.feetAt(0, drop.take.hits[3]!.t).z).toBeLessThan(3.2); // "you've made it"
    // Balls that get put away are met above the net, and hit down.
    for (const name of ['third-shot/high-drop', 'reset/hard', 'dink/pop-up', 'lob/short']) {
      expect(above(name), name).toBeGreaterThan(0.2);
      const a = find(name);
      const n = a.choice.key + 1;
      expect(a.take.flights[n]!.top, name).toBeLessThan(a.take.hits[n]!.at.y + 0.02);
    }
    // The reset is struck below the net, and comes off slower than it arrived.
    const reset = key(find('reset/soft'));
    expect(reset.hit.at.y).toBeLessThan(netHeightAt(0));
    expect(reset.hit.speed).toBeLessThan(find('reset/soft').take.hits[0]!.speed * 0.7);
    // Cross-court: a longer way, over a lower part of the net.
    const way = (name: string) => {
      const { hit: h, flight: f } = key(find(name));
      const k = h.at.z / (h.at.z - f.lands!.z);
      return {
        far: Math.hypot(h.at.x - f.lands!.x, h.at.z - f.lands!.z),
        net: netHeightAt(h.at.x + (f.lands!.x - h.at.x) * k),
      };
    };
    expect(way('dink/cross-court').far).toBeGreaterThan(way('dink/straight').far * 1.4);
    expect(way('dink/cross-court').net).toBeLessThan(way('dink/straight').net);
    // Two inches lower in the middle than at the posts.
    expect((COURT.netHeightPost - COURT.netHeightCenter) / 0.0254).toBeCloseTo(2, 5);
    // The speed-up: above the net it goes down, below it there's no way.
    expect(key(find('speed-up/above')).hit.at.y).toBeGreaterThan(netHeightAt(0) + 0.3);
    expect(key(find('speed-up/below')).hit.at.y).toBeLessThan(netHeightAt(0));
    const low = find('speed-up/below');
    for (let t = low.take.flights[0]!.to - 0.28; t < low.take.hits[1]!.t; t += 0.01)
      expect(low.take.ballAt(t).y).toBeLessThan(netHeightAt(0));
    // The lob: out of reach of whoever's at the net, and they end up at the baseline.
    const lob = find('lob/deep');
    let over = Infinity;
    for (let t = lob.take.flights[1]!.from; t < lob.take.flights[1]!.to; t += 0.01) {
      const p = lob.take.ballAt(t);
      if (p.z < -2 && p.z > -3.2) over = Math.min(over, p.y);
    }
    expect(over).toBeGreaterThan(3);
    expect(Math.abs(key(lob).next!.at.z)).toBeGreaterThan(HALF_LENGTH - 1);
    // The wild smash crosses the baseline in the air.
    expect(Math.abs(key(find('smash/too-hard')).flight.lands!.z)).toBeGreaterThan(HALF_LENGTH);
  });
});
