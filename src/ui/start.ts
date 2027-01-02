/**
 * The screens in front of the court: Coach or Learn, and the lessons. They're plain links, so the
 * browser's own back button works.
 */
import { LESSONS } from '../teach/questions';
import { h } from './dom';
import { COACH_LINK, HOME_LINK, LEARN_LINK, type Place, lessonLink } from './links';

const card = (href: string, title: string, about: string) =>
  h('a', { class: 'card', href }, h('strong', {}, title), h('span', {}, about));
const back = (href: string, text: string) => h('a', { class: 'back', href }, text);

export class Start {
  private readonly root = h('main', { id: 'start', hidden: true });
  private shown = false;

  constructor(host: HTMLElement) {
    host.append(this.root);
  }

  show(place: Place): void {
    this.root.hidden = place.at === 'coach';
    this.root.replaceChildren(...this.screen(place));
    // Whoever's using a screen reader or the keyboard starts at the top of the new screen.
    if (this.shown) this.root.querySelector('h1')?.focus();
    this.shown = true;
  }

  private screen(place: Place): Node[] {
    const title = (text: string) => h('h1', { tabindex: -1 }, text);
    if (place.at === 'coach') return [];
    if (place.at === 'home')
      return [
        title('Bob’s Pickle Sim'),
        h(
          'nav',
          { class: 'cards', 'aria-label': 'Coach or Learn' },
          card(COACH_LINK, 'Coach', 'Show and explain shots'),
          card(LEARN_LINK, 'Learn', 'Lessons with Bob'),
        ),
      ];
    if (!place.lesson)
      return [
        back(HOME_LINK, '‹ Coach or Learn'),
        title('Lessons with Bob'),
        h(
          'nav',
          { class: 'cards', 'aria-label': 'Lessons' },
          ...LESSONS.map((l, i) =>
            card(lessonLink(l), `${i + 1}. ${l.situation.title}`, l.questions[0]!.ask),
          ),
        ),
      ];
    // The lesson itself is 0.2-E.
    return [
      back(LEARN_LINK, '‹ Lessons'),
      title(place.lesson.situation.title),
      h('p', {}, 'This lesson isn’t ready yet.'),
    ];
  }
}
