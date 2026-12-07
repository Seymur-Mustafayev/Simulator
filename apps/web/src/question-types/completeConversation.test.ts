import { describe, expect, it } from 'vitest';
import { blanks, gradeCompleteConversation, optText, replyOptions, type CompleteConversationQ } from './completeConversation';
import { baseFields, run } from './testUtil';

const code = "var x = 'global';\nfunction show() {\n  console.log(x);\n}\nfunction run() {\n  var x = 'local';\n  show();\n}\nrun();";
const q: CompleteConversationQ = {
  ...baseFields(code), type: 'complete-conversation', names: ['x'],
  distractors: [{ text: { az: 'x yoxdur.', en: 'There is no x.' }, misconceptionIds: ['let-not-hoisted'] }],
};
const steps = run(code);
const right = () => blanks(q, steps).map((b) => `s${b.reply}`);

describe('complete-conversation grader', () => {
  it('blanks the Scope Manager replies and offers each distinct reply once plus distractors', () => {
    expect(blanks(q, steps).map((b) => steps[b.reply]!.speaker)).toEqual(['SM', 'SM', 'SM']);
    const opts = replyOptions(q, steps);
    expect(opts).toContain('d0');
    expect(new Set(opts.map((o) => optText(q, steps, o, 'en'))).size).toBe(opts.length);
    expect(gradeCompleteConversation(q, right(), steps)).toMatchObject({ correct: true, misconceptionIds: [] });
  });

  it("answering show's lookup with run's reply → dynamic-scope-confusion", () => {
    const a = right();
    a[2] = a[1]!; // "found in run's bucket"
    const r = gradeCompleteConversation(q, a, steps);
    expect(r.misconceptionIds).toEqual(['dynamic-scope-confusion']);
    expect(r.firstMistake).toMatchObject({ index: 2, stepIndex: blanks(q, steps)[2]!.reply });
  });

  it('a distractor reply → its misconceptions', () => {
    const a = right();
    a[0] = 'd0';
    expect(gradeCompleteConversation(q, a, steps).misconceptionIds).toEqual(['let-not-hoisted']);
  });

  it('TDZ blank answered with the outer reply → let-not-hoisted', () => {
    const t: CompleteConversationQ = { ...q, code: 'let a = 1;\n{\n  console.log(a);\n  let a = 2;\n}', names: ['a'] };
    const s = run(t.code);
    const b = blanks(t, s);
    expect(gradeCompleteConversation(t, [`s${b[0]!.reply}`, `s${b[0]!.reply}`], s).misconceptionIds).toEqual(['let-not-hoisted']);
  });

  it('an empty blank falls back to the question misconceptions', () => {
    expect(gradeCompleteConversation(q, [], steps).misconceptionIds).toEqual(['shadowing-lookup-order']);
  });
});
