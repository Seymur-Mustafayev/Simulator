// Type 1: predict what the program prints (console lines, then the uncaught error kind if any).
import { z } from 'zod';
import { consoleOutput, outcome, type Step } from '@scope/engine';
import { baseQuestion, MisconceptionId } from '../content/schema';
import type { Grader } from './types';

export const predictOutputSchema = baseQuestion.extend({
  type: z.literal('predict-output'),
  /** authored answer; the content test checks it equals the engine output */
  expected: z.string(),
  distractors: z.array(z.object({ answer: z.string(), misconceptionIds: z.array(MisconceptionId).min(1) })).min(2),
});
export type PredictOutputQ = z.infer<typeof predictOutputSchema>;

const lines = (s: string) => s.trim().split('\n').map((l) => l.trim()).filter(Boolean);

export function engineOutput(steps: Step[]): string {
  const err = outcome(steps).error;
  return [...consoleOutput(steps), ...(err ? [err.kind] : [])].join('\n');
}

/** Choices shown to the learner: the engine's answer plus the distractors, in a stable order. */
export function predictOptions(q: PredictOutputQ, steps: Step[]): string[] {
  return [...new Set([engineOutput(steps), ...q.distractors.map((d) => d.answer.trim())])].sort();
}

export const gradePredictOutput: Grader<PredictOutputQ, string, string[]> = (q, answer, steps) => {
  const exp = lines(engineOutput(steps));
  const got = lines(answer);
  let i = 0;
  while (i < exp.length && exp[i] === got[i]) i++;
  const correct = i === exp.length && got.length === exp.length;
  if (correct) return { correct, firstMistake: null, misconceptionIds: [], expectedTrace: exp, userTrace: got };
  // step that produced the first differing line: the i-th console step, else the final (error) step
  const outSteps = steps.flatMap((s, k) => (s.msg.key === 'console.out' ? [k] : []));
  const stepIndex = outSteps[i] ?? (steps.length ? steps.length - 1 : null);
  const hit = q.distractors.find((d) => lines(d.answer).join('\n') === got.join('\n'));
  return {
    correct,
    firstMistake: { index: i, stepIndex, expected: exp[i] ?? '', got: got[i] ?? '' },
    misconceptionIds: hit ? hit.misconceptionIds : q.misconceptionIds,
    expectedTrace: exp,
    userTrace: got,
  };
};
