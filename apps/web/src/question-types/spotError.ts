// Type 5: does this code throw? Which error, on which line?
import { z } from 'zod';
import { outcome, type Step } from '@scope/engine';
import { baseQuestion, MisconceptionId } from '../content/schema';
import type { Grader } from './types';

export const ERROR_KINDS = ['none', 'ReferenceError', 'TypeError', 'SyntaxError'] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

export const spotErrorSchema = baseQuestion.extend({
  type: z.literal('spot-error'),
  /** which misconception a wrong error kind reveals, e.g. { "none": ["tdz-vs-undefined"] } */
  kindMisconceptions: z.partialRecord(z.enum(ERROR_KINDS), z.array(MisconceptionId).min(1)).default({}),
});
export type SpotErrorQ = z.infer<typeof spotErrorSchema>;
export interface SpotAnswer { kind: ErrorKind | ''; line: number | null }

export function expectedError(steps: Step[]): SpotAnswer {
  const e = outcome(steps).error;
  return e ? { kind: e.kind as ErrorKind, line: e.line } : { kind: 'none', line: null };
}

export const gradeSpotError: Grader<SpotErrorQ, SpotAnswer, SpotAnswer> = (q, answer, steps) => {
  const exp = expectedError(steps);
  const kindOk = answer.kind === exp.kind;
  const correct = kindOk && (exp.kind === 'none' || answer.line === exp.line);
  const show = (a: SpotAnswer) => (a.kind === 'none' ? 'none' : `${a.kind} @ ${a.line ?? '?'}`);
  return {
    correct,
    firstMistake: correct ? null : { index: kindOk ? 1 : 0, stepIndex: steps.length - 1, expected: show(exp), got: show(answer) },
    misconceptionIds: correct ? [] : (!kindOk && answer.kind ? q.kindMisconceptions[answer.kind] : undefined) ?? q.misconceptionIds,
    expectedTrace: exp,
    userTrace: answer,
  };
};
