// Type 7: the Scope Manager's replies are blanked out; put the right reply in each blank.
import { z } from 'zod';
import { format, type Step } from '@scope/engine';
import { baseQuestion, MisconceptionId, Text, type MisconceptionId as MId } from '../content/schema';
import { diagnose, expectedWhere, lookupRows } from './lookupTrace';
import { uniq, type Grader } from './types';

export const completeConversationSchema = baseQuestion.extend({
  type: z.literal('complete-conversation'),
  names: z.array(z.string()).optional(),
  /** wrong replies the Scope Manager never gives */
  distractors: z.array(z.object({ text: Text, misconceptionIds: z.array(MisconceptionId).min(1) })).min(1),
});
export type CompleteConversationQ = z.infer<typeof completeConversationSchema>;
export const MAX_BLANKS = 6;

/** Each blank: the Engine's question (ask) and the Scope Manager reply step that is hidden. */
export function blanks(q: CompleteConversationQ, steps: Step[]) {
  return lookupRows({ ...q, type: 'lookup-trace' }, steps).slice(0, MAX_BLANKS).map((l) => ({ lookup: l, ask: l.stepIndex, reply: l.stepIndex + 1 }));
}

/** Option ids: `s<stepIndex>` for a real reply, `d<i>` for a distractor. */
export function replyOptions(q: CompleteConversationQ, steps: Step[]): string[] {
  const seen = new Set<string>();
  const real = blanks(q, steps).map((b) => b.reply).filter((k) => {
    const t = format(steps[k]!.msg, 'en');
    return !seen.has(t) && !!seen.add(t);
  });
  return [...real.map((k) => `s${k}`), ...q.distractors.map((_, i) => `d${i}`)].sort((a, b) => optText(q, steps, a, 'en').localeCompare(optText(q, steps, b, 'en')));
}

export function optText(q: CompleteConversationQ, steps: Step[], id: string, lang: 'az' | 'en'): string {
  const n = Number(id.slice(1));
  return id[0] === 's' ? format(steps[n]!.msg, lang) : (q.distractors[n]?.text[lang] ?? '?');
}

export const gradeCompleteConversation: Grader<CompleteConversationQ, string[], string[]> = (q, answer, steps) => {
  const bs = blanks(q, steps);
  const exp = bs.map((b) => `s${b.reply}`);
  const got = bs.map((_, i) => answer[i] ?? '');
  const same = (a: string, b: string) => a !== '' && b !== '' && optText(q, steps, a, 'en') === optText(q, steps, b, 'en');
  const ids: MId[] = [];
  let firstMistake = null;
  bs.forEach((b, i) => {
    if (same(exp[i]!, got[i]!)) return;
    firstMistake ??= { index: i, stepIndex: b.reply, expected: optText(q, steps, exp[i]!, 'en'), got: got[i] ? optText(q, steps, got[i]!, 'en') : '' };
    const g = got[i]!;
    if (g[0] === 'd') ids.push(...(q.distractors[Number(g.slice(1))]?.misconceptionIds ?? []));
    else if (g[0] === 's') {
      // a real reply from another blank: diagnose it like a lookup-trace row with that reply's outcome
      const other = bs.find((x) => `s${x.reply}` === g);
      const id = other && diagnose(b.lookup, { role: b.lookup.role, where: expectedWhere(other.lookup) }, steps);
      if (id) ids.push(id);
    }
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
