/**
 * A student playing the shot: the same ball comes five times. They aim, and press a shot in time;
 * the other side answers, and Bob gives one tip that's true of what just happened. Pure logic, so it
 * can be tested.
 */
import {
  COURT,
  HALF_LENGTH,
  HALF_WIDTH,
  callServe,
  courtHalfAt,
  inKitchen,
  netHeightAt,
} from '../sim/court';
import { gradeFor } from '../sim/game';
import { clamp } from '../sim/num';
import { type Answered, respond } from '../sim/respond';
import type { ShotType, TimingGrade } from '../sim/shots';
import {
  type Choice,
  type PlannedShot,
  type Spot,
  type Take,
  type TakeEvent,
  playOut,
} from '../sim/situation';
import type { Freeze } from './lesson';
import { LESSONS, type Lesson } from './questions';
import { Timeline } from './timeline';
import { overNet } from './words';

export const BALLS = 5;
/** This many good ones out of them is well played. */
export const ENOUGH = 3;
/** The ball comes slowed down, so there's time to aim and press. */
const COMING_SPEED = 0.5;
/** A serve only has the fall from hand to paddle to be timed in, so that's slower still. */
const FALLING_SPEED = 0.25;
const REPLAY_SPEED = 0.25;
/** A replay starts this long before the hit, seconds. */
const REPLAY_FROM = 0.5;
/** A swing needs this long to get to the ball, seconds. */
const LAST_MOMENT = 0.03;
/** How near the lines and the net they can aim, m. */
const MARGIN = 0.3;
const NEAREST = 0.6;

/** A serve this near the baseline is deep: the back third of the service court, m. */
export const DEEP_SERVE = (HALF_LENGTH - COURT.kitchenDepth) / 3;

export type Shot = 'dink' | 'drop' | 'drive' | 'lob' | 'serve' | 'high serve';
type Taught = 'dink' | 'drop' | 'serve';

/** The lessons that can be played so far, and the shot each one is for. */
const PLAYABLE: Readonly<Record<string, Taught>> = {
  serve: 'serve',
  'third-shot': 'drop',
  dink: 'dink',
};
/** Where a serve lands is up to the aim, so there are only two ways to hit it. */
const TYPES: Readonly<Record<Shot, ShotType>> = {
  dink: 'dink',
  drop: 'drop',
  drive: 'drive',
  lob: 'lob',
  serve: 'serveDeep',
  'high serve': 'serveLob',
};
export const canPlay = (lesson: Lesson): boolean => lesson.situation.id in PLAYABLE;
export const PLAY_LESSONS: readonly Lesson[] = LESSONS.filter(canPlay);

/**
 * Before the ball; on its way, too soon to hit; bounced (or let go, to serve), and there to be hit; hit or missed, and
 * playing out; and over, with Bob's tip.
 */
export type PracticeStep = 'ready' | 'coming' | 'now' | 'away' | 'over';

/** One ball they've played. */
export interface Played extends Answered {
  shot: Shot;
  /** The shot the lesson is for. */
  taught: Taught;
  grade: TimingGrade;
  aimed: Spot;
}

export class Practice {
  readonly timeline: Timeline;
  /** The shot this lesson is for. */
  readonly taught: Taught;
  /** What they can hit, in the order to show them. */
  readonly shots: readonly Shot[];
  /** Bob's own way of playing this ball. */
  readonly bob: { choice: Choice; take: Take };
  /** What's been played with this ball, or null. */
  played: Played | null = null;
  /** How each ball so far went. */
  results: boolean[] = [];
  aim: Spot;
  take: Take;
  /** When the ball gets to them. */
  readonly hitAt: number;
  /** When it bounces, or is let go to serve: from here on it can be hit. */
  readonly opens: number;
  private readonly missed: { choice: Choice; take: Take };
  private started = false;
  private over = false;

