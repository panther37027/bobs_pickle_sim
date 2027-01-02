/** Where to watch from. Plain maths, as in cameraMath.ts. */
import type { CameraPose } from '../render/cameraMath';
import type { Spot } from '../sim/situation';
import { vec } from '../sim/vec';

/**
 * Two aren't there to choose, only for a student playing: `aim` is over the net, to pick a spot, and
 * `serve` is past your right shoulder, or you'd hide the ball as you drop it.
 */
export type ViewId = 'coach' | 'you' | 'side' | 'top' | 'them' | 'aim' | 'serve';
export const VIEWS: readonly { id: ViewId; label: string }[] = [
  { id: 'coach', label: 'Your end' },
  { id: 'you', label: 'Behind you' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
  { id: 'them', label: 'Their end' },
];

/** `you` is the furthest back the player being taught goes (at the near end). */
export function viewPose(id: ViewId, you: Spot): CameraPose {
  switch (id) {
    case 'you':
      return {
        pos: vec(you.x * 1.05, 2.25, you.z + 2.3),
        look: vec(you.x * 0.3, 0.75, -3),
        fov: 62,
      };
    case 'aim':
      return { pos: vec(0, 5.5, 5.5), look: vec(0, 0, -2), fov: 56 };
    case 'serve':
      return {
        pos: vec(you.x + 2, 2, you.z + 2.6),
        look: vec(you.x - 2.5, 0.8, you.z - 6.3),
        fov: 62,
      };
    case 'side':
      return { pos: vec(20, 5.2, 0), look: vec(0, 0.9, 0), fov: 34 };
    case 'top':
      return { pos: vec(0.01, 17, 0), look: vec(0, 0, 0), fov: 48 };
    case 'them':
      return { pos: vec(0, 5, -14.2), look: vec(0, 0.2, 2), fov: 50 };
    default:
      return { pos: vec(0, 5, 14.2), look: vec(0, 0.2, -2), fov: 50 };
  }
}
