// CI gate for the question bank: every question parses, runs in the supported subset,
// and its authored/derived answer matches the engine.
import { describe, expect, it } from 'vitest';
import { outcome, simulate } from '@scope/engine';
import { questions } from './bank';
import { misconceptions } from './misconceptions';
import { MISCONCEPTION_IDS } from './schema';
import { engineOutput, gradePredictOutput } from '../question-types/predictOutput';
import { expectedBuckets, gradeBucketMap } from '../question-types/bucketMap';
import { gradeLookupTrace, lookupRows, MAX_ROWS } from '../question-types/lookupTrace';

describe('question bank', () => {
  it('has unique ids, ≥30 questions and a full misconception taxonomy', () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
    expect(questions.length).toBeGreaterThanOrEqual(30);
    expect(Object.keys(misconceptions).sort()).toEqual([...MISCONCEPTION_IDS].sort());
  });

  it.each(questions.map((q) => [q.id, q] as const))('%s matches the engine', (_id, q) => {
    const steps = simulate(q.code, { strict: q.strict });
    const kind = outcome(steps).error?.kind;
    expect(['Unsupported', 'Limit', 'TooManySteps', 'Internal', 'SyntaxError']).not.toContain(kind);
    switch (q.type) {
      case 'predict-output': {
        expect(engineOutput(steps)).toBe(q.expected);
        for (const d of q.distractors) expect(d.answer).not.toBe(q.expected);
        expect(gradePredictOutput(q, q.expected, steps).correct).toBe(true);
        break;
      }
      case 'bucket-map': {
        const exp = expectedBuckets(steps);
        expect(Object.keys(exp).length).toBeGreaterThan(1);
        expect(gradeBucketMap(q, exp, steps).correct).toBe(true);
        break;
      }
      case 'lookup-trace': {
        const rows = lookupRows(q, steps);
        expect(rows.length).toBeGreaterThan(0);
        expect(rows.length).toBeLessThanOrEqual(MAX_ROWS);
        expect(rows.every((l) => l.result !== 'typeofUndeclared')).toBe(true);
        expect(gradeLookupTrace(q, gradeLookupTrace(q, [], steps).expectedTrace, steps).correct).toBe(true);
        break;
      }
    }
  });
});
