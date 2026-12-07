import type { Step } from '@scope/engine';
import type { MisconceptionId } from '../content/schema';

export interface Mistake {
  /** row / bucket / output-line index inside the answer */
  index: number;
  /** engine step to replay from, if one maps to the mistake */
  stepIndex: number | null;
  expected: string;
  got: string;
}

export interface GradeResult<T> {
  correct: boolean;
  firstMistake: Mistake | null;
  misconceptionIds: MisconceptionId[];
  expectedTrace: T;
  userTrace: T;
}

export type Grader<Q, A, T> = (q: Q, answer: A, steps: Step[]) => GradeResult<T>;

export const uniq = <T,>(xs: T[]) => [...new Set(xs)];
