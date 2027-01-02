/** Playing, pausing and moving about in a take. Pure logic, so it can be tested. */
import { clamp } from '../sim/num';
import type { Take, TakeEvent } from '../sim/situation';

/** Films have this many pictures a second; the moments between are blended. */
export const FILM_RATE = 60;
export const SPEEDS = [0.25, 0.5, 1] as const;
/** Anything closer than this to a shot counts as being at it, seconds. */
const NEAR = 0.02;

export class Timeline {
  t = 0;
  playing = false;
  speed = 1;
  /** Stop by itself each time the ball is struck. */
  stopAtShots = false;
  /** Don't go past this moment; null for no limit. */
  holdAt: number | null = null;

  constructor(private take: Take) {}

  /** A new take, from the start. */
  load(take: Take): void {
    this.take = take;
    this.t = 0;
    this.playing = false;
    this.holdAt = null;
  }

  /** The rest turns out differently, from this moment on. Carries on playing. */
  swap(take: Take): void {
    this.take = take;
  }

  get length(): number {
    return this.take.length;
  }
  get ended(): boolean {
    return this.t >= this.take.length - 1e-6;
  }

  /** Stopped where it's been told to. */
  get held(): boolean {
    return this.holdAt !== null && this.t >= this.holdAt - 1e-6;
  }
  /** As far as it can go for now. */
  private get last(): number {
    return Math.min(this.holdAt ?? Infinity, this.take.length);
  }

  /** Play or pause; from the end, or where it's held, play again. */
  toggle(): void {
    if (!this.playing && (this.ended || this.held)) this.t = 0;
    this.playing = !this.playing;
  }

  /** Move to a moment, and stay there. */
  seek(t: number): void {
    this.playing = false;
    this.t = clamp(t, 0, this.last);
  }

  /** To the shot before or after this moment (or the start, or the end). */
  jump(way: 1 | -1): void {
    const stops = [0, ...this.take.hits.map((h) => h.t), this.take.length];
    this.seek(
      way > 0
        ? (stops.find((s) => s > this.t + NEAR) ?? this.take.length)
        : (stops.reverse().find((s) => s < this.t - NEAR) ?? 0),
    );
  }

  /** The number of the last shot struck, or -1 before the first. */
  get shot(): number {
    return this.take.hits.reduce((n, h) => (h.t <= this.t + 1e-6 ? h.shot : n), -1);
  }

  /** `dt` real seconds go by. Returns what happened in them. */
  advance(dt: number): readonly TakeEvent[] {
    if (!this.playing) return [];
    const from = this.t;
    let to = from + dt * this.speed;
    if (to > this.last - 1e-6) to = this.last; // exactly there
    if (this.stopAtShots) {
      const hit = this.take.hits.find((h) => h.t > from && h.t <= to + 1e-6);
      if (hit) {
        to = hit.t;
        this.playing = false;
      }
    }
    this.t = to;
    if (this.ended || this.held) this.playing = false;
    return this.take.events.filter((e) => e.t > from && e.t <= to);
  }
}
