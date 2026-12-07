import { describe, expect, it } from 'vitest';
import { expectedBuckets, gradeBucketMap, namePool, type BucketMapQ } from './bucketMap';
import { baseFields, run } from './testUtil';

const code = 'var a = 1;\nfunction foo(b) {\n  let c = 2;\n  if (b) { var d = 3; let e = 4; }\n  x = 5;\n}\nfoo(1);';
const q: BucketMapQ = { ...baseFields(code), type: 'bucket-map', extraNames: ['x'] };
const steps = run(code);
// L0 global, L1 foo, L2 if-block
const right = { L0: ['a', 'foo'], L1: ['b', 'c', 'd'], L2: ['e'] };

describe('bucket-map grader', () => {
  it('derives the plan from compilation', () => {
    expect(expectedBuckets(steps)).toEqual(right);
    expect(namePool(q, steps)).toEqual(['a', 'b', 'c', 'd', 'e', 'foo', 'x']);
  });

  it('accepts the right map in any order', () => {
    expect(gradeBucketMap(q, { L0: ['foo', 'a'], L1: ['d', 'c', 'b'], L2: ['e'] }, steps).correct).toBe(true);
  });

  it('var d in the if block → var-function-scoped-vs-block', () => {
    const r = gradeBucketMap(q, { ...right, L1: ['b', 'c'], L2: ['d', 'e'] }, steps);
    expect(r.correct).toBe(false);
    expect(r.misconceptionIds).toEqual(['var-function-scoped-vs-block']);
    expect(r.firstMistake).toMatchObject({ index: 1, expected: 'b, c, d', got: 'b, c' });
  });

  it('let e left out entirely → let-not-hoisted', () => {
    expect(gradeBucketMap(q, { ...right, L2: [] }, steps).misconceptionIds).toEqual(['let-not-hoisted']);
  });

  it('assigned-only x put in global → assignment-vs-declaration', () => {
    expect(gradeBucketMap(q, { ...right, L0: ['a', 'foo', 'x'] }, steps).misconceptionIds).toEqual(['assignment-vs-declaration']);
  });

  it('let c lifted to global → var-function-scoped-vs-block', () => {
    expect(gradeBucketMap(q, { ...right, L0: ['a', 'c', 'foo'], L1: ['b', 'd'] }, steps).misconceptionIds).toEqual(['var-function-scoped-vs-block']);
  });

  it('function declaration left out → function-hoisting-vs-expression', () => {
    expect(gradeBucketMap(q, { ...right, L0: ['a'] }, steps).misconceptionIds).toEqual(['function-hoisting-vs-expression']);
  });
});
