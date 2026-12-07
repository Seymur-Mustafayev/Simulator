import { describe, expect, it } from 'vitest';
import { applyAttempt, emptyProgress } from './model';
import { LocalProgressRepository, STORAGE_KEY } from './repository';

const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('local progress repository', () => {
  it('round-trips the state', () => {
    const repo = new LocalProgressRepository(memory());
    const s = applyAttempt(emptyProgress(), { qid: 'q', correct: true, hintsUsed: 0, revealed: false, trains: ['accidental-global'], diagnosed: [] }, 100);
    repo.save(s);
    expect(repo.load()).toEqual(s);
  });

  it('falls back to empty progress on corrupt JSON, a wrong shape or an unknown version', () => {
    for (const raw of ['{oops', '{"version":1,"cards":5}', JSON.stringify({ ...emptyProgress(), version: 2 })]) {
      expect(new LocalProgressRepository(memory({ [STORAGE_KEY]: raw })).load()).toEqual(emptyProgress());
    }
  });
});