  constructor(
    readonly lesson: Lesson,
    /** Settles the luck of every shot. */
    private seed: number,
  ) {
    const s = lesson.situation;
    this.taught = PLAYABLE[s.id]!;
    this.shots = this.serving ? ['serve', 'high serve'] : [this.taught, 'drive', 'lob'];
    // A serve starts in the middle of the box: finding the depth is up to them.
    this.aim = this.serving ? { x: -1.5, z: -4.4 } : { x: 0, z: -1.4 };
    const choice = lesson.questions[0]!.answers.find((a) => a.choice.verdict === 'best')!.choice;
    const take = playOut(s.start, choice);
    this.bob = { choice, take };
    this.hitAt = take.hits[choice.key]!.t;
    this.opens = this.serving
      ? take.dropped
      : take.events.filter((e) => e.type === 'bounce' && e.t < this.hitAt).at(-1)!.t;

    // Until they hit it, it's a ball that gets past them: everything's the same up to then.
    const shots = this.serving
      ? [{ ...choice.shots[0]!, launch: FALLING }]
      : choice.shots.slice(0, choice.key);
    const moves = choice.moves?.filter((m) => m.after < choice.key) ?? [];
    const alone: Choice = { ...choice, id: 'missed', verdict: 'avoid', shots, moves };
    const past = playOut(s.start, alone);
    this.missed = {
      choice: alone,
      take: {
        ...past,
        // A serve that's missed isn't heard or drawn as a shot: it only falls.
        ...(this.serving && {
          flights: [],
          events: past.events.filter((e) => e.type !== 'hit'),
        }),
        feetAt: (p, t) =>
          p === s.focus ? take.feetAt(p, Math.min(t, this.hitAt)) : past.feetAt(p, t),
      },
    };
    this.take = this.missed.take;
    this.timeline = new Timeline(this.take);
  }

  /** It's their serve: hit from the hand, with nothing coming to them. */
  get serving(): boolean {
    return this.taught === 'serve';
  }
  /** Where they stand to hit it. */
  get takeFrom(): Spot {
    return this.bob.take.feetAt(this.lesson.situation.focus, this.hitAt);
  }
  get choice(): Choice {
    return this.played?.choice ?? this.missed.choice;
  }
  get step(): PracticeStep {
    if (this.over) return 'over';
    if (!this.started) return 'ready';
    const { t } = this.timeline;
    if (this.played || t > this.hitAt - LAST_MOMENT) return 'away';
    return t < this.opens ? 'coming' : 'now';
  }
  /** For filming: their swing starts when they press, and not before. */
  get freeze(): Freeze {
    return { shot: this.bob.choice.key, t: this.played ? this.pressedAt : Infinity };
  }
  private pressedAt = 0;

  /** Which ball this is, from 1. */
  get ball(): number {
    return this.results.length + (this.over ? 0 : 1);
  }
  get good(): number {
    return this.results.filter(Boolean).length;
  }
  get finished(): boolean {
    return this.over && this.results.length === BALLS;
  }

  /** Where to send it, kept on their side of the net and inside the lines; a serve, in its box. */
  aimAt({ x, z }: Spot): boolean {
    if (this.step === 'away') return false;
    const wide = HALF_WIDTH - MARGIN;
    const nearest = this.serving ? COURT.kitchenDepth + MARGIN : NEAREST;
    this.aim = {
      x: clamp(x, -wide, this.serving ? -MARGIN : wide),
      z: clamp(z, -(HALF_LENGTH - MARGIN), -nearest),
    };
    return true;
  }

  /** Send the first ball, or the next, or start five more. */
  send(): boolean {
    if (this.step !== 'ready' && this.step !== 'over') return false;
    if (this.finished) this.results = [];
    this.played = null;
    this.over = false;
    this.started = true;
    this.take = this.missed.take;
    this.timeline.load(this.take);
    this.timeline.speed = this.serving ? 1 : COMING_SPEED;
    this.timeline.toggle();
    return true;
  }

  /** Swing, with one of this lesson's shots. Nothing happens unless it's there to be hit: see PracticeStep. */
  hit(shot: Shot): boolean {
    if (this.step !== 'now' || !this.timeline.playing) return false;
    const { choice } = this.bob;
    const { focus, start } = this.lesson.situation;
    this.pressedAt = this.timeline.t;
    const grade = gradeFor(this.hitAt - this.pressedAt);
    const bobs = choice.shots[choice.key]!;
    const theirs: PlannedShot = {
      by: focus,
      type: TYPES[shot],
      label: `Your ${shot}`,
      to: this.aim,
      meet: bobs.meet,
      timed: { grade, seed: this.seed++ },
      note: TIMING[grade],
    };
    const answered = respond(start, {
      ...choice,
      id: 'yours',
      shots: [...choice.shots.slice(0, choice.key), theirs],
      moves: this.movesAfter(shot),
    });
    const { taught } = this;
    const played: Played = { ...answered, shot, taught, grade, aimed: this.aim };
    played.choice = { ...played.choice, verdict: verdictOn(played), lesson: tipFor(played) };
    this.played = played;
    this.take = played.take;
    this.timeline.swap(this.take);
    this.timeline.speed = COMING_SPEED;
    return true;
  }

