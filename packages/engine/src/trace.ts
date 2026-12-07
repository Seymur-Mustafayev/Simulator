// Read the ground-truth trace the way graders need it. Everything comes from message keys/params.
import { format, isMsg } from './messages/catalog';
import type { BucketSnap, Msg, Range, Step } from './types';

export function consoleOutput(steps: Step[]): string[] {
  return steps.filter((s) => s.msg.key === 'console.out').map((s) => String(s.msg.params.text));
}

export interface Outcome {
  /** kind: a JS error name, 'SyntaxError', or the simulator's own 'Limit' / 'Unsupported' / 'TooManySteps'. */
  error: { kind: string; message: string; line: number } | null;
}

export function outcome(steps: Step[]): Outcome {
  const syntax = steps.find((s) => s.msg.key === 'compiler.syntaxError');
  if (syntax) return { error: { kind: 'SyntaxError', message: String(syntax.msg.params.message), line: syntax.line } };
  const last = steps[steps.length - 1];
  if (!last || last.kind !== 'error') return { error: null };
  const { key, params } = last.msg;
  if (key === 'engine.uncaught' || key === 'engine.stopped') {
    return { error: { kind: String(params.errorKind), message: format(params.message as Msg, 'en'), line: last.line } };
  }
  return { error: { kind: key === 'engine.tooManySteps' ? 'TooManySteps' : 'Internal', message: format(last.msg, 'en'), line: last.line } };
}

/** Bucket plan at the end of compilation (dashed buckets), or [] if the code did not parse. */
export function compilationPlan(steps: Step[]): BucketSnap[] {
  return steps.find((s) => s.msg.key === 'compiler.planDone')?.buckets ?? [];
}

export type LookupResult = 'found' | 'tdz' | 'miss' | 'builtin' | 'accidentalGlobal' | 'strictMiss' | 'typeofUndeclared';
export interface Lookup {
  /** index of the Engine "ask" step; the Scope Manager answer is the next step */
  stepIndex: number;
  name: string;
  role: 'source' | 'target';
  result: LookupResult;
  /** runtime bucket id (I0 = global) where the name resolved, else null */
  foundIn: string | null;
  /** bucket ids checked, innermost first (ends with foundIn when found) */
  path: string[];
  line: number;
  hl: Range | null;
}

const ASK: Record<string, 'source' | 'target'> = { 'engine.source.ask': 'source', 'engine.typeof.ask': 'source', 'engine.target.ask': 'target' };
const RESULT: Record<string, LookupResult> = {
  'sm.source.found': 'found', 'sm.target.found': 'found', 'sm.source.tdz': 'tdz', 'sm.source.miss': 'miss',
  'sm.source.builtin': 'builtin', 'sm.target.accidentalGlobal': 'accidentalGlobal', 'sm.target.strictMiss': 'strictMiss',
  'sm.typeof.undeclared': 'typeofUndeclared',
};
const refId = (m: unknown) => (isMsg(m as Msg) ? String((m as Msg).params.id) : null);

export function lookups(steps: Step[]): Lookup[] {
  const out: Lookup[] = [];
  steps.forEach((s, i) => {
    const role = ASK[s.msg.key];
    const answer = steps[i + 1];
    if (!role || !answer) return;
    const result = RESULT[answer.msg.key];
    if (!result) return;
    const chain = answer.msg.params.chain as Msg | undefined;
    const path = chain ? ((chain.params.path as Msg[]) ?? []).map((r) => String(r.params.id)) : [];
    const found = chain?.key === 'chain.found' ? refId(chain.params.found) : null;
    out.push({ stepIndex: i, name: String(s.msg.params.name), role, result, foundIn: found, path, line: s.line, hl: s.hl ?? null });
  });
  return out;
}
