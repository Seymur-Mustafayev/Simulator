import { describe, expect, it } from 'vitest';
import { cardPool, events, gradeStepOrder, lcs, type StepOrderQ } from './stepOrder';
import { baseFields, run } from './testUtil';

const code = 'var b;\nb = 2;\nvar c = b;\nconsole.log(c);\nconsole.log(d);';
const q: StepOrderQ = {
  ...baseFields(code), type: 'step-order', names: ['b', 'c', 'd'],
  distractors: [{ token: 'target:d', misconceptionIds: ['accidental-global'] }, { token: 'out:undefined', misconceptionIds: ['tdz-vs-undefined'] }],
};
const steps = run(code);
const ids = (tokens: string[]) => {
  const pool = cardPool(q, steps), used = new Set<string>();
  return tokens.map((t) => { const c = pool.find((x) => x.token === t && !used.has(x.id))!; used.add(c.id); return c.id; });
};

describe('step-order grader', () => {
  it('lists execution events in engine order', () => {
    expect(events(q, steps).map((e) => e.token)).toEqual(['target:b', 'source:b', 'target:c', 'source:c', 'out:2', 'source:d', 'err:ReferenceError']);
  });

  it('lcs marks the common subsequence', () => {
    expect(lcs(['a', 'b', 'c'], ['b', 'a', 'c'])).toEqual({ inA: [false, true, true], inB: [true, false, true] });
  });

  it('accepts the right order', () => {
    const r = gradeStepOrder(q, ids(events(q, steps).map((e) => e.token)), steps);
    expect(r).toMatchObject({ correct: true, misconceptionIds: [] });
  });

  it('writing c before reading b → target-vs-source, marked as moved', () => {
    const r = gradeStepOrder(q, ids(['target:b', 'target:c', 'source:b', 'source:c', 'out:2', 'source:d', 'err:ReferenceError']), steps);
    expect(r.misconceptionIds).toEqual(['target-vs-source']);
    expect(r.firstMistake).toMatchObject({ index: 1, expected: 'source:b', got: 'target:c' });
    expect(r.userTrace.status).toContain('moved');
  });

  it('a fake "target d" card → accidental-global', () => {
    const r = gradeStepOrder(q, ids(['target:b', 'source:b', 'target:c', 'source:c', 'out:2', 'target:d']), steps);
    expect(r.misconceptionIds).toEqual(['accidental-global']);
    expect(r.userTrace.status.at(-1)).toBe('extra');
    expect(r.expectedTrace.status.slice(-2)).toEqual(['missing', 'missing']);
  });

  it('printing undefined instead of throwing → tdz-vs-undefined', () => {
    const r = gradeStepOrder(q, ids(['target:b', 'source:b', 'target:c', 'source:c', 'out:2', 'source:d', 'out:undefined']), steps);
    expect(r.misconceptionIds).toEqual(['tdz-vs-undefined']);
  });

  it('only leaving cards out falls back to the question misconceptions', () => {
    expect(gradeStepOrder(q, ids(['target:b']), steps).misconceptionIds).toEqual(['shadowing-lookup-order']);
  });
});
