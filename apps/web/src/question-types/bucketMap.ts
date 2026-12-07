// Type 2: which names does compilation put into which bucket?
import { z } from 'zod';
import { compilationPlan, type BucketSnap, type Step } from '@scope/engine';
import { baseQuestion, type MisconceptionId } from '../content/schema';
import { uniq, type Grader } from './types';

export const bucketMapSchema = baseQuestion.extend({
  type: z.literal('bucket-map'),
  /** names to offer that are NOT declared (e.g. an accidental global), to tempt the learner */
  extraNames: z.array(z.string()).default([]),
});
export type BucketMapQ = z.infer<typeof bucketMapSchema>;
/** plan bucket id → names the learner placed there */
export type BucketAnswer = Record<string, string[]>;

const FN_LABELS = new Set(['label.global', 'label.fn', 'label.arrowFn', 'label.anonFn']);
const isFnBucket = (b: BucketSnap) => FN_LABELS.has(b.label.key);
const sorted = (xs: string[] = []) => [...xs].sort();

export function expectedBuckets(steps: Step[]): BucketAnswer {
  return Object.fromEntries(compilationPlan(steps).map((b) => [b.id, sorted(b.vars.map((v) => v.name))]));
}

export function namePool(q: BucketMapQ, steps: Step[]): string[] {
  return uniq([...compilationPlan(steps).flatMap((b) => b.vars.map((v) => v.name)), ...q.extraNames]).sort();
}

export const gradeBucketMap: Grader<BucketMapQ, BucketAnswer, BucketAnswer> = (q, answer, steps) => {
  const plan = compilationPlan(steps);
  const exp = expectedBuckets(steps);
  const got: BucketAnswer = Object.fromEntries(plan.map((b) => [b.id, sorted(answer[b.id])]));
  const byId = new Map(plan.map((b) => [b.id, b]));
  const isAncestor = (outer: string, inner: string) => {
    for (let p = byId.get(inner)?.parent; p; p = byId.get(p)?.parent) if (p === outer) return true;
    return false;
  };
  const decls = (n: string) => plan.flatMap((b) => b.vars.filter((v) => v.name === n).map((v) => ({ b, kind: v.kind })));
  const placedAnywhere = (n: string) => Object.values(got).some((xs) => xs.includes(n));

  const ids: MisconceptionId[] = [];
  let firstMistake = null;
  for (const [index, b] of plan.entries()) {
    const e = exp[b.id] ?? [], g = got[b.id] ?? [];
    if (e.join() === g.join()) continue;
    firstMistake ??= { index, stepIndex: steps.findIndex((s) => s.msg.key === 'compiler.planDone'), expected: e.join(', '), got: g.join(', ') };
    for (const n of g.filter((x) => !e.includes(x))) {
      const ds = decls(n);
      if (!ds.length) ids.push('assignment-vs-declaration');
      else if (ds.some((d) => d.kind === 'var') && !isFnBucket(b)) ids.push('var-function-scoped-vs-block');
      else if (ds.some((d) => d.kind !== 'var' && isAncestor(b.id, d.b.id))) ids.push('var-function-scoped-vs-block');
    }
    for (const n of e.filter((x) => !g.includes(x) && !placedAnywhere(x))) {
      const kind = b.vars.find((v) => v.name === n)?.kind;
      if (kind === 'let' || kind === 'const' || kind === 'class') ids.push('let-not-hoisted');
      else if (kind === 'function') ids.push('function-hoisting-vs-expression');
    }
  }
  const correct = firstMistake === null;
  return {
    correct,
    firstMistake,
    misconceptionIds: correct ? [] : ids.length ? uniq(ids) : q.misconceptionIds,
    expectedTrace: exp,
    userTrace: got,
  };
};
