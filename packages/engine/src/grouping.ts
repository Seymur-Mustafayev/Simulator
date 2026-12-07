// "By part" / "small parts" grouping of steps, ported from the legacy UI's buildGroups().
import type { Step } from './types';

export interface Sub { g: number; items: number[]; last: number; line: number | null | undefined }
export interface Group { key: string; items: number[]; last: number; subs: Sub[] }
export interface Grouping { groups: Group[]; groupOf: number[]; subs: Sub[]; subOf: number[] }

export function buildGroups(steps: Step[]): Grouping {
  const raw: { key: string; items: number[] }[] = [];
  steps.forEach((s, i) => {
    const last = raw[raw.length - 1];
    if (!last || last.key !== s.section) raw.push({ key: s.section as string, items: [] });
    raw[raw.length - 1]!.items.push(i);
  });
  const groups: Group[] = [];
  for (let k = 0; k < raw.length; k++) {
    const g = raw[k]!;
    const onlyDivider = g.items.every((i) => steps[i]!.speaker === 'divider');
    if (onlyDivider && k + 1 < raw.length) { raw[k + 1]!.items = g.items.concat(raw[k + 1]!.items); continue; }
    groups.push({ ...g, last: g.items[g.items.length - 1]!, subs: [] });
  }
  const groupOf: number[] = [], subs: Sub[] = [], subOf: number[] = [];
  groups.forEach((g, gi) => {
    g.items.forEach((i) => { groupOf[i] = gi; });
    const parts: { key: number | undefined; items: number[] }[] = [];
    g.items.forEach((i) => {
      const lastP = parts[parts.length - 1];
      if (!lastP || lastP.key !== steps[i]!.sub) parts.push({ key: steps[i]!.sub, items: [] });
      parts[parts.length - 1]!.items.push(i);
    });
    const real = (p: { items: number[] }) => p.items.filter((i) => steps[i]!.speaker !== 'divider').length;
    const merged: typeof parts = [];
    parts.forEach((p) => {
      if (merged.length && real(p) < 2) merged[merged.length - 1]!.items = merged[merged.length - 1]!.items.concat(p.items);
      else merged.push(p);
    });
    if (merged.length > 1 && real(merged[0]!) < 2) { merged[1]!.items = merged[0]!.items.concat(merged[1]!.items); merged.shift(); }
    g.subs = merged.map((p) => {
      const last = p.items[p.items.length - 1]!;
      const sp: Sub = { g: gi, items: p.items, last, line: steps[last]!.subLine };
      subs.push(sp);
      p.items.forEach((i) => { subOf[i] = subs.length - 1; });
      return sp;
    });
  });
  return { groups, groupOf, subs, subOf };
}
