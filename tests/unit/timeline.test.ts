import { describe, expect, it } from 'vitest';
import { playOut } from '../../src/sim/situation';
import { SITUATIONS } from '../../src/teach/situations';
import { Timeline } from '../../src/teach/timeline';
import { VIEWS, viewPose } from '../../src/teach/views';
import { bobSays, factsOf, nameOf, overNet } from '../../src/teach/words';

const s = SITUATIONS[2]!;
const c = s.choices[0]!;
const take = playOut(s.start, c);

describe('playing a situation', () => {
  it('TIM-01 plays to the end at the speed asked, reporting each event once', () => {
    for (const speed of [0.25, 1]) {
      const line = new Timeline(take);
      line.speed = speed;
      line.toggle();
      let seconds = 0;
      const heard = [];
      while (line.playing) {
        heard.push(...line.advance(1 / 60));
        seconds += 1 / 60;
      }
      expect(heard).toEqual(take.events);
      expect(seconds).toBeCloseTo(take.length / speed, 0);
      expect(line.ended).toBe(true);
      line.toggle(); // again, from the start
      expect(line.t).toBe(0);
      expect(line.playing).toBe(true);
    }
  });

  it('TIM-02 steps from shot to shot both ways, and stops at the ends', () => {
    const line = new Timeline(take);
    const seen = [line.shot];
    for (let i = 0; i < take.hits.length + 2; i++) {
      line.jump(1);
      seen.push(line.shot);
    }
    expect(seen).toEqual([-1, 0, 1, 2, 3, 3, 3]);
    expect(line.t).toBe(take.length);
    line.jump(-1);
    expect(line.t).toBe(take.hits[3]!.t);
    for (let i = 0; i < 9; i++) line.jump(-1);
    expect(line.t).toBe(0);
  });

  it('TIM-03 can stop at each shot, exactly, and carry on', () => {
    const line = new Timeline(take);
    line.stopAtShots = true;
    for (const h of take.hits) {
      line.toggle();
      while (line.playing) line.advance(1 / 60);
      expect(line.t).toBe(h.t);
      expect(line.shot).toBe(h.shot);
    }
    line.toggle();
    while (line.playing) line.advance(1 / 60);
    expect(line.ended).toBe(true);
  });

  it('TIM-04 dragging the time pauses it, and can’t leave the take', () => {
    const line = new Timeline(take);
    line.toggle();
    line.seek(2);
    expect([line.t, line.playing]).toEqual([2, false]);
    line.seek(99);
    expect(line.t).toBe(take.length);
    line.seek(-1);
    expect(line.t).toBe(0);
    expect(line.advance(1)).toEqual([]); // paused
  });

  it('TIM-05 won’t go past where it’s held, by playing or by hand, until it’s let go', () => {
    const line = new Timeline(take);
    line.holdAt = 2;
    line.toggle();
    while (line.playing) line.advance(1 / 60);
    expect([line.t, line.held, line.ended]).toEqual([2, true, false]);
    line.seek(3);
    expect(line.t).toBe(2);
    for (let i = 0; i < 9; i++) line.jump(1);
    expect(line.t).toBe(2);
    line.toggle(); // watch it again
    expect([line.t, line.playing]).toEqual([0, true]);
    line.seek(2);
    line.holdAt = null;
    line.toggle();
    while (line.playing) line.advance(1 / 60);
    expect(line.ended).toBe(true);
    line.holdAt = 2;
    line.load(take);
    expect(line.holdAt).toBeNull();
  });

  it('WRD-01 Bob asks the question, speaks on each shot, and ends with the lesson', () => {
    expect(bobSays(s, c, -1, false)).toBe(s.question);
    expect(bobSays(s, c, 1, false)).toBe(c.shots[1]!.note);
    expect(bobSays(s, c, 3, true)).toBe(c.lesson);
  });

  it('WRD-02 numbers are in feet, inches and miles an hour', () => {
    const flight = { shot: 0, from: 0, to: 1, overNet: 0.3302, top: 1.8288, lands: null };
    const hit = { ...take.hits[0]!, speed: 10 };
    expect(factsOf(hit, flight)).toEqual([
      { name: 'Speed', value: '22 mph' },
      { name: 'Over the net', value: '1 ft 1 in' },
      { name: 'Highest', value: '6 ft' },
    ]);
    expect(overNet({ ...flight, overNet: -0.1 })).toBe('Into the net');
    expect(overNet({ ...flight, overNet: 0.1 })).toBe('4 in over');
    expect(overNet({ ...flight, overNet: null })).toBeNull();
    expect([0, 1, 2, 3].map((p) => nameOf(p, 0))).toEqual([
      'You',
      'Partner',
      'Opponent',
      'Opponent',
    ]);
  });

  it('VEW-01 each view looks at the court from above the floor, and yours is behind you', () => {
    const you = { x: 1.5, z: 7 };
    for (const { id } of VIEWS) {
      const { pos, look, fov } = viewPose(id, you);
      expect(pos.y, id).toBeGreaterThan(1.5);
      expect(Math.abs(look.x) + Math.abs(look.z), id).toBeLessThan(5);
      expect(fov, id).toBeLessThan(70);
    }
    expect(viewPose('you', you).pos.z).toBeGreaterThan(you.z + 1);
  });
});
