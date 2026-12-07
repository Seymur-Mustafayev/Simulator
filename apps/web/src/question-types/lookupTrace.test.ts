import { describe, expect, it } from 'vitest';
import { gradeLookupTrace, lookupRows, type LookupRow, type LookupTraceQ } from './lookupTrace';
import { baseFields, run } from './testUtil';

const q = (code: string, names?: string[]): LookupTraceQ => ({ ...baseFields(code), type: 'lookup-trace', ...(names ? { names } : {}) });
const solve = (lq: LookupTraceQ, steps: ReturnType<typeof run>): LookupRow[] =>
  gradeLookupTrace(lq, [], steps).expectedTrace;

describe('lookup-trace grader', () => {
  const dyn = q("var x = 'global';\nfunction show() { console.log(x); }\nfunction run() { var x = 'local'; show(); }\nrun();", ['x']);
  const dynSteps = run(dyn.code);

  it('builds rows from the engine lookups, skipping builtins and other names', () => {
    expect(lookupRows(dyn, dynSteps).map((l) => `${l.role}:${l.name}`)).toEqual(['target:x', 'target:x', 'source:x']);
    expect(gradeLookupTrace(dyn, solve(dyn, dynSteps), dynSteps)).toMatchObject({ correct: true, misconceptionIds: [] });
  });

  it("picking the caller's bucket → dynamic-scope-confusion", () => {
    const ans = solve(dyn, dynSteps);
    const runBucket = ans[1]!.where; // where run's own x lives
    ans[2] = { role: 'source', where: runBucket };
    const r = gradeLookupTrace(dyn, ans, dynSteps);
    expect(r.misconceptionIds).toEqual(['dynamic-scope-confusion']);
    expect(r.firstMistake).toMatchObject({ index: 2, stepIndex: lookupRows(dyn, dynSteps)[2]!.stepIndex });
  });

  it('wrong role → target-vs-source', () => {
    const ans = solve(dyn, dynSteps);
    ans[0] = { ...ans[0]!, role: 'source' };
    expect(gradeLookupTrace(dyn, ans, dynSteps).misconceptionIds).toEqual(['target-vs-source']);
  });

  it('TDZ read answered with the outer bucket → let-not-hoisted; with "not found" → tdz-vs-undefined', () => {
    const t = q('let a = 1;\n{\n  console.log(a);\n  let a = 2;\n}', ['a']);
    const steps = run(t.code);
    const ans = solve(t, steps);
    expect(ans[1]).toEqual({ role: 'source', where: 'tdz' });
    expect(gradeLookupTrace(t, [ans[0]!, { role: 'source', where: ans[0]!.where }], steps).misconceptionIds).toEqual(['let-not-hoisted']);
    expect(gradeLookupTrace(t, [ans[0]!, { role: 'source', where: 'miss' }], steps).misconceptionIds).toEqual(['tdz-vs-undefined']);
  });

  it('undeclared assignment answered "not found" → accidental-global (and strict mode expects miss)', () => {
    const code = 'function f() { y = 1; }\nf();';
    const sloppy = run(code);
    expect(solve(q(code, ['y']), sloppy)).toEqual([{ role: 'target', where: 'accidentalGlobal' }]);
    expect(gradeLookupTrace(q(code, ['y']), [{ role: 'target', where: 'miss' }], sloppy).misconceptionIds).toEqual(['accidental-global']);
    const strict = run(code, true);
    expect(gradeLookupTrace(q(code, ['y']), [{ role: 'target', where: 'accidentalGlobal' }], strict).misconceptionIds).toEqual(['accidental-global']);
  });

  it('shadowed name answered with the outer bucket → shadowing-lookup-order', () => {
    const s = q("var n = 1;\nfunction f() { var n = 2; console.log(n); }\nf();", ['n']);
    const steps = run(s.code);
    const ans = solve(s, steps);
    ans[2] = { role: 'source', where: ans[0]!.where };
    expect(gradeLookupTrace(s, ans, steps).misconceptionIds).toEqual(['shadowing-lookup-order']);
  });
});
