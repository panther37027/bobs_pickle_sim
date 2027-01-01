/**
 * What a lesson asks: each situation as a question to answer before seeing how it turns out. The
 * answers play the coach's choices, with wording that doesn't give the verdict away, and a few shots
 * that only lessons need. Mishits aren't decisions, so they're a `slip` to show afterwards instead.
 */
import type { Choice, PlannedShot, Situation } from '../sim/situation';
import { SITUATIONS, findSituation } from './situations';

export interface Answer {
  /** What the student reads: it mustn't hint at the verdict. */
  text: string;
  /** What's played when they pick it, and what Bob says about it. */
  choice: Choice;
}

export interface Question {
  /**
   * What Bob says up to the freeze. Use it in place of the notes on the shots before the key one,
   * which talk about what you're going to do.
   */
  scene: string;
  ask: string;
  /** In the order to show them. Every one begins with the same ball. */
  answers: readonly Answer[];
  /** The right idea, badly hit: what can go wrong, for after the answer. */
  slip?: Choice;
}

export interface Lesson {
  situation: Situation;
  questions: readonly Question[];
}

const choiceOf = (situation: string, id: string): Choice => {
  const choice = findSituation(situation)?.choices.find((c) => c.id === id);
  if (!choice) throw new Error(`No choice ${situation}/${id}`);
  return choice;
};
/** The ball that comes to you in one of the coach's choices. */
const ballOf = (situation: string, id: string): PlannedShot => choiceOf(situation, id).shots[0]!;

const YOU_UP = { x: 1.5, z: 2.45 };
const LEFT_UP = { x: -1.5, z: -2.45 };

const LOW_DINK: Choice = {
  id: 'dink-low',
  name: 'Dink the low ball',
  verdict: 'best',
  lesson: 'Good patience. This ball is below the net, so keep it soft and wait for a higher one.',
  key: 1,
  ending: 'rally',
  shots: [
    ballOf('speed-up', 'below'),
    {
      by: 0,
      type: 'dink',
      label: 'Your dink',
      to: { x: -1.7, z: -1.4 },
      meet: { bounce: 0.28 },
      note: 'Get low, and lift it softly into their kitchen.',
    },
    {
      by: 2,
      type: 'dink',
      label: 'Their dink',
      to: { x: 1.4, z: 1.4 },
      meet: { bounce: 0.28 },
      note: 'It’s below the net for them too, so they have to hit up.',
    },
  ],
  moves: [
    { by: 0, to: YOU_UP, after: 1 },
    { by: 2, to: LEFT_UP, after: 2 },
  ],
};

const HIGH_DINK: Choice = {
  id: 'dink-high',
  name: 'Dink the high ball',
  verdict: 'sometimes',
  lesson: 'That’s safe, but it was high enough to attack. Dinking it lets them off the hook.',
  key: 1,
  ending: 'rally',
  shots: [
    ballOf('speed-up', 'above'),
    {
      by: 0,
      type: 'dink',
      label: 'Your dink',
      to: { x: -1.5, z: -1.4 },
      // Met just where the attack meets it.
      meet: { volley: 1.75 },
      side: 'forehand',
      note: 'You take it above the net, and only push it back.',
    },
    {
      by: 2,
      type: 'dink',
      label: 'Their dink',
      to: { x: 1.4, z: 1.4 },
      meet: { bounce: 0.28 },
      note: 'They get to dink again, and the rally goes on.',
    },
  ],
  moves: [
    { by: 0, to: YOU_UP, after: 1 },
    { by: 2, to: LEFT_UP, after: 2 },
  ],
};

const DINK_NOT_LOB: Choice = {
  id: 'dink',
  name: 'Dink it back',
  verdict: 'best',
  lesson:
    'The dink is the steady choice. Save the lob for when they’re leaning in and you can get it deep.',
  key: 1,
  ending: 'rally',
  shots: [
    ballOf('lob', 'deep'),
    {
      by: 0,
      type: 'dink',
      label: 'Your dink',
      to: { x: -1.7, z: -1.4 },
      meet: { bounce: 0.28 },
      note: 'Soft and low, into their kitchen.',
    },
    {
      by: 2,
      type: 'dink',
      label: 'Their dink',
      to: { x: 1.4, z: 1.4 },
      meet: { bounce: 0.28 },
      note: 'They have to hit up, and you’re still at the line.',
    },
  ],
  moves: [
    { by: 0, to: YOU_UP, after: 1 },
    { by: 2, to: LEFT_UP, after: 2 },
  ],
};

