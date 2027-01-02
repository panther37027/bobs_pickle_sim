/**
 * Playing the shot, on the page: what Bob says, the shots to hit, and the score. It shows what it's
 * told and reports what's pressed; main.ts does the rest.
 */
import { VERDICT_COLORS } from '../teach/paths';
import { cssColor } from '../render/color';
import { lessonAfter } from '../teach/lesson';
import { BALLS, ENOUGH, type Practice, type Shot } from '../teach/practice';
import { h } from './dom';
import { LEARN_LINK, lessonLink } from './links';

export interface PracticeActions {
  /** The next ball, or carry on with this one. */
  send(): void;
  hit(shot: Shot): void;
  replay(): void;
}

const show = (el: HTMLElement, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};

export class PracticePanel {
  private readonly back = h('a', { class: 'back' }, '‹ Lesson');
  private readonly title = h('h1', { tabindex: -1 });
  private readonly ball = h('p', { class: 'ball' });
  private readonly label = h('strong', { class: 'shot' });
  private readonly score = h('span', { class: 'score' });
  private readonly words = h('p', { class: 'words', 'aria-live': 'polite' });
  private readonly shots = h('div', { class: 'answers', role: 'group', 'aria-label': 'Shots' });
  private readonly send: HTMLElement;
  private readonly again: HTMLElement;
  private readonly onward = h('a', { class: 'onward' });
  private readonly card: HTMLElement;

  constructor(
    host: HTMLElement,
    private readonly act: PracticeActions,
  ) {
    this.send = h('button', { type: 'button', class: 'main', onclick: () => act.send() });
    this.again = h('button', { type: 'button', onclick: () => act.replay() }, '↻ Replay');
    this.card = h(
      'section',
      { id: 'practice', 'aria-label': 'Bob says' },
      h('div', { class: 'head' }, h('span', { class: 'who' }, 'Bob'), this.label),
      this.words,
      this.shots,
      h('div', { class: 'ways' }, this.again, this.send, this.onward),
    );
    host.append(
      h('header', { id: 'practice-title' }, this.back, this.title, this.ball, this.score),
      this.card,
    );
  }

  /** The part of the window the court should be in, pixels. */
  get clear(): { top: number; bottom: number } {
    return { top: 0, bottom: this.card.getBoundingClientRect().top };
  }

  open(p: Practice): void {
    const { lesson } = p;
    this.shots.replaceChildren(...p.shots.map((shot) => this.button(shot)));
    this.back.setAttribute('href', lessonLink(lesson));
    show(this.title, `Play ${lesson.situation.title.replace(/^The/, 'the')}`);
    const after = lessonAfter(lesson);
    show(this.onward, after ? 'Next lesson' : 'All lessons');
    this.onward.setAttribute('href', after ? lessonLink(after) : LEARN_LINK);
    this.now(p);
    this.title.focus();
  }

  private button(shot: Shot): HTMLElement {
    return h(
      'button',
      {
        type: 'button',
        // As the finger lands, not when it lifts: it's the timing that counts.
        onpointerdown: () => this.act.hit(shot),
        // From the keyboard or a screen reader there's only a click.
        onclick: (e) => void ((e as MouseEvent).detail === 0 && this.act.hit(shot)),
      },
      shot[0]!.toUpperCase() + shot.slice(1),
    );
  }

  /** What's true at this moment. */
  now(p: Practice): void {
    const { step, played, timeline } = p;
    const paused = !timeline.playing;
    show(this.ball, `Ball ${p.ball} of ${BALLS}`);
    show(this.score, `${p.good} good`);
    const good = p.results.at(-1);
    show(
      this.label,
      step === 'over'
        ? good
          ? 'Good shot'
          : 'Not quite'
        : played
          ? played.choice.shots[Math.max(played.choice.key, timeline.shot)]!.label
          : 'Your turn',
    );
    this.label.style.color =
      step === 'over' ? cssColor(VERDICT_COLORS[good ? 'best' : 'sometimes']) : '';
    const total = !p.finished
      ? ''
      : p.good >= ENOUGH
        ? ` That’s ${p.good} good out of ${BALLS}: well played!`
        : ` That’s ${p.good} good out of ${BALLS}. Go for ${ENOUGH}.`;
    const key = step === 'over' && played ? ` Bob’s ${p.taught} is in blue.` : '';
    show(this.words, p.says + key + total);
    for (const el of this.shots.children) el.setAttribute('aria-disabled', String(step !== 'now'));
    const under = step === 'coming' || step === 'now' || step === 'away';
    this.send.classList.toggle('waiting', under && !paused);
    show(
      this.send,
      under ? '▶ Play' : step === 'ready' ? '▶ Start' : p.finished ? `${BALLS} more` : 'Next ball',
    );
    this.again.hidden = step !== 'over';
    this.onward.hidden = !p.finished;
  }
}
