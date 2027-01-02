/** `window.__sim`: how the browser tests see into the simulator. */
import type { Vec3 } from './sim/vec';

export interface TestHook {
  /** The models have loaded (or can't be), and the first picture is up. */
  ready: () => boolean;
  /** Whether the players are drawn with the real models. */
  people: () => boolean;
  frames: () => number;
  state: () => {
    place: string;
    /** How far through a lesson, or a ball being played: null outside one. */
    step: string | null;
    situation: string;
    choice: string;
    t: number;
    length: number;
    playing: boolean;
    shot: number;
    view: string | null;
    venue: string;
  };
  ball: () => Vec3;
  /** Where a student playing a shot is aiming; null otherwise. */
  aim: () => { x: number; z: number } | null;
  /** Where a place on the court is in the window, pixels. */
  onScreen: (x: number, z: number) => { x: number; y: number };
  camera: () => Vec3;
  renderInfo: () => { calls: number; triangles: number };
}

declare global {
  interface Window {
    __sim?: TestHook;
  }
}
