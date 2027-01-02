import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../src/teach/questions';
import { SITUATIONS } from '../../src/teach/situations';
import {
  COACH_LINK,
  HOME_LINK,
  LEARN_LINK,
  coachLink,
  lessonLink,
  placeOf,
} from '../../src/ui/links';
import { LOCATION_LINKS } from '../../src/ui/location';

describe('links', () => {
  it('LNK-01 go to the opening screen, a situation, or a lesson, and give nothing away', () => {
    for (const s of SITUATIONS) {
      expect(placeOf(`#${s.id}`, true)).toEqual({
        at: 'coach',
        situation: s,
        choice: s.choices[0],
      });
      for (const c of s.choices)
        expect(placeOf(coachLink(s, c), true)).toEqual({ at: 'coach', situation: s, choice: c });
    }
    expect(coachLink(SITUATIONS[2]!, SITUATIONS[2]!.choices[0]!)).toBe('#third-shot/drop'); // as in v0.1
    for (const lesson of LESSONS) {
      expect(placeOf(lessonLink(lesson), true)).toEqual({ at: 'learn', lesson });
      expect(lessonLink(lesson)).toBe(`#learn/${lesson.situation.id}`); // no answer in it
    }
    expect(placeOf(COACH_LINK, true)).toMatchObject({ at: 'coach', situation: SITUATIONS[0] });
    for (const list of [LEARN_LINK, '#learn/', '#learn/nothing'])
      expect(placeOf(list, true), list).toEqual({ at: 'learn', lesson: null });
    // A location on its own says where, not what.
    for (const home of [
      '',
      HOME_LINK,
      '#nothing',
      ...Object.keys(LOCATION_LINKS).map((l) => `#${l}`),
    ])
      expect(placeOf(home, true), home).toEqual({ at: 'home' });
  });

  it('LNK-02 until lessons are open, every link goes to the coach’s tool', () => {
    for (const link of ['', HOME_LINK, COACH_LINK, LEARN_LINK, '#learn/dink', '#gym', '#nothing'])
      expect(placeOf(link, false), link).toMatchObject({ at: 'coach', situation: SITUATIONS[0] });
    expect(placeOf('#lob/short', false)).toMatchObject({ situation: { id: 'lob' } });
  });
});
