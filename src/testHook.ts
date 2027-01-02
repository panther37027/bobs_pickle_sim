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
  camera: () => Vec3;
  renderInfo: () => { calls: number; triangles: number };
}

declare global {
  interface Window {
    __sim?: TestHook;
    /** Set by the browser tests to see the lessons before they're ready. */
    __lessonsOpen?: boolean;
  }
}
