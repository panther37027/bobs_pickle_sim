import { afterEach, describe, expect, it, vi } from 'vitest';
import { PROGRESS_KEY, Progress } from '../../src/teach/progress';
import { LESSONS } from '../../src/teach/questions';

/** A browser's storage, as far as progress uses it. */
const memory = (saved?: string) => {
  const items = new Map<string, string>(saved === undefined ? [] : [[PROGRESS_KEY, saved]]);
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
};
const blocked = {
  getItem: (): string | null => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

describe('progress through the lessons', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('LSN-04 is saved and read back; missing, blocked or broken storage starts fresh', () => {
    const store = memory();
    const before = new Progress(store);
    expect([before.count, before.has('dink')]).toEqual([0, false]);
    before.finish('dink');
    before.finish('dink');
    before.finish('serve');
    before.finish('nothing'); // not a lesson
    const after = new Progress(store);
    expect([after.count, after.has('dink'), after.has('serve'), after.has('lob')]).toEqual([
      2,
      true,
      true,
      false,
    ]);
    for (const { situation } of LESSONS) after.finish(situation.id);
    expect(new Progress(store).count).toBe(LESSONS.length);

    // Broken, or from some other version: start fresh, and saving works again.
    for (const saved of [
      '',
      '{',
      'null',
      '7',
      '"dink"',
      '[]',
      '{}',
      '{"version":1}',
      '{"version":1,"done":"dink"}',
      '{"version":2,"done":["dink"]}',
      '{"version":1,"done":[null,7,{},"nothing"]}',
    ]) {
      const broken = memory(saved);
      const progress = new Progress(broken);
      expect(progress.count, saved).toBe(0);
      progress.finish('lob');
      expect(new Progress(broken).has('lob'), saved).toBe(true);
    }

    // No storage, or none allowed: it carries on, and remembers until the page is closed.
    for (const none of [null, blocked]) {
      const progress = new Progress(none);
      progress.finish('lob');
      expect([progress.count, progress.has('lob')]).toEqual([1, true]);
    }
    // Full: what was saved before is still there.
    const full = { ...memory('{"version":1,"done":["serve"]}'), setItem: blocked.setItem };
    const progress = new Progress(full);
    progress.finish('lob');
    expect([progress.has('serve'), progress.has('lob')]).toEqual([true, true]);
  });

  it('LSN-08 uses the browser’s own storage, even where asking for it fails, and keeps other tabs’ ticks', () => {
    const store = memory();
    vi.stubGlobal('localStorage', store);
    const [one, two] = [new Progress(), new Progress()];
    one.finish('serve');
    two.finish('dink');
    expect([two.has('serve'), new Progress(store).count]).toEqual([true, 2]);

    vi.unstubAllGlobals();
    const own = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('blocked');
      },
    });
    try {
      const progress = new Progress();
      progress.finish('lob');
      expect(progress.has('lob')).toBe(true);
    } finally {
      if (own) Object.defineProperty(globalThis, 'localStorage', own);
      else Reflect.deleteProperty(globalThis, 'localStorage');
    }
  });
});
