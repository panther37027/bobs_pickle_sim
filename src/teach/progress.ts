/**
 * Which lessons have been finished, kept on this device: no accounts, and nothing is sent anywhere.
 * If it can't be saved (storage is blocked or full) it's remembered until the page is closed.
 */
import { LESSONS } from './questions';

/** Other pages on the same site share its storage, so the name says whose this is. */
export const PROGRESS_KEY = 'bobs_pickle_sim.lessons';
/** Change this if what's saved changes shape: anything else is ignored. */
const VERSION = 1;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The browser's storage, or null where it's blocked: just asking for it can throw. */
function deviceStore(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const isLesson = (id: unknown): id is string => LESSONS.some((l) => l.situation.id === id);

export class Progress {
  private done = new Set<string>();

  constructor(private readonly store: Store | null = deviceStore()) {
    this.read();
  }

  /** Whether the lesson on this situation has its tick. */
  has(id: string): boolean {
    return this.done.has(id);
  }
  /** How many lessons are finished. */
  get count(): number {
    return this.done.size;
  }

  /** Tick off a lesson, and save it. */
  finish(id: string): void {
    if (!isLesson(id) || this.done.has(id)) return;
    this.read(); // another tab may have finished some since
    this.done.add(id);
    try {
      this.store?.setItem(PROGRESS_KEY, JSON.stringify({ version: VERSION, done: [...this.done] }));
    } catch {
      // Blocked or full: it's still remembered here.
    }
  }

  /** Add what's been saved. Anything that doesn't make sense is left out. */
  private read(): void {
    try {
      const saved: unknown = JSON.parse(this.store?.getItem(PROGRESS_KEY) ?? 'null');
      if (typeof saved !== 'object' || saved === null) return;
      const { version, done } = saved as { version?: unknown; done?: unknown };
      if (version !== VERSION || !Array.isArray(done)) return;
      for (const id of done) if (isLesson(id)) this.done.add(id);
    } catch {
      // Blocked, or not something this wrote.
    }
  }
}
