/**
 * Everything on the page over the picture: the situation and its choices, what Bob says, the
 * timeline, and the views. It shows what it's told and reports what's pressed; main.ts does the rest.
 */
import { cssColor } from '../render/color';
import type { VenueId } from '../render/venues';
import type { Situation, Take } from '../sim/situation';
import { VERDICT_COLORS } from '../teach/paths';
import { SITUATIONS } from '../teach/situations';
import { SPEEDS } from '../teach/timeline';
import { VIEWS, type ViewId } from '../teach/views';
import { type Fact, VERDICTS } from '../teach/words';
import { CREDITS, LICENCE_URLS, MADE_BY } from './credits';
import { h } from './dom';
import { HOME_LINK } from './links';
import { VENUE_CHOICES } from './location';

declare const __APP_VERSION__: string;

/** Things that are on or off. */
export type Switch = 'paths' | 'compare' | 'names' | 'stopAtShots' | 'sound';
const SWITCHES: readonly { id: Switch; label: string }[] = [
  { id: 'paths', label: 'Ball path' },
  { id: 'compare', label: 'Compare choices' },
  { id: 'names', label: 'Names' },
  { id: 'stopAtShots', label: 'Stop at each shot' },
  { id: 'sound', label: 'Sound' },
];

const SPEED_NAMES: Readonly<Record<(typeof SPEEDS)[number], readonly [string, string]>> = {
  0.25: ['¼×', 'Quarter speed'],
  0.5: ['½×', 'Half speed'],
  1: ['1×', 'Full speed'],
};

export interface PanelActions {
  situation(id: string): void;
  choice(id: string): void;
  toggle(): void;
  jump(way: 1 | -1): void;
  /** To a moment, 0..1 through the take. */
  seek(part: number): void;
  speed(x: number): void;
  view(id: ViewId): void;
  set(what: Switch, on: boolean): void;
  venue(id: VenueId): void;
}

const button = (label: string, press: () => void, attrs: Record<string, string> = {}) =>
  h('button', { type: 'button', onclick: press, ...attrs }, label) as HTMLButtonElement;
const link = (url: string | undefined, text: string): Node | string =>
  url ? h('a', { href: url, target: '_blank', rel: 'noopener' }, text) : text;
const show = (el: HTMLElement, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};

export class Panel {
  private readonly title = h('h1');
  private readonly question = h('p', { class: 'question' });
  private readonly choices = h('div', { class: 'choices', role: 'group', 'aria-label': 'Choices' });
  private readonly shot = h('strong', { class: 'shot' });
  private readonly words = h('p', { class: 'words', 'aria-live': 'polite' });
  private readonly facts = h('dl', { class: 'facts' });
  private readonly play: HTMLButtonElement;
  private readonly bar: HTMLInputElement;
  private readonly ticks = h('div', { class: 'ticks' });
  private readonly speeds = new Map<number, HTMLElement>();
  private readonly views = new Map<ViewId, HTMLElement>();
  private readonly switches = new Map<Switch, HTMLInputElement>();
  private readonly venue: HTMLSelectElement;
  private readonly list: HTMLDialogElement;
  private readonly credits: HTMLDialogElement;
  private factsShown = '';
  private current = SITUATIONS[0]!;

  constructor(
    host: HTMLElement,
    /** Whether there's an opening screen to go back to. */
    home: boolean,
    private readonly act: PanelActions,
  ) {
    const pick = (id: string) => () => {
      this.list.close();
      act.situation(id);
    };
    this.list = this.dialog(
      'Situations',
      h(
        'ol',
        { class: 'situations' },
        ...SITUATIONS.map((s) =>
          h(
            'li',
            {},
            h(
              'button',
              { type: 'button', onclick: pick(s.id) },
              h('strong', {}, s.title),
              h('span', {}, s.question),
            ),
          ),
        ),
      ),
    );
    this.credits = this.dialog(
      'Credits',
      h('p', {}, `Bob’s Pickle Sim ${__APP_VERSION__}, made by ${MADE_BY}.`),
      h(
        'ul',
        { class: 'credits' },
        ...CREDITS.map((c) =>
          h(
            'li',
            {},
            `${c.what}: `,
            link(c.url, c.who),
            ...(c.licence ? [' (', link(LICENCE_URLS[c.licence], c.licence), ')'] : []),
            c.note ? `, ${c.note}` : null,
          ),
        ),
      ),
    );

    this.play = button('▶', () => act.toggle(), { class: 'play', 'aria-label': 'Play' });
    this.bar = h('input', {
      type: 'range',
      min: 0,
      max: 1000,
      step: 1,
      value: 0,
      'aria-label': 'Time',
      oninput: () => act.seek(Number(this.bar.value) / 1000),
    }) as HTMLInputElement;
    for (const x of SPEEDS) {
      const [label, name] = SPEED_NAMES[x];
      this.speeds.set(
        x,
        button(label, () => act.speed(x), { 'aria-label': name }),
      );
    }
    for (const v of VIEWS)
      this.views.set(
        v.id,
        button(v.label, () => act.view(v.id)),
      );
    for (const s of SWITCHES)
      this.switches.set(
        s.id,
        h('input', {
          type: 'checkbox',
          onchange: (e) => act.set(s.id, (e.target as HTMLInputElement).checked),
        }) as HTMLInputElement,
      );
    this.venue = h(
      'select',
      { onchange: () => act.venue(this.venue.value as VenueId) },
      ...VENUE_CHOICES.map((v) => h('option', { value: v.value }, v.label)),
    ) as HTMLSelectElement;

    host.append(
      h(
        'section',
        { id: 'situation', 'aria-label': 'Situation' },
        h(
          'div',
          { class: home ? 'row with-home' : 'row' },
          home
            ? h('a', { class: 'home', href: HOME_LINK, 'aria-label': 'Coach or Learn' }, '⌂')
            : null,
          button('☰ Situations', () => this.list.showModal(), { class: 'all' }),
          button('‹', () => this.step(-1), { 'aria-label': 'Previous situation' }),
          button('›', () => this.step(1), { 'aria-label': 'Next situation' }),
        ),
        this.title,
        this.question,
        this.choices,
      ),
      h(
        'details',
        { id: 'look', open: window.innerHeight > 560 && window.innerWidth > 900 },
        h('summary', {}, 'View'),
        h('div', { class: 'views', role: 'group', 'aria-label': 'Views' }, ...this.views.values()),
        h('p', { class: 'hint' }, 'Or drag the picture to turn it, and pinch or scroll to zoom.'),
        ...SWITCHES.map((s) => h('label', {}, this.switches.get(s.id)!, s.label)),
        h('label', { class: 'venue' }, 'Location', this.venue),
        button('Credits', () => this.credits.showModal(), { class: 'quiet' }),
      ),
      h(
        'section',
        { id: 'bob', 'aria-label': 'Bob says' },
        h('div', { class: 'head' }, h('span', { class: 'who' }, 'Bob'), this.shot),
        this.words,
        this.facts,
      ),
      h(
        'section',
        { id: 'timeline', 'aria-label': 'Timeline' },
        button('⏮', () => act.jump(-1), { 'aria-label': 'Previous shot' }),
        this.play,
        button('⏭', () => act.jump(1), { 'aria-label': 'Next shot' }),
        h('div', { class: 'track' }, this.ticks, this.bar),
        h(
          'div',
          { class: 'speeds', role: 'group', 'aria-label': 'Speed' },
          ...this.speeds.values(),
        ),
      ),
      this.list,
      this.credits,
    );
  }

