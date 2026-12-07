// Plugin registry: each question type = { schema, View, grade } plus how to start/complete an answer.
import type { ComponentType, Dispatch, SetStateAction } from 'react';
import { compilationPlan, format, type Lang, type Step } from '@scope/engine';
import { tr } from '../i18n';
import type { z } from 'zod';
import type { Question, QuestionTypeId } from '../content/bank';
import type { GradeResult, Grader } from './types';
import { engineOutput, gradePredictOutput, predictOutputSchema } from './predictOutput';
import { bucketMapSchema, expectedBuckets, gradeBucketMap } from './bucketMap';
import { bucketsAt, gradeLookupTrace, lookupRows, lookupTraceSchema, type LookupRow } from './lookupTrace';
import { PredictOutputView } from './PredictOutputView';
import { BucketMapView } from './BucketMapView';
import { LookupTraceView } from './LookupTraceView';
import { events, gradeStepOrder, stepOrderSchema, tokenLabel, type OrderTrace } from './stepOrder';
import { expectedError, gradeSpotError, spotErrorSchema, type SpotAnswer } from './spotError';
import { blanks, completeConversationSchema, gradeCompleteConversation, optText } from './completeConversation';
import { StepOrderView } from './StepOrderView';
import { SpotErrorView } from './SpotErrorView';
import { CompleteConversationView } from './CompleteConversationView';
import { expectedOutputs, gradeWriteCode, isFresh, writeCodeSchema, type CodeAnswer } from './writeCode';
import { WriteCodeView } from './WriteCodeView';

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
  promptKey: 'promptPredict' | 'promptBuckets' | 'promptLookups' | 'promptOrder' | 'promptSpot' | 'promptConvo' | 'promptCode';
  /** the view has its own editor, so the player hides the read-only code */
  editsCode?: boolean;
  initial: (q: Q, steps: Step[]) => A;
  /** the correct answer, used by "show the answer" */
  solution: (q: Q, steps: Step[]) => A;
  complete: (a: A) => boolean;
  grade: Grader<Q, A, T>;
  View: ComponentType<ViewProps<Q, A, T>>;
  /** first mistake in the learner's language, for the feedback card (default: the grader's strings) */
  describe?: (q: Q, steps: Step[], r: GradeResult<T>, lang: Lang) => { expected: string; got: string };
}

const OUTCOME_KEY = { tdz: 'outTdz', miss: 'outMiss', accidentalGlobal: 'outGlobal' } as const;

const def = <Q, A, T>(t: QuestionType<Q, A, T>) => t;

const registry = {
  'predict-output': def({
    id: 'predict-output', schema: predictOutputSchema, promptKey: 'promptPredict',
    initial: () => '', solution: (_q, steps) => engineOutput(steps), complete: (a: string) => a !== '', grade: gradePredictOutput, View: PredictOutputView,
  }),
  'bucket-map': def({
    id: 'bucket-map', schema: bucketMapSchema, promptKey: 'promptBuckets',
    initial: () => ({}), solution: (_q, steps) => expectedBuckets(steps), complete: () => true, grade: gradeBucketMap, View: BucketMapView,
    describe: (_q, steps, r, lang) => {
      const b = compilationPlan(steps)[r.firstMistake!.index]!;
      const name = `${b.emoji} ${format(b.label, lang)}: `;
      return { expected: name + (r.firstMistake!.expected || '∅'), got: name + (r.firstMistake!.got || '∅') };
    },
  }),
  'lookup-trace': def({
    id: 'lookup-trace', schema: lookupTraceSchema, promptKey: 'promptLookups',
    initial: (q, steps): LookupRow[] => lookupRows(q, steps).map(() => ({ role: '', where: '' })),
    solution: (q, steps) => gradeLookupTrace(q, [], steps).expectedTrace,
    complete: (rows) => rows.every((r) => r.role && r.where), grade: gradeLookupTrace, View: LookupTraceView,
    describe: (q, steps, r, lang) => {
      const i = r.firstMistake!.index, l = lookupRows(q, steps)[i]!;
      const show = (row?: LookupRow) => {
        if (!row) return '—';
        const b = bucketsAt(steps, l).find((x) => x.id === row.where);
        const where = b ? `${b.emoji} ${format(b.label, lang)}` : row.where in OUTCOME_KEY ? tr(lang, OUTCOME_KEY[row.where as keyof typeof OUTCOME_KEY]) : '—';
        return `${l.name}: ${row.role ? row.role.toUpperCase() : '—'}, ${where}`;
      };
      return { expected: show(r.expectedTrace[i]), got: show(r.userTrace[i]) };
    },
  }),
  'step-order': def({
    id: 'step-order', schema: stepOrderSchema, promptKey: 'promptOrder',
    initial: (): string[] => [], solution: (q, steps) => events(q, steps).map((e) => e.id),
    complete: (ids) => ids.length > 0, grade: gradeStepOrder, View: StepOrderView,
    describe: (_q, _s, r: GradeResult<OrderTrace>, lang) => ({
      expected: r.expectedTrace.tokens.map((x) => tokenLabel(x, lang)).join('\n'),
      got: r.userTrace.tokens.map((x) => tokenLabel(x, lang)).join('\n'),
    }),
  }),
  'spot-error': def({
    id: 'spot-error', schema: spotErrorSchema, promptKey: 'promptSpot',
    initial: (): SpotAnswer => ({ kind: '', line: null }), solution: (_q, steps) => expectedError(steps),
    complete: (a) => a.kind === 'none' || (a.kind !== '' && a.line !== null), grade: gradeSpotError, View: SpotErrorView,
    describe: (_q, _s, r, lang) => {
      const show = (a: SpotAnswer) => (a.kind === 'none' ? tr(lang, 'noError') : `${a.kind || '—'}, ${tr(lang, 'errorLine').toLowerCase()} ${a.line ?? '—'}`);
      return { expected: show(r.expectedTrace), got: show(r.userTrace) };
    },
  }),
  'complete-conversation': def({
    id: 'complete-conversation', schema: completeConversationSchema, promptKey: 'promptConvo',
    initial: (q, steps): string[] => blanks(q, steps).map(() => ''), solution: (q, steps) => blanks(q, steps).map((b) => `s${b.reply}`),
    complete: (a) => a.every(Boolean), grade: gradeCompleteConversation, View: CompleteConversationView,
    describe: (q, steps, r, lang) => {
      const i = r.firstMistake!.index, g = r.userTrace[i];
      return { expected: optText(q, steps, r.expectedTrace[i]!, lang), got: g ? optText(q, steps, g, lang) : '—' };
    },
  }),
  'write-code': def({
    id: 'write-code', schema: writeCodeSchema, promptKey: 'promptCode', editsCode: true,
    initial: (q): CodeAnswer => ({ code: q.code, runs: null, ranFor: '' }),
    solution: (q): CodeAnswer => ({ code: q.solution, runs: expectedOutputs(q), ranFor: q.solution }),
    complete: isFresh, grade: gradeWriteCode, View: WriteCodeView,
  }),
} satisfies { [K in QuestionTypeId]: QuestionType<Extract<Question, { type: K }>, never, never> | object };

/** The player handles answers opaquely, so it sees every type through unknown. */
export const questionType = (q: Question) => registry[q.type] as unknown as QuestionType<Question, unknown, unknown>;
