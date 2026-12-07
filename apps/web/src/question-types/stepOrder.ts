// Type 4: put the execution events (lookups, console output, the error) in the order the engine does them.
import { z } from 'zod';
import { consoleOutput, lookups, outcome, type Step } from '@scope/engine';
import { baseQuestion, MisconceptionId, type MisconceptionId as MId } from '../content/schema';
import { tr } from '../i18n';
import { uniq, type Grader } from './types';

export function tokenLabel(token: string, lang: 'az' | 'en'): string {
  const [kind, ...rest] = token.split(':');
  const v = rest.join(':');
  if (kind === 'out') return `🖨 ${tr(lang, 'tokOut')}: ${v}`;
  if (kind === 'err') return `⚠ ${tr(lang, 'tokErr')}: ${v}`;
  return `${kind!.toUpperCase()} ${v}`;
}

/** token: `source:x` / `target:x` (a lookup), `out:<text>` (console line), `err:<Kind>` (uncaught error) */
const Token = z.string().regex(/^(source|target|out|err):.+$/);

export const stepOrderSchema = baseQuestion.extend({
  type: z.literal('step-order'),
  /** only lookups of these names become cards (default: all) */
  names: z.array(z.string()).optional(),
  /** fake cards that never happen */
  distractors: z.array(z.object({ token: Token, misconceptionIds: z.array(MisconceptionId).min(1) })).default([]),
});
export type StepOrderQ = z.infer<typeof stepOrderSchema>;
export interface Card { id: string; token: string; stepIndex: number | null }
export const MAX_EVENTS = 8;

export function events(q: StepOrderQ, steps: Step[]): Card[] {
  const outs = consoleOutput(steps);
  const ev: Card[] = [];
  let o = 0;
  steps.forEach((s, i) => {
    if (s.msg.key === 'console.out') ev.push({ id: `e${ev.length}`, token: `out:${outs[o++]}`, stepIndex: i });
  });
  for (const l of lookups(steps)) {
    if (l.result !== 'builtin' && (!q.names || q.names.includes(l.name))) ev.push({ id: `e${ev.length}`, token: `${l.role}:${l.name}`, stepIndex: l.stepIndex });
  }
  const err = outcome(steps).error;
  if (err) ev.push({ id: `e${ev.length}`, token: `err:${err.kind}`, stepIndex: steps.length - 1 });
  return ev.sort((a, b) => a.stepIndex! - b.stepIndex!);
}

/** All cards the learner can pick from: real events + distractors, in a stable shuffled-looking order. */
export function cardPool(q: StepOrderQ, steps: Step[]): Card[] {
  const all = [...events(q, steps), ...q.distractors.map((d, i) => ({ id: `d${i}`, token: d.token, stepIndex: null }))];
  return all.sort((a, b) => a.token.localeCompare(b.token) || a.id.localeCompare(b.id));
}

/** Longest common subsequence as a membership mask over both sequences. */
export function lcs(a: string[], b: string[]): { inA: boolean[]; inB: boolean[] } {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) t[i]![j] = a[i] === b[j] ? t[i + 1]![j + 1]! + 1 : Math.max(t[i + 1]![j]!, t[i]![j + 1]!);
  const inA = a.map(() => false), inB = b.map(() => false);
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { inA[i++] = true; inB[j++] = true; } else if (t[i + 1]![j]! >= t[i]![j + 1]!) i++; else j++;
  }
  return { inA, inB };
}

export interface OrderTrace { tokens: string[]; status: ('ok' | 'missing' | 'extra' | 'moved')[] }

export const gradeStepOrder: Grader<StepOrderQ, string[], OrderTrace> = (q, answer, steps) => {
  const ev = events(q, steps);
  const pool = new Map(cardPool(q, steps).map((c) => [c.id, c]));
  const exp = ev.map((c) => c.token);
  const got = answer.map((id) => pool.get(id)?.token ?? '?');
  const { inA, inB } = lcs(exp, got);
  const left = [...exp];
  const gotStatus = got.map((t, j) => {
    if (inB[j]) return 'ok' as const;
    const k = left.indexOf(t);
    if (k >= 0) { left.splice(k, 1); return 'moved' as const; }
    return 'extra' as const;
  });
  const expStatus = exp.map((t, i) => (inA[i] ? 'ok' as const : got.includes(t) ? 'moved' as const : 'missing' as const));
  const correct = exp.join('\n') === got.join('\n');

  const ids: MId[] = [];
  answer.forEach((id, j) => {
    if (gotStatus[j] === 'extra') ids.push(...(q.distractors[Number(id.slice(1))]?.misconceptionIds ?? []));
    // a SOURCE/TARGET of the same statement swapped: `var c = b` reads b before writing c
    const role = got[j]!.split(':')[0];
    const opposite = (t?: string) => !!t && /^(source|target):/.test(t) && t.split(':')[0] !== role;
    if (gotStatus[j] === 'moved' && /^(source|target)$/.test(role!) && (opposite(got[j - 1]) || opposite(got[j + 1]))) ids.push('target-vs-source');
  });
  let i = 0;
  while (i < exp.length && exp[i] === got[i]) i++;
  return {
    correct,
    firstMistake: correct ? null : { index: i, stepIndex: ev[i]?.stepIndex ?? null, expected: exp[i] ?? '', got: got[i] ?? '' },
    misconceptionIds: correct ? [] : ids.length ? uniq(ids) : q.misconceptionIds,
    expectedTrace: { tokens: exp, status: expStatus },
    userTrace: { tokens: got, status: gotStatus },
  };
};
