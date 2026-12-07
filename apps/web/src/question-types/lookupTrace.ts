// Type 3: for each variable lookup, is it a SOURCE or TARGET, and where does the Scope Manager find it?
import { z } from 'zod';
import { lookups, type BucketSnap, type Lookup, type Step } from '@scope/engine';
import { baseQuestion, type MisconceptionId } from '../content/schema';
import { uniq, type Grader } from './types';

export const lookupTraceSchema = baseQuestion.extend({
  type: z.literal('lookup-trace'),
  /** only ask about lookups of these names (default: all) */
  names: z.array(z.string()).optional(),
});
export type LookupTraceQ = z.infer<typeof lookupTraceSchema>;

/** Non-bucket outcomes a learner can pick; strict-mode misses count as 'miss'. */
export const OUTCOMES = ['tdz', 'miss', 'accidentalGlobal'] as const;
export interface LookupRow { role: 'source' | 'target' | ''; where: string }
export const MAX_ROWS = 10;

export function lookupRows(q: LookupTraceQ, steps: Step[]): Lookup[] {
  return lookups(steps).filter((l) => l.result !== 'builtin' && (!q.names || q.names.includes(l.name))).slice(0, MAX_ROWS);
}

/** Buckets alive when the Scope Manager answers this lookup — the learner picks one of them. */
export const bucketsAt = (steps: Step[], l: Lookup): BucketSnap[] => steps[l.stepIndex + 1]?.buckets ?? [];

export const expectedWhere = (l: Lookup) => (l.result === 'found' ? (l.foundIn ?? '') : l.result === 'strictMiss' ? 'miss' : l.result);
const isOutcome = (w: string) => (OUTCOMES as readonly string[]).includes(w);

export function diagnose(l: Lookup, got: LookupRow, steps: Step[]): MisconceptionId | null {
  if (got.role !== l.role) return 'target-vs-source';
  const exp = expectedWhere(l);
  if (exp === 'tdz') return isOutcome(got.where) ? 'tdz-vs-undefined' : 'let-not-hoisted';
  if (exp === 'accidentalGlobal' || got.where === 'accidentalGlobal') return 'accidental-global';
  if (isOutcome(got.where)) return null;
  // got a bucket: is it on the lexical chain (shadowing) or only on the call stack (dynamic scope)?
  const snap = bucketsAt(steps, l);
  const byId = new Map(snap.map((b) => [b.id, b]));
  const chain: string[] = [];
  for (let id: string | null | undefined = l.path[0]; id; id = byId.get(id)?.parent) chain.push(id);
  return chain.includes(got.where) ? 'shadowing-lookup-order' : 'dynamic-scope-confusion';
}

export const gradeLookupTrace: Grader<LookupTraceQ, LookupRow[], LookupRow[]> = (q, answer, steps) => {
  const rows = lookupRows(q, steps);
  const exp: LookupRow[] = rows.map((l) => ({ role: l.role, where: expectedWhere(l) }));
  const got: LookupRow[] = rows.map((_, i) => answer[i] ?? { role: '', where: '' });
  const ids: MisconceptionId[] = [];
  let firstMistake = null;
  rows.forEach((l, i) => {
    const e = exp[i]!, g = got[i]!;
    if (e.role === g.role && e.where === g.where) return;
    firstMistake ??= { index: i, stepIndex: l.stepIndex, expected: `${e.role} ${e.where}`, got: `${g.role} ${g.where}` };
    const id = diagnose(l, g, steps);
    if (id) ids.push(id);
  });
  const correct = firstMistake === null;
  return {
    correct,
    firstMistake,
    misconceptionIds: correct ? [] : ids.length ? uniq(ids) : q.misconceptionIds,
    expectedTrace: exp,
    userTrace: got,
  };
};
