// Type 6: write or fix code. The learner's code runs in the sandbox worker (see lib/codeRunner);
// the expected output of every test comes from the engine running the reference solution.
import { z } from 'zod';
import { simulate, type Step } from '@scope/engine';
import { baseQuestion, MisconceptionId, Text, type MisconceptionId as MId } from '../content/schema';
import { engineOutput } from './predictOutput';
import { uniq, type Grader } from './types';

export const writeCodeSchema = baseQuestion.extend({
  type: z.literal('write-code'),
  /** what to do (the `code` field is the starter code) */
  task: Text,
  solution: z.string().min(1),
  /** each test runs as `learner code + "\n" + test.code`; its output must match the solution's */
  tests: z.array(z.object({ code: z.string(), misconceptionIds: z.array(MisconceptionId).optional() })).min(1).max(5),
});
export type WriteCodeQ = z.infer<typeof writeCodeSchema>;
/** `runs` are sandbox outputs per test, valid only for the exact code in `ranFor`. */
export interface CodeAnswer { code: string; runs: string[] | null; ranFor: string }

export const testProgram = (code: string, test: string) => (test ? `${code}\n${test}` : code);

export function expectedOutputs(q: WriteCodeQ): string[] {
  return q.tests.map((t) => engineOutput(simulate(testProgram(q.solution, t.code), { strict: q.strict })));
}

export const isFresh = (a: CodeAnswer) => a.runs !== null && a.ranFor === a.code;

export const gradeWriteCode: Grader<WriteCodeQ, CodeAnswer, string[]> = (q, answer, _steps: Step[]) => {
  const exp = expectedOutputs(q);
  const got = isFresh(answer) ? answer.runs! : exp.map(() => '');
  const failed = exp.flatMap((e, i) => (e === got[i] ? [] : [i]));
  const correct = failed.length === 0;
  const first = failed[0];
  const ids: MId[] = failed.flatMap((i) => q.tests[i]!.misconceptionIds ?? []);
  return {
    correct,
    firstMistake: first === undefined ? null : { index: first, stepIndex: null, expected: exp[first]!, got: got[first]! },
    misconceptionIds: correct ? [] : ids.length ? uniq(ids) : q.misconceptionIds,
    expectedTrace: exp,
    userTrace: got,
  };
};
