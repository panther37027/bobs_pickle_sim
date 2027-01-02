/**
 * A student going through a lesson: watch, and it freezes before your shot; pick an answer; see how
 * it turns out, and why. Then try another answer, or go on. Pure logic, so it can be tested.
 */
import { type Choice, type Situation, type Take, type TakeEvent, playOut } from '../sim/situation';
import { type Answer, LESSONS, type Lesson, type Question } from './questions';
import { FILM_RATE, Timeline } from './timeline';

/** Play stops this long before you hit the ball, seconds: late enough to see what's coming. */
const BEFORE_HIT = 0.35;

/** Where a question stops: nobody can tell from your swing, which doesn't begin until then. */
export interface Freeze {
  t: number;
  /** The shot the question is about. */
  shot: number;
}

/** A serve stops before the ball is let go: there's no stopping once it's falling. */
export function freezeOf(take: Take, shot: number): Freeze {
  const t = shot === 0 ? take.dropped : take.hits[shot]!.t - BEFORE_HIT;
  // Right on a picture, so none of the next one, where the swing begins, shows through.
  return { shot, t: Math.floor(t * FILM_RATE) / FILM_RATE };
}

/** Watching up to the freeze; frozen, with the question; their answer playing out; and why. */
export type Step = 'watch' | 'frozen' | 'picked' | 'explained';

export class LessonRun {
  readonly timeline: Timeline;
  /** Which of the lesson's questions this is. */
  index = 0;
  /** What they picked, or null until they do. */
  answer: Answer | null = null;
  take: Take;
  freeze: Freeze;
  private readonly explained = new Set<Answer>();
  private readonly slips = new Map<Question, Answer>();

  constructor(
    readonly lesson: Lesson,
    /** Works out a take, or finds it if it has been before. */
    private readonly takeOf: (s: Situation, c: Choice) => Take = (s, c) => playOut(s.start, c),
  ) {
    [this.take, this.freeze] = this.opening();
    this.timeline = new Timeline(this.take);
    this.timeline.holdAt = this.freeze.t;
  }

  get question(): Question {
    return this.lesson.questions[this.index]!;
  }
  get step(): Step {
    if (!this.answer) return this.timeline.held ? 'frozen' : 'watch';
    return this.explained.has(this.answer) ? 'explained' : 'picked';
  }
  /** Every question has had an answer explained: the lesson gets its tick. */
  get done(): boolean {
    return this.lesson.questions.every((q) => q.answers.some((a) => this.explained.has(a)));
  }
  /** What can go wrong, to play like an answer. It isn't one: it can't earn the tick. */
  get slip(): Answer | null {
    const { question, slips } = this;
    if (question.slip && !slips.has(question))
      slips.set(question, { text: 'What can go wrong', choice: question.slip });
    return slips.get(question) ?? null;
  }
  /** Whether they've seen how this answer turns out. */
  tried(answer: Answer): boolean {
    return this.explained.has(answer);
  }

  /** What Bob says now. Nothing about the answers until one is picked. */
  get says(): string {
    const { question, answer, timeline } = this;
    if (!answer) return timeline.held ? question.ask : question.scene;
    const { choice } = answer;
    if (timeline.ended) return choice.lesson;
    return timeline.shot < choice.key ? question.scene : choice.shots[timeline.shot]!.note;
  }

  /** `dt` real seconds go by. Returns what happened in them. */
  advance(dt: number): readonly TakeEvent[] {
    const events = this.timeline.advance(dt);
    this.settle();
    return events;
  }
  /** Move to a moment: no further than the freeze until they've picked. */
  seek(t: number): void {
    this.timeline.seek(t);
    this.settle();
  }

  /**
   * Pick an answer, or another one once the last has been explained. It plays on from the freeze.
   * The slip can be picked too, but only after an answer.
   */
  pick(answer: Answer): boolean {
    if (this.step !== 'frozen' && this.step !== 'explained') return false;
    const isSlip = answer === this.slip && this.step === 'explained';
    if (!isSlip && !this.question.answers.includes(answer)) return false;
    this.answer = answer;
    this.take = this.takeOf(this.lesson.situation, answer.choice);
    this.timeline.load(this.take);
    this.timeline.seek(this.freeze.t);
    this.timeline.toggle();
    return true;
  }

  /** On to the lesson's next question, once this one is explained; false if that was the last. */
  next(): boolean {
    if (this.step !== 'explained' || this.index + 1 >= this.lesson.questions.length) return false;
    this.index++;
    this.answer = null;
    [this.take, this.freeze] = this.opening();
    this.timeline.load(this.take);
    this.timeline.holdAt = this.freeze.t;
    return true;
  }

  /** The way in to this question. It's the same for every answer, so any of them will do. */
  private opening(): [Take, Freeze] {
    const { choice } = this.question.answers[0]!;
    const take = this.takeOf(this.lesson.situation, choice);
    return [take, freezeOf(take, choice.key)];
  }
  private settle(): void {
    if (this.answer && this.timeline.ended) this.explained.add(this.answer);
  }
}

/** The lesson after this one, or null after the last. */
export const lessonAfter = (lesson: Lesson): Lesson | null =>
  LESSONS[LESSONS.indexOf(lesson) + 1] ?? null;