  private dialog(title: string, ...body: Node[]): HTMLDialogElement {
    const el = h(
      'dialog',
      { 'aria-label': title },
      h('h2', {}, title),
      ...body,
      button('Close', () => el.close(), { class: 'close' }),
    ) as HTMLDialogElement;
    // A press outside it closes it too.
    el.addEventListener('click', (e) => {
      if (e.target === el) el.close();
    });
    return el;
  }

  /** The part of the window the court should be in, pixels: above Bob, and below anything right across. */
  get clear(): { top: number; bottom: number } {
    const box = (id: string) => document.getElementById(id)!.getBoundingClientRect();
    const choices = box('situation');
    // Behind another screen, it has the whole window.
    if (!choices.width) return { top: 0, bottom: window.innerHeight };
    return {
      top: choices.width > window.innerWidth * 0.6 ? choices.bottom : 0,
      bottom: box('bob').top,
    };
  }

  /** A list is open over everything. */
  get open(): boolean {
    return this.list.open || this.credits.open;
  }

  /** The situation before or after this one, going round. */
  step(way: 1 | -1): void {
    const n = SITUATIONS.length;
    this.act.situation(SITUATIONS[(SITUATIONS.indexOf(this.current) + way + n) % n]!.id);
  }

  situation(s: Situation, choiceId: string, take: Take): void {
    this.current = s;
    show(this.title, `${SITUATIONS.indexOf(s) + 1}. ${s.title}`);
    show(this.question, s.question);
    this.choices.replaceChildren(
      ...s.choices.map((c) =>
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': String(c.id === choiceId),
            style: `--verdict: ${cssColor(VERDICT_COLORS[c.verdict])}`,
            onclick: () => this.act.choice(c.id),
          },
          h('span', {}, c.name),
          h('small', {}, VERDICTS[c.verdict]),
        ),
      ),
    );
    this.ticks.replaceChildren(
      ...take.hits.map((hit) =>
        h('i', { style: `left: ${((hit.t / take.length) * 100).toFixed(2)}%` }),
      ),
    );
  }

  /** What's true at this moment. */
  now(o: {
    /** 0..1 through the take. */
    at: number;
    playing: boolean;
    ended: boolean;
    label: string;
    words: string;
    facts: readonly Fact[];
  }): void {
    const value = String(Math.round(o.at * 1000));
    if (this.bar.value !== value) this.bar.value = value;
    const [face, name] = o.playing
      ? ['❚❚', 'Pause']
      : o.ended
        ? ['↻', 'Play again']
        : ['▶', 'Play'];
    if (this.play.textContent !== face) {
      this.play.textContent = face!;
      this.play.setAttribute('aria-label', name!);
    }
    show(this.shot, o.label);
    show(this.words, o.words);
    const key = o.facts.map((f) => f.value).join();
    if (key === this.factsShown) return;
    this.factsShown = key;
    this.facts.replaceChildren(
      ...o.facts.map((f) => h('div', {}, h('dt', {}, f.name), h('dd', {}, f.value))),
    );
  }

  /** Which view, speed and switches are on. `view` is null once the picture's been turned by hand. */
  settings(o: {
    view: ViewId | null;
    speed: number;
    venue: VenueId;
    on: Readonly<Record<Switch, boolean>>;
  }): void {
    const press = (el: HTMLElement, on: boolean) => el.setAttribute('aria-pressed', String(on));
    for (const [id, el] of this.views) press(el, id === o.view);
    for (const [x, el] of this.speeds) press(el, x === o.speed);
    for (const [id, el] of this.switches) el.checked = o.on[id];
    this.venue.value = o.venue;
  }
}
