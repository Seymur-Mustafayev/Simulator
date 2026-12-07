import { describe, expect, it } from 'vitest';
import { expectedError, gradeSpotError, type SpotErrorQ } from './spotError';
import { baseFields, run } from './testUtil';

const q = (code: string, kindMisconceptions: SpotErrorQ['kindMisconceptions'] = {}): SpotErrorQ =>
  ({ ...baseFields(code), type: 'spot-error', kindMisconceptions });

describe('spot-error grader', () => {
  const tdz = q('function f() {\n  console.log(x);\n  let x = 1;\n}\nf();', { none: ['tdz-vs-undefined'], TypeError: ['let-not-hoisted'] });
  const tdzSteps = run(tdz.code);

  it('finds the error kind and line', () => {
    expect(expectedError(tdzSteps)).toEqual({ kind: 'ReferenceError', line: 2 });
    expect(gradeSpotError(tdz, { kind: 'ReferenceError', line: 2 }, tdzSteps)).toMatchObject({ correct: true, misconceptionIds: [] });
  });

  it('"no error" on a TDZ read → tdz-vs-undefined', () => {
    const r = gradeSpotError(tdz, { kind: 'none', line: null }, tdzSteps);
    expect(r).toMatchObject({ correct: false, misconceptionIds: ['tdz-vs-undefined'], firstMistake: { index: 0, expected: 'ReferenceError @ 2', got: 'none' } });
  });

  it('right kind, wrong line → question misconceptions, mistake on the line', () => {
    const r = gradeSpotError(tdz, { kind: 'ReferenceError', line: 3 }, tdzSteps);
    expect(r).toMatchObject({ misconceptionIds: ['shadowing-lookup-order'], firstMistake: { index: 1 } });
  });

  it('calling a var function expression early: ReferenceError → function-hoisting-vs-expression', () => {
    const fe = q('go();\nvar go = function () {};', { ReferenceError: ['function-hoisting-vs-expression'], none: ['function-hoisting-vs-expression'] });
    const steps = run(fe.code);
    expect(expectedError(steps)).toEqual({ kind: 'TypeError', line: 1 });
    expect(gradeSpotError(fe, { kind: 'ReferenceError', line: 1 }, steps).misconceptionIds).toEqual(['function-hoisting-vs-expression']);
  });

  it('sloppy undeclared assignment has no error: ReferenceError → accidental-global', () => {
    const ag = q('function f() {\n  z = 1;\n}\nf();', { ReferenceError: ['accidental-global'] });
    const steps = run(ag.code);
    expect(expectedError(steps)).toEqual({ kind: 'none', line: null });
    expect(gradeSpotError(ag, { kind: 'none', line: 4 }, steps).correct).toBe(true);
    expect(gradeSpotError(ag, { kind: 'ReferenceError', line: 2 }, steps).misconceptionIds).toEqual(['accidental-global']);
  });
});
