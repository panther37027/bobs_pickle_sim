/**
 * Where a link goes: the opening screen, the coach's tool at a situation (#third-shot/drop), or the
 * lessons (#learn, #learn/dink). Pure logic, so it can be tested.
 */
import type { Choice, Situation } from '../sim/situation';
import { LESSONS, type Lesson } from '../teach/questions';
import { SITUATIONS, findSituation } from '../teach/situations';

export type Place =
  | { at: 'home' }
  | { at: 'coach'; situation: Situation; choice: Choice }
  /** One lesson, or null for the list of them. */
  | { at: 'learn'; lesson: Lesson | null };

export const HOME_LINK = '#';
export const COACH_LINK = '#coach';
export const LEARN_LINK = '#learn';
export const coachLink = (s: Situation, c: Choice): string => `#${s.id}/${c.id}`;
export const lessonLink = (lesson: Lesson): string => `${LEARN_LINK}/${lesson.situation.id}`;

const coachAt = (s: Situation, choiceId?: string): Place => ({
  at: 'coach',
  situation: s,
  choice: s.choices.find((c) => c.id === choiceId) ?? s.choices[0]!,
});

/** `lessonsOpen`: until there are lessons to take, every link goes to the coach's tool. */
export function placeOf(hash: string, lessonsOpen: boolean): Place {
  const [first = '', second] = hash.replace(/^#\/?/, '').split('/');
  const situation = findSituation(first);
  if (situation) return coachAt(situation, second);
  if (!lessonsOpen || `#${first}` === COACH_LINK) return coachAt(SITUATIONS[0]!);
  if (`#${first}` === LEARN_LINK)
    return { at: 'learn', lesson: LESSONS.find((l) => l.situation.id === second) ?? null };
  return { at: 'home' };
}
