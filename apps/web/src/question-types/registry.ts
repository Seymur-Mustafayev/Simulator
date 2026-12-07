// Plugin registry: each question type = { schema, View, grade } plus how to start/complete an answer.
import type { ComponentType, Dispatch, SetStateAction } from 'react';
import type { Step } from '@scope/engine';
import type { z } from 'zod';
import type { Question, QuestionTypeId } from '../content/bank';
import type { GradeResult, Grader } from './types';
import { gradePredictOutput, predictOutputSchema } from './predictOutput';
import { bucketMapSchema, gradeBucketMap } from './bucketMap';
import { gradeLookupTrace, lookupRows, lookupTraceSchema, type LookupRow } from './lookupTrace';
import { PredictOutputView } from './PredictOutputView';
import { BucketMapView } from './BucketMapView';
import { LookupTraceView } from './LookupTraceView';

export interface ViewProps<Q, A, T> {
  q: Q;
  steps: Step[];
  answer: A;
  setAnswer: Dispatch<SetStateAction<A>>;
  /** set once graded: the view marks rows and disables input */
  result: GradeResult<T> | null;
}

export interface QuestionType<Q, A, T> {
  id: QuestionTypeId;
  schema: z.ZodType<Q>;
  promptKey: 'promptPredict' | 'promptBuckets' | 'promptLookups';
  initial: (q: Q, steps: Step[]) => A;
  complete: (a: A) => boolean;
  grade: Grader<Q, A, T>;
  View: ComponentType<ViewProps<Q, A, T>>;
}

const def = <Q, A, T>(t: QuestionType<Q, A, T>) => t;

const registry = {
  'predict-output': def({
    id: 'predict-output', schema: predictOutputSchema, promptKey: 'promptPredict',
    initial: () => '', complete: (a: string) => a !== '', grade: gradePredictOutput, View: PredictOutputView,
  }),
  'bucket-map': def({
    id: 'bucket-map', schema: bucketMapSchema, promptKey: 'promptBuckets',
    initial: () => ({}), complete: () => true, grade: gradeBucketMap, View: BucketMapView,
  }),
  'lookup-trace': def({
    id: 'lookup-trace', schema: lookupTraceSchema, promptKey: 'promptLookups',
    initial: (q, steps): LookupRow[] => lookupRows(q, steps).map(() => ({ role: '', where: '' })),
    complete: (rows) => rows.every((r) => r.role && r.where), grade: gradeLookupTrace, View: LookupTraceView,
  }),
} satisfies { [K in QuestionTypeId]: QuestionType<Extract<Question, { type: K }>, never, never> | object };

/** The player handles answers opaquely, so it sees every type through unknown. */
export const questionType = (q: Question) => registry[q.type] as unknown as QuestionType<Question, unknown, unknown>;
