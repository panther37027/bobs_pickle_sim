/**
 * A lesson on the page: what Bob says, the answers to pick from, and the way on. It shows what it's
 * told and reports what's pressed; main.ts does the rest. Nothing here hints at a verdict until an
 * answer has been explained.
 */
import { cssColor } from '../render/color';
import type { LessonRun } from '../teach/lesson';
import { lessonAfter } from '../teach/lesson';
import { VERDICT_COLORS } from '../teach/paths';
import { canPlay } from '../teach/practice';
import { type Answer, LESSONS, type Question } from '../teach/questions';
import { VERDICTS } from '../teach/words';
import { h } from './dom';
import { LEARN_LINK, lessonLink, playLink } from './links';

export interface LessonActions {
  toggle(): void;
  pick(answer: Answer): void;
  /** On to the lesson's next question. */
  next(): void;
}

const show = (el: HTMLElement, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};

export class LessonPanel {
  private readonly title = h('h1', { tabindex: -1 });
  private readonly part = h('p', { class: 'part' });
  private readonly label = h('strong', { class: 'shot' });
  private readonly words = h('p', { class: 'words', 'aria-live': 'polite' });
  private readonly answers = h('div', { class: 'answers', role: 'group', 'aria-label': 'Answers' });
  private readonly play: HTMLElement;
  private readonly next: HTMLElement;
  private readonly onward = h('a', { class: 'onward' });
  private readonly card: HTMLElement;
  private buttons: { answer: Answer; el: HTMLElement; verdict: HTMLElement }[] = [];
  private slip: HTMLElement | null = null;
  private asking: Question | null = null;

  constructor(
    host: HTMLElement,
    private readonly act: LessonActions,
  ) {
    this.play = h('button', { type: 'button', class: 'again', onclick: () => act.toggle() });
    this.next = h(
      'button',
      { type: 'button', class: 'onward', onclick: () => act.next() },
      'Next question',
    );
    this.card = h(
      'section',
      { id: 'lesson', 'aria-label': 'Bob says' },
      h('div', { class: 'head' }, h('span', { class: 'who' }, 'Bob'), this.label),
      this.words,
      this.answers,
      h('div', { class: 'ways' }, this.play, this.next, this.onward),
    );
    host.append(
      h(
        'header',
        { id: 'lesson-title' },
        h('a', { class: 'back', href: LEARN_LINK }, '‹ Lessons'),
        this.title,
        this.part,
      ),
      this.card,
    );
  }

  /** The part of the window the court should be in, pixels. */
  get clear(): { top: number; bottom: number } {
    return { top: 0, bottom: this.card.getBoundingClientRect().top };
  }

  /** A lesson has been opened. */
  open(run: LessonRun): void {
    this.asking = null;
    this.now(run);
    const n = LESSONS.indexOf(run.lesson) + 1;
    show(this.title, `${n}. ${run.lesson.situation.title}`);
    const after = lessonAfter(run.lesson);
    // Once they've chosen, they can play the shot themselves, where a lesson has that.
    const yours = canPlay(run.lesson);
    show(this.onward, yours ? 'Play it yourself' : after ? 'Next lesson' : 'All lessons');
    this.onward.setAttribute(
      'href',
      yours ? playLink(run.lesson) : after ? lessonLink(after) : LEARN_LINK,
    );
    this.title.focus();
  }

  /** What's true at this moment. */
  now(run: LessonRun): void {
    const { question, step, timeline, answer } = run;
    if (question !== this.asking) this.ask(run);
    const shot = answer?.choice.shots[timeline.shot];
    const slipping = answer !== null && answer === run.slip;
    show(
      this.label,
      step === 'watch'
        ? 'Watch'
        : step === 'frozen'
          ? 'Your turn'
          : timeline.ended
            ? slipping
              ? answer.text
              : VERDICTS[answer!.choice.verdict]
            : timeline.shot < answer!.choice.key
              ? slipping
                ? answer.text
                : 'Your choice'
              : shot!.label,
    );
    show(this.words, run.says);
    this.answers.classList.toggle('waiting', step === 'watch');
    for (const { answer: a, el, verdict } of this.buttons) {
      el.setAttribute('aria-pressed', String(a === answer));
      el.setAttribute('aria-disabled', String(step === 'picked'));
      const known = run.tried(a);
      show(verdict, known ? VERDICTS[a.choice.verdict] : '');
      if (known) el.style.setProperty('--verdict', cssColor(VERDICT_COLORS[a.choice.verdict]));
    }
    // Its place is kept where it would make the card taller, so the court doesn't move.
    this.slip?.classList.toggle('waiting', !run.question.answers.some((a) => run.tried(a)));
    this.slip?.setAttribute('aria-pressed', String(slipping));
    this.slip?.setAttribute('aria-disabled', String(step === 'picked'));
    show(
      this.play,
      timeline.playing
        ? '❚❚ Pause'
        : timeline.ended || timeline.held
          ? '↻ Watch again'
          : timeline.t === 0 && !answer
            ? '▶ Start'
            : '▶ Play',
    );
    this.play.classList.toggle('main', step === 'watch');
    const last = run.index === run.lesson.questions.length - 1;
    this.next.hidden = step !== 'explained' || last;
    this.onward.hidden = step !== 'explained' || !last;
  }

  /** A new question: its answers, without their verdicts. */
  private ask(run: LessonRun): void {
    this.asking = run.question;
    const { questions } = run.lesson;
    show(this.part, questions.length > 1 ? `Question ${run.index + 1} of ${questions.length}` : '');
    this.buttons = run.question.answers.map((answer) => {
      const verdict = h('small');
      const el = h(
        'button',
        { type: 'button', onclick: () => this.act.pick(answer) },
        h('span', {}, answer.text),
        verdict,
      );
      return { answer, el, verdict };
    });
    const { slip } = run;
    this.slip =
      slip &&
      h(
        'button',
        { type: 'button', class: 'slip waiting', onclick: () => this.act.pick(slip) },
        slip.text,
      );
    this.answers.replaceChildren(
      ...this.buttons.map((b) => b.el),
      ...(this.slip ? [this.slip] : []),
    );
  }
}
