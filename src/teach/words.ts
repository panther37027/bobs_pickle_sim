/** What's said about a shot, in words and in the units used on court. */
import type { Choice, Flight, Hit, Situation, Take, Verdict } from '../sim/situation';

export const VERDICTS: Readonly<Record<Verdict, string>> = {
  best: 'Best choice',
  sometimes: 'Sometimes',
  avoid: 'Avoid',
};

const INCH = 0.0254;
const feetAndInches = (m: number): string => {
  const inches = Math.round(m / INCH);
  const [ft, rest] = [Math.floor(inches / 12), inches % 12];
  return ft ? (rest ? `${ft} ft ${rest} in` : `${ft} ft`) : `${rest} in`;
};
export const mph = (speed: number): string => `${Math.round(speed * 2.23694)} mph`;

/** How far over the net it went; null if it never got there. */
export const overNet = (f: Flight): string | null =>
  f.overNet === null ? null : f.overNet < 0 ? 'Into the net' : `${feetAndInches(f.overNet)} over`;

export interface Fact {
  name: string;
  value: string;
}
export const factsOf = (hit: Hit, flight: Flight): Fact[] => [
  { name: 'Speed', value: mph(hit.speed) },
  { name: 'Over the net', value: overNet(flight)?.replace(' over', '') ?? '–' },
  { name: 'Highest', value: feetAndInches(flight.top) },
];

/** What Bob says at this point: the question, a word on each shot, and the lesson at the end. */
export const bobSays = (s: Situation, c: Choice, shot: number, ended: boolean): string =>
  ended ? c.lesson : (c.shots[shot]?.note ?? s.question);

/** Who's who, seen from the near end. */
export const nameOf = (player: number, focus: number): string =>
  player === focus ? 'You' : player < 2 === focus < 2 ? 'Partner' : 'Opponent';

/** The shot being shown, if any. */
export const shotAt = (take: Take, shot: number): { hit: Hit; flight: Flight } | null =>
  shot < 0 ? null : { hit: take.hits[shot]!, flight: take.flights[shot]! };
