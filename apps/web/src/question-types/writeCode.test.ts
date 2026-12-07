import { describe, expect, it } from 'vitest';
import { expectedOutputs, gradeWriteCode, testProgram, type CodeAnswer, type WriteCodeQ } from './writeCode';
import { runCode } from '../lib/codeRunnerCore';
import { baseFields } from './testUtil';

const text = { az: 'x', en: 'x' };
const counter: WriteCodeQ = {
  ...baseFields('function makeCounter() {\n}'), type: 'write-code', task: text,
  solution: 'function makeCounter() {\n  var n = 0;\n  return function () { n++; return n; };\n}',
  tests: [
    { code: 'var c = makeCounter();\nc();\nconsole.log(c());', misconceptionIds: ['closure-captures-variable-not-value'] },
    { code: 'var a = makeCounter();\nvar b = makeCounter();\na();\nconsole.log(b());', misconceptionIds: ['dynamic-scope-confusion'] },
  ],
};
/** run like the browser does, but in-process */
const answer = async (q: WriteCodeQ, code: string): Promise<CodeAnswer> =>
  ({ code, runs: await Promise.all(q.tests.map((t) => runCode(testProgram(code, t.code), q.strict))), ranFor: code });

describe('write-code grader', () => {
  it('expected outputs come from the engine running the solution', () => {
    expect(expectedOutputs(counter)).toEqual(['2', '1']);
  });

  it('accepts any code that produces the same outputs', async () => {
    const alt = 'function makeCounter() {\n  let k = 0;\n  return () => ++k;\n}';
    expect(gradeWriteCode(counter, await answer(counter, alt), [])).toMatchObject({ correct: true, misconceptionIds: [] });
  });

  it('a counter reset on every call → closure-captures-variable-not-value', async () => {
    const r = gradeWriteCode(counter, await answer(counter, 'function makeCounter() {\n  return function () { var n = 0; n++; return n; };\n}'), []);
    expect(r.misconceptionIds).toEqual(['closure-captures-variable-not-value']);
    expect(r.firstMistake).toMatchObject({ index: 0, expected: '2', got: '1' });
  });

  it('one shared global counter → fails the independence test', async () => {
    const r = gradeWriteCode(counter, await answer(counter, 'var n = 0;\nfunction makeCounter() {\n  return function () { n++; return n; };\n}'), []);
    expect(r.misconceptionIds).toEqual(['dynamic-scope-confusion']);
    expect(r.firstMistake).toMatchObject({ index: 1, expected: '1', got: '2' });
  });

  it('stale or missing runs never count as correct, and fall back to the question misconceptions on a crash', async () => {
    const a = await answer(counter, counter.solution);
    expect(gradeWriteCode(counter, { ...a, code: a.code + ' ' }, []).correct).toBe(false);
    const crash: WriteCodeQ = { ...counter, tests: [{ code: 'console.log(makeCounter()());' }] };
    expect(gradeWriteCode(crash, await answer(crash, 'makeCounter = 1;'), []).misconceptionIds).toEqual(['shadowing-lookup-order']);
  });
});
