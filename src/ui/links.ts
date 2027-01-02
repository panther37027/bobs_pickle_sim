/**
 * Where a link goes: the opening screen, the coach's tool at a situation (#third-shot/drop), or the
 * lessons (#learn, #learn/dink, and #learn/dink/play to play it). Pure logic, so it can be tested.
 */
import type { Choice, Situation } from '../sim/situation';
import { LESSONS, type Lesson } from '../teach/questions';
import { canPlay } from '../teach/practice';
import { SITUATIONS, findSituation } from '../teach/situations';

export type Place =
  | { at: 'home' }
  | { at: 'coach'; situation: Situation; choice: Choice }
  /** One lesson, or null for the list of them. */
  | { at: 'learn'; lesson: Lesson | null }
  /** Playing a lesson's shot. */
  | { at: 'practice'; lesson: Lesson };

export const HOME_LINK = '#';
export const COACH_LINK = '#coach';
export const LEARN_LINK = '#learn';
export const coachLink = (s: Situation, c: Choice): string => `#${s.id}/${c.id}`;
export const lessonLink = (lesson: Lesson): string => `${LEARN_LINK}/${lesson.situation.id}`;
export const playLink = (lesson: Lesson): string => `${lessonLink(lesson)}/play`;

const coachAt = (s: Situation, choiceId?: string): Place => ({
  at: 'coach',
  situation: s,
  choice: s.choices.find((c) => c.id === choiceId) ?? s.choices[0]!,
});

export function placeOf(hash: string): Place {
  const [first = '', second, third] = hash.replace(/^#\/?/, '').split('/');
  const situation = findSituation(first);
  if (situation) return coachAt(situation, second);
  if (`#${first}` === COACH_LINK) return coachAt(SITUATIONS[0]!);
  if (`#${first}` === LEARN_LINK) {
    const lesson = LESSONS.find((l) => l.situation.id === second) ?? null;
    if (lesson && third === 'play' && canPlay(lesson)) return { at: 'practice', lesson };
    return { at: 'learn', lesson };
  }
  return { at: 'home' };
}
