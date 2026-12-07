// CI gate for the question bank: every question parses, runs in the supported subset,
// and its authored/derived answer matches the engine.
import { describe, expect, it } from 'vitest';
import { outcome, simulate } from '@scope/engine';
import { questions } from './bank';
import { questionType } from '../question-types/registry';
import { misconceptions } from './misconceptions';
import { MISCONCEPTION_IDS } from './schema';
import { engineOutput, gradePredictOutput } from '../question-types/predictOutput';
import { expectedBuckets, gradeBucketMap } from '../question-types/bucketMap';
import { gradeLookupTrace, lookupRows, MAX_ROWS } from '../question-types/lookupTrace';
import { cardPool, events, gradeStepOrder, MAX_EVENTS } from '../question-types/stepOrder';
import { expectedError, gradeSpotError } from '../question-types/spotError';
import { blanks, gradeCompleteConversation, optText } from '../question-types/completeConversation';
import { expectedOutputs, testProgram } from '../question-types/writeCode';
import { runCode } from '../lib/codeRunnerCore';

describe('question bank', () => {
  it('has unique ids, ≥30 questions and a full misconception taxonomy', () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
    expect(questions.length).toBeGreaterThanOrEqual(30);
    expect(Object.keys(misconceptions).sort()).toEqual([...MISCONCEPTION_IDS].sort());
  });

  it.each(questions.map((q) => [q.id, q] as const))('%s matches the engine', async (_id, q) => {
    const steps = simulate(q.code, { strict: q.strict });
    const kind = outcome(steps).error?.kind;
    expect(['Unsupported', 'Limit', 'TooManySteps', 'Internal', 'SyntaxError']).not.toContain(kind);
    const type = questionType(q);
    expect(type.grade(q, type.solution(q, steps), steps).correct).toBe(true);
    const wrong = type.grade(q, type.initial(q, steps), steps);
    expect(wrong.correct).toBe(false);
    for (const lang of ['az', 'en'] as const) expect(type.describe?.(q, steps, wrong, lang).expected ?? 'x').toMatch(/^(?![\s\S]*\[object)[\s\S]+$/);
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
      case 'step-order': {
        const ev = events(q, steps);
        expect(ev.length).toBeGreaterThan(1);
        expect(ev.length).toBeLessThanOrEqual(MAX_EVENTS);
        for (const d of q.distractors) expect(ev.map((e) => e.token)).not.toContain(d.token);
        const pool = cardPool(q, steps);
        expect(gradeStepOrder(q, ev.map((e) => pool.find((c) => c.id === e.id)!.id), steps).correct).toBe(true);
        break;
      }
      case 'spot-error': {
        const exp = expectedError(steps);
        expect(gradeSpotError(q, exp, steps).correct).toBe(true);
        expect(Object.keys(q.kindMisconceptions)).not.toContain(exp.kind);
        break;
      }
      case 'write-code': {
        // the engine (ground truth) and real JS must agree on the solution, and the starter must fail
        const exp = expectedOutputs(q);
        for (const [i, t] of q.tests.entries()) {
          const prog = testProgram(q.solution, t.code);
          expect(outcome(simulate(prog, { strict: q.strict })).error?.kind).not.toBe('Unsupported');
          expect(await runCode(prog, q.strict)).toBe(exp[i]);
        }
        const starter = await Promise.all(q.tests.map((t) => runCode(testProgram(q.code, t.code), q.strict)));
        expect(starter).not.toEqual(exp);
        break;
      }
      case 'complete-conversation': {
        const bs = blanks(q, steps);
        expect(bs.length).toBeGreaterThan(0);
        const real = bs.flatMap((b) => [optText(q, steps, `s${b.reply}`, 'az'), optText(q, steps, `s${b.reply}`, 'en')]);
        for (const d of q.distractors) expect(real).not.toContain(d.text.az);
        expect(gradeCompleteConversation(q, bs.map((b) => `s${b.reply}`), steps).correct).toBe(true);
        break;
      }
    }
  });
});
