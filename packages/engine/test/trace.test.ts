import { describe, expect, it } from 'vitest';
import { simulate } from '../src';
import { compilationPlan, consoleOutput, lookups, outcome } from '../src/trace';

describe('trace helpers', () => {
  it('collects console output', () => {
    expect(consoleOutput(simulate("console.log('a', 1);\nconsole.warn([1]);"))).toEqual(['a 1', '[1]']);
  });

  it('reports runtime errors, syntax errors, limits and clean runs', () => {
    expect(outcome(simulate('console.log(b);\nlet b = 1;'))).toEqual({ error: { kind: 'ReferenceError', message: "Cannot access 'b' before initialization", line: 1 } });
    expect(outcome(simulate('const k = 1;\nk = 2;'))).toEqual({ error: { kind: 'TypeError', message: 'Assignment to constant variable.', line: 2 } });
    expect(outcome(simulate('let a = 1;\nlet a = 2;')).error?.kind).toBe('SyntaxError');
    expect(outcome(simulate('while (true) {}')).error?.kind).toBe('Limit');
    expect(outcome(simulate('class A {}')).error?.kind).toBe('Unsupported');
    expect(outcome(simulate('var x = 1;'))).toEqual({ error: null });
  });

  it('returns the compilation plan: buckets with their declared names', () => {
    const plan = compilationPlan(simulate('var a = 1;\nfunction f(p) {\n  let b;\n}\n'));
    expect(plan.map((b) => [b.id, b.parent, b.vars.map((v) => v.name + ':' + v.kind)])).toEqual([
      ['L0', null, ['a:var', 'f:function']],
      ['L1', 'L0', ['p:param', 'b:let']],
    ]);
  });

  it('lists every lookup with role, resolution and bucket', () => {
    const steps = simulate("var x = 1;\nfunction f() {\n  y = x;\n}\nf();\nconsole.log(typeof z);\n");
    expect(lookups(steps).map(({ name, role, result, foundIn }) => [name, role, result, foundIn])).toEqual([
      ['x', 'target', 'found', 'I0'],
      ['f', 'source', 'found', 'I0'],
      ['y', 'target', 'accidentalGlobal', null],
      ['x', 'source', 'found', 'I0'],
      ['console', 'source', 'builtin', null],
      ['z', 'source', 'typeofUndeclared', null],
    ]);
  });

  it('marks TDZ and strict-mode misses', () => {
    expect(lookups(simulate('console.log(v);\nlet v;')).map((l) => l.result)).toEqual(['builtin', 'tdz']);
    expect(lookups(simulate('q = 1;', { strict: true })).map((l) => l.result)).toEqual(['strictMiss']);
  });
});