  /** You and your partner follow a shot as they do when Bob shows it: a drop in, a drive less so. */
  private movesAfter(shot: Shot): Choice['moves'] & object {
    const { choice } = this.bob;
    const shown = this.lesson.questions[0]!.answers.map((a) => a.choice);
    const same = [choice, ...shown].find((c) => c.shots[c.key]!.type === TYPES[shot]) ?? choice;
    return same.moves?.filter((m) => m.after <= same.key) ?? [];
  }

  /** `dt` real seconds go by. Returns what happened in them. */
  advance(dt: number): readonly TakeEvent[] {
    const { timeline } = this;
    // Slow down just as the ball's let go, however long it is between pictures.
    const before =
      this.serving && this.step === 'coming'
        ? Math.min(dt, (this.opens - timeline.t) / timeline.speed)
        : dt;
    let events = timeline.advance(before);
    if (this.serving && timeline.playing && this.step === 'now') {
      timeline.speed = FALLING_SPEED;
      if (before < dt) events = [...events, ...timeline.advance(dt - before)];
    }
    if (!this.over && this.started) {
      // Once it's on its way there's nothing left to time.
      if (timeline.t > this.hitAt) timeline.speed = 1;
      if (timeline.ended) {
        this.over = true;
        this.results.push(this.played !== null && isGood(this.played));
      }
    }
    return events;
  }

  /** See that one again, slowly. */
  replay(): void {
    if (this.step !== 'over') return;
    this.timeline.seek(this.hitAt - REPLAY_FROM);
    this.timeline.speed = REPLAY_SPEED;
    this.timeline.toggle();
  }

  /** What Bob says now. */
  get says(): string {
    const { played, timeline, serving } = this;
    switch (this.step) {
      case 'ready':
        if (serving)
          return 'Tap the box diagonally across from you to aim. You’ll drop the ball, slowly: press just after you let go.';
        return 'Tap their court to aim. The ball comes slowly: let it bounce, then press your shot just before it reaches you.';
      case 'coming':
        return serving ? 'Ready? Press just after you let go.' : 'Here it comes. Let it bounce.';
      case 'now':
        return 'Now!';
      case 'away':
        if (!played) return serving ? 'You missed it.' : 'It’s gone by.';
        return played.choice.shots[Math.max(played.choice.key, timeline.shot)]!.note;
      case 'over':
        return played?.choice.lesson ?? (serving ? DROPPED : MISSED);
    }
  }
}

const MISSED = 'It got past you. Let it bounce, then press a shot before it reaches you.';
const DROPPED = 'The ball fell past your paddle. Press a serve just after you let go of it.';
/** Just carries on falling, as fast as it was when it got to the paddle. */
const FALLING = { speed: 2.54, angle: -90 };
const TIMING: Readonly<Record<TimingGrade, string>> = {
  perfect: 'Right on time.',
  good: 'Good timing.',
  early: 'A little early.',
  late: 'A little late.',
};

const landsInKitchen = ({ lands }: Played): boolean =>
  lands !== null && inKitchen(lands.x, lands.z);
const isOut = ({ choice }: Played): boolean => choice.ending === 'net' || choice.ending === 'out';
/** How far short of their baseline it lands, m. */
const shortBy = ({ lands }: Played): number => HALF_LENGTH - Math.abs(lands?.z ?? 0);
/**
 * A good dink or drop lands in their kitchen, and they can't attack it. A good serve is in, and deep,
 * low or high.
 */
export const isGood = (p: Played): boolean => {
  if (isOut(p)) return false;
  if (p.taught === 'serve') return shortBy(p) <= DEEP_SERVE;
  return p.shot === p.taught && !p.attacked && landsInKitchen(p);
};

const verdictOn = (p: Played): Choice['verdict'] => {
  if (isGood(p)) return 'best';
  return p.attacked || isOut(p) ? 'avoid' : 'sometimes';
};

