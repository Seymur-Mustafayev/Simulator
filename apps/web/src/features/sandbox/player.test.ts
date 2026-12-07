import { describe, expect, it } from 'vitest';
import { buildGroups, simulate } from '@scope/engine';
import { focus, position, snap, stepTo } from './player';

const steps = simulate('function f(a) {\n  return a;\n}\nconsole.log(f(1));\n');
const g = buildGroups(steps);
const n = steps.length;

describe('player navigation', () => {
  it('snaps to the end of the unit in group/sub mode and not in step mode', () => {
    expect(snap(0, 'group', g, n)).toBe(g.groups[0]!.last);
    expect(snap(0, 'sub', g, n)).toBe(g.subs[0]!.last);
    expect(snap(3, 'step', g, n)).toBe(3);
    expect(snap(999, 'step', g, n)).toBe(n - 1);
  });

  it('walks every unit forward and stops at the edges', () => {
    for (const mode of ['group', 'sub', 'step'] as const) {
      let idx = snap(0, mode, g, n);
      let moves = 0;
      for (let next = stepTo(idx, 1, mode, g, n); next !== null; next = stepTo(idx, 1, mode, g, n)) { idx = next; moves++; }
      expect(moves).toBe(position(0, mode, g, n)[1] - 1);
      expect(idx).toBe(n - 1);
      expect(stepTo(snap(0, mode, g, n), -1, mode, g, n)).toBeNull();
    }
  });

  it('focuses the exact fragment in step mode and whole section in group mode', () => {
    const call = steps.findIndex((s) => s.msg.key === 'engine.call');
    expect(focus(steps, g, 'step', call).range).toEqual(steps[call]!.hl);
    const r = focus(steps, g, 'group', call);
    expect([r.lo, r.hi, r.range]).toEqual([4, 4, null]);
  });
});
