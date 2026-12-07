import { compilationPlan, type BucketSnap } from '@scope/engine';
import { useT } from '../i18n';
import { namePool, type BucketAnswer, type BucketMapQ } from './bucketMap';
import type { ViewProps } from './registry';

export function BucketMapView({ q, steps, answer, setAnswer, result }: ViewProps<BucketMapQ, BucketAnswer, BucketAnswer>) {
  const { m } = useT();
  const plan = compilationPlan(steps);
  const pool = namePool(q, steps);
  const depth = (b: BucketSnap): number => (b.parent ? 1 + depth(plan.find((p) => p.id === b.parent)!) : 0);
  const toggle = (id: string, n: string) => setAnswer((prev) => {
    const cur = prev[id] ?? [];
    return { ...prev, [id]: cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n] };
  });
  return (
    <div className="space-y-2">
      {plan.map((b) => {
        const ok = result ? (result.expectedTrace[b.id] ?? []).join() === (result.userTrace[b.id] ?? []).join() : null;
        return (
          <div key={b.id} role="group" aria-label={m(b.label)} style={{ marginLeft: depth(b) * 20 }}
            className={`bucket planned c-${b.color} ${ok === false ? 'outline-2 outline-[var(--red,#c62828)]' : ''}`}>
            <div className="bucket-name">{b.emoji} {m(b.label)} {ok !== null && (ok ? '✓' : '✗')}</div>
            <div className="flex flex-wrap gap-1.5 p-1.5">
              {pool.map((n) => (
                <button key={n} type="button" className="btn font-mono text-sm" aria-pressed={(answer[b.id] ?? []).includes(n)}
                  disabled={!!result} onClick={() => toggle(b.id, n)}
                  style={(answer[b.id] ?? []).includes(n) ? { background: 'var(--ink)', color: 'var(--panel)' } : undefined}>
                  {n}
                </button>
              ))}
            </div>
            {ok === false && <div className="px-2 pb-1.5 text-sm">→ <code>{(result!.expectedTrace[b.id] ?? []).join(', ') || '∅'}</code></div>}
          </div>
        );
      })}
    </div>
  );
}