const FOOT = 0.3048;
function serveTip(p: Played): string {
  const { grade, aimed, take, choice, lands } = p;
  const timing =
    grade === 'early'
      ? 'You pressed early: let the ball fall a little first.'
      : grade === 'late'
        ? 'You pressed late: go a little sooner after you let go.'
        : null;
  if (choice.ending === 'net') return `Into the net. ${timing ?? 'Try a high serve.'}`;
  if (choice.ending === 'out') {
    const { at } = take.hits[0]!;
    const [what, aim] = {
      long: ['It went past the baseline.', 'Aim a little shorter.'],
      wide: ['It went past the sideline.', 'Aim further inside it.'],
      short: ['A serve has to land beyond the kitchen line.', 'Aim deeper.'],
      wrongSide: [
        'It has to land in the box diagonally across from you.',
        'Aim further from the centre line.',
      ],
      in: ['', ''],
    }[callServe('near', courtHalfAt('near', at.x), lands!.x, lands!.z)];
    return `Out. ${what} ${timing ?? aim}`;
  }
  // Rounded so that only a good one is ever said to be within 5 ft.
  const feet = Math[isGood(p) ? 'round' : 'ceil'](shortBy(p) / FOOT);
  const where = feet ? `${feet} ft from the baseline` : 'right by the baseline';
  const answer = take.hits[1];
  const inside = answer && Math.abs(take.feetAt(answer.by, answer.t).z) < HALF_LENGTH;
  if (isGood(p)) {
    const then = !answer
      ? ', and they couldn’t get to it'
      : inside
        ? ''
        : ', so they had to hit it from behind the baseline';
    return `Good serve: it landed ${where}${then}.${timing ? ` ${timing}` : ''}`;
  }
  const then = inside ? ', so they could hit it from inside the court' : '';
  // They aimed deep enough: it was the timing, if anything.
  const tip = HALF_LENGTH - Math.abs(aimed.z) < DEEP_SERVE - 0.3 ? timing : null;
  return `It’s in, but it landed ${where}${then}. ${tip ?? 'Aim deeper, to keep them back.'}`;
}

/** One thing to take away, true of this very shot. */
export function tipFor(p: Played): string {
  const { shot, taught, grade, aimed, attacked, take, choice } = p;
  if (taught === 'serve') return serveTip(p);
  const off = grade === 'early' || grade === 'late';
  const timing =
    grade === 'early'
      ? 'You pressed early: wait a little longer after the bounce.'
      : 'You pressed late: go a little sooner after the bounce.';
  if (isGood(p)) {
    const flight = take.flights[1]!;
    const over = flight.overNet! < 0.04 ? 'just' : overNet(flight)!.replace(' over', '');
    return `Good ${taught}: ${over} over the net and into their kitchen, where they can’t attack it.${off ? ` ${timing}` : ''}`;
  }
  const { at } = take.hits[1]!;
  const low = at.y < netHeightAt(at.x);
  if (choice.ending === 'net')
    return shot === 'drive' && low && taught === 'dink'
      ? 'Into the net. This ball is below the top of it, so there’s no room to hit hard. Practise the dink.'
      : `Into the net. ${off ? timing : 'Aim a little deeper.'}`;
  if (choice.ending === 'out') return `Out. ${off ? timing : 'Aim further inside the lines.'}`;
  if (shot === 'drive') {
    if (attacked) return `They met it above the net and hit it down. Practise the ${taught}.`;
    if (choice.ending === 'winner')
      return `It got past them this time, but players at the net can block a drive. Practise the ${taught}.`;
    return taught === 'drop'
      ? 'They got it back, and you’re still deep in your court. A drop buys you time to get to the net.'
      : 'It came off this time, but a ball this low is hard to drive. Practise the dink.';
  }
  if (shot === 'lob')
    return attacked
      ? `It wasn’t high and deep enough, so they hit it down. Practise the ${taught}.`
      : `They couldn’t hit it down. A lob can surprise them, but here, practise the ${taught}.`;
  if (landsInKitchen(p))
    return `It was high enough for them to hit down. ${off ? timing : 'Aim a little deeper.'}`;
  const where = attacked
    ? 'It was too long for their kitchen, and high enough for them to hit down.'
    : 'It was too long for their kitchen.';
  if (Math.abs(aimed.z) > COURT.kitchenDepth) return `${where} Aim inside the kitchen.`;
  return `${where} ${off ? timing : 'Aim a little shorter.'}`;
}
