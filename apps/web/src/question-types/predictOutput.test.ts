import { describe, expect, it } from 'vitest';
import { engineOutput, gradePredictOutput, predictOptions, type PredictOutputQ } from './predictOutput';
import { baseFields, run } from './testUtil';

const q = (code: string, distractors: PredictOutputQ['distractors']): PredictOutputQ =>
  ({ ...baseFields(code), type: 'predict-output', expected: '', distractors });

describe('predict-output grader', () => {
  const hoist = q('console.log(a);\nvar a = 2;', [
    { answer: 'ReferenceError', misconceptionIds: ['tdz-vs-undefined'] },
    { answer: '2', misconceptionIds: ['assignment-vs-declaration'] },
  ]);

  it('accepts the engine output, ignoring surrounding whitespace', () => {
    const r = gradePredictOutput(hoist, '  undefined \n', run(hoist.code));
    expect(r).toMatchObject({ correct: true, firstMistake: null, misconceptionIds: [] });
  });

  it('var read before declaration: ReferenceError → tdz-vs-undefined', () => {
    const r = gradePredictOutput(hoist, 'ReferenceError', run(hoist.code));
    expect(r.correct).toBe(false);
    expect(r.misconceptionIds).toEqual(['tdz-vs-undefined']);
    expect(r.firstMistake).toMatchObject({ index: 0, expected: 'undefined', got: 'ReferenceError' });
  });

  it('var read before declaration: 2 → assignment-vs-declaration', () => {
    expect(gradePredictOutput(hoist, '2', run(hoist.code)).misconceptionIds).toEqual(['assignment-vs-declaration']);
  });

  it('let in TDZ shadows outer: 1 → let-not-hoisted', () => {
    const tdz = q('let a = 1;\n{\n  console.log(a);\n  let a = 2;\n}', [{ answer: '1', misconceptionIds: ['let-not-hoisted'] }, { answer: 'undefined', misconceptionIds: ['tdz-vs-undefined'] }]);
    const steps = run(tdz.code);
    expect(engineOutput(steps)).toBe('ReferenceError');
    expect(gradePredictOutput(tdz, '1', steps).misconceptionIds).toEqual(['let-not-hoisted']);
  });

  it('var loop + setTimeout: 0 1 2 → closure-captures-variable-not-value, mistake points at the 1st console step', () => {
    const loop = q('for (var i = 0; i < 3; i++) {\n  setTimeout(function () { console.log(i); }, 0);\n}', [
      { answer: '0\n1\n2', misconceptionIds: ['closure-captures-variable-not-value'] }, { answer: '2\n2\n2', misconceptionIds: ['var-function-scoped-vs-block'] },
    ]);
    const steps = run(loop.code);
    const r = gradePredictOutput(loop, '0\n1\n2', steps);
    expect(r.misconceptionIds).toEqual(['closure-captures-variable-not-value']);
    expect(r.expectedTrace).toEqual(['3', '3', '3']);
    expect(steps[r.firstMistake!.stepIndex!]!.msg.key).toBe('console.out');
    expect(predictOptions(loop, steps)).toEqual(['0\n1\n2', '2\n2\n2', '3\n3\n3']);
  });

  it('an answer matching no distractor falls back to the question misconceptions', () => {
    expect(gradePredictOutput(hoist, '42', run(hoist.code)).misconceptionIds).toEqual(['shadowing-lookup-order']);
  });
});