const QUESTIONS: Record<string, readonly Question[]> = {
  serve: [
    {
      scene: 'You’re serving, and the receiver is waiting behind the baseline.',
      ask: 'Where will you send it?',
      answers: [
        { text: 'Short, just past the kitchen', choice: choiceOf('serve', 'short') },
        { text: 'Deep, with some pace', choice: choiceOf('serve', 'deep') },
        { text: 'High and slow, landing deep', choice: choiceOf('serve', 'high') },
      ],
    },
  ],
  return: [
    {
      scene: 'Their serve is coming deep. Let it bounce.',
      ask: 'Where will you return it?',
      answers: [
        { text: 'Deep in their court', choice: choiceOf('return', 'deep') },
        { text: 'Short in their court', choice: choiceOf('return', 'short') },
      ],
    },
  ],
  'third-shot': [
    {
      scene: 'You’re back at the baseline. Their return is deep, and they’re coming to the net.',
      ask: 'How will you play this ball?',
      answers: [
        { text: 'Drive it hard, at a player', choice: choiceOf('third-shot', 'drive') },
        { text: 'Drop it softly into their kitchen', choice: choiceOf('third-shot', 'drop') },
      ],
      slip: choiceOf('third-shot', 'high-drop'),
    },
  ],
  reset: [
    {
      scene: 'You’re in mid-court, and the ball is coming hard at your feet.',
      ask: 'What will you do?',
      answers: [
        { text: 'Hit it back hard', choice: choiceOf('reset', 'hard') },
        { text: 'Block it softly into their kitchen', choice: choiceOf('reset', 'soft') },
      ],
    },
  ],
  dink: [
    {
      scene: 'You’re all at the kitchen line, and a dink comes to you.',
      ask: 'Which way will you dink?',
      answers: [
        { text: 'Cross-court', choice: choiceOf('dink', 'cross-court') },
        { text: 'Straight ahead', choice: choiceOf('dink', 'straight') },
      ],
      slip: choiceOf('dink', 'pop-up'),
    },
  ],
  // Two balls, so two questions: whether to attack depends on the ball.
  'speed-up': [
    {
      scene: 'You’re all at the kitchen line. Watch how high this ball is when it gets to you.',
      ask: 'Attack this one, or dink it?',
      answers: [
        { text: 'Attack it', choice: choiceOf('speed-up', 'below') },
        { text: 'Dink it', choice: LOW_DINK },
      ],
    },
    {
      scene: 'Here comes another ball. Watch its height again.',
      ask: 'And this one?',
      answers: [
        { text: 'Attack it', choice: choiceOf('speed-up', 'above') },
        { text: 'Dink it', choice: HIGH_DINK },
      ],
    },
  ],
  lob: [
    {
      scene: 'They’re up at the net, and a dink comes to you.',
      ask: 'What will you do?',
      answers: [
        { text: 'Lob it over them', choice: choiceOf('lob', 'deep') },
        { text: 'Dink it back', choice: DINK_NOT_LOB },
      ],
      slip: choiceOf('lob', 'short'),
    },
  ],
  smash: [
    {
      scene: 'They’ve lobbed you, and it’s short. Step back with your paddle up.',
      ask: 'Where will you hit it?',
      answers: [
        { text: 'Sharp angle, near the sideline', choice: choiceOf('smash', 'angle') },
        { text: 'Full power, deep', choice: choiceOf('smash', 'too-hard') },
        { text: 'Down the middle, between them', choice: choiceOf('smash', 'middle') },
      ],
    },
  ],
};

/** One for each situation, in the same order. */
export const LESSONS: readonly Lesson[] = SITUATIONS.map((situation) => ({
  situation,
  questions: QUESTIONS[situation.id] ?? [],
}));

/** The choices only lessons use: the coach's tool doesn't show them. */
export const LESSON_ONLY: readonly { s: Situation; choice: Choice }[] = LESSONS.flatMap(
  ({ situation: s, questions }) =>
    questions
      .flatMap((q) => q.answers.map((a) => a.choice))
      .filter((choice) => !s.choices.includes(choice))
      .map((choice) => ({ s, choice })),
);
