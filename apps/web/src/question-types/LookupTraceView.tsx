import { useT } from '../i18n';
import { bucketsAt, lookupRows, type LookupRow, type LookupTraceQ } from './lookupTrace';
import type { ViewProps } from './registry';

export function LookupTraceView({ q, steps, answer, setAnswer, result }: ViewProps<LookupTraceQ, LookupRow[], LookupRow[]>) {
  const { t, m } = useT();
  const rows = lookupRows(q, steps);
  const set = (i: number, patch: Partial<LookupRow>) => setAnswer((prev) => prev.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const outcomes = [['tdz', t('outTdz')], ['miss', t('outMiss')], ['accidentalGlobal', t('outGlobal')]] as const;
  const label = (i: number, where: string) => {
    const b = rows[i] && bucketsAt(steps, rows[i]).find((x) => x.id === where);
    return b ? `${b.emoji} ${m(b.label)}` : (outcomes.find(([k]) => k === where)?.[1] ?? where);
  };
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="text-left text-muted">
          <th className="p-1">#</th><th className="p-1">{t('ref')}</th><th className="p-1">{t('role')}</th><th className="p-1">{t('where')}</th><th />
        </tr>
      </thead>
      <tbody>
        {rows.map((l, i) => {
          const a = answer[i] ?? { role: '', where: '' };
          const e = result?.expectedTrace[i];
          const ok = e ? e.role === a.role && e.where === a.where : null;
          return (
            <tr key={l.stepIndex} className="border-t border-line">
              <td className="p-1 text-muted">{t('lineWord')} {l.line}</td>
              <td className="p-1 font-mono font-bold">{l.name}</td>
              <td className="p-1">
                <select className="field" aria-label={`${l.name}: ${t('role')}`} value={a.role} disabled={!!result}
                  onChange={(ev) => set(i, { role: ev.target.value as LookupRow['role'] })}>
                  <option value="">{t('chooseOne')}</option>
                  <option value="source">SOURCE</option>
                  <option value="target">TARGET</option>
                </select>
              </td>
              <td className="p-1">
                <select className="field" aria-label={`${l.name}: ${t('where')}`} value={a.where} disabled={!!result}
                  onChange={(ev) => set(i, { where: ev.target.value })}>
                  <option value="">{t('chooseOne')}</option>
                  {bucketsAt(steps, l).map((b) => <option key={b.id} value={b.id}>{b.emoji} {m(b.label)}</option>)}
                  {outcomes.map(([k, txt]) => <option key={k} value={k}>{txt}</option>)}
                </select>
              </td>
              <td className="p-1">
                {ok === true && '✓'}
                {ok === false && e && <span>✗ → {e.role.toUpperCase()}, {label(i, e.where)}</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
