// Navigation over steps in the three view modes; pure port of the legacy go()/stepTo() logic.
import type { Grouping, Range, Step } from '@scope/engine';
import type { ViewMode } from '../../settings';

/** Snap a step index to the last step of its unit (group / small part) in the given mode. */
export function snap(n: number, mode: ViewMode, g: Grouping, total: number): number {
  n = Math.max(0, Math.min(total - 1, n));
  if (mode === 'group') return g.groups[g.groupOf[n]!]!.last;
  if (mode === 'sub') return g.subs[g.subOf[n]!]!.last;
  return n;
}

/** Position of idx in its mode: [unit index, unit count]. */
export function position(idx: number, mode: ViewMode, g: Grouping, total: number): [number, number] {
  if (mode === 'group') return [g.groupOf[idx]!, g.groups.length];
  if (mode === 'sub') return [g.subOf[idx]!, g.subs.length];
  return [idx, total];
}

/** Step index after moving one unit in `dir`, or null at the edge. */
export function stepTo(idx: number, dir: 1 | -1, mode: ViewMode, g: Grouping, total: number): number | null {
  const [pos, count] = position(idx, mode, g, total);
  const next = pos + dir;
  if (next < 0 || next >= count) return null;
  if (mode === 'group') return g.groups[next]!.last;
  if (mode === 'sub') return g.subs[next]!.last;
  return next;
}

/** Lines to mark and the exact fragment to highlight for the current position. */
export function focus(steps: Step[], g: Grouping, mode: ViewMode, idx: number): { lo: number; hi: number; range: Range | null } {
  const s = steps[idx]!;
  let lo = s.line, hi = s.line;
  let range: Range | null = null;
  if (mode === 'group') {
    const last = steps[g.groups[g.groupOf[idx]!]!.last]!;
    lo = last.secStart || s.line; hi = last.secEnd || s.line;
  } else if (mode === 'sub') {
    const sub = g.subs[g.subOf[idx]!]!;
    lo = hi = sub.line || s.line;
    const first = sub.items.map((i) => steps[i]!).find((x) => x.speaker !== 'divider');
    range = first ? first.shl || first.hl || null : null;
  } else range = s.hl ?? null;
  if (range) { lo = range.a; hi = range.c; }
  return { lo, hi, range };
}
