import { useT } from '../i18n';
import { ERROR_KINDS, type SpotAnswer, type SpotErrorQ } from './spotError';
import type { ViewProps } from './registry';

export function SpotErrorView({ q, answer, setAnswer, result }: ViewProps<SpotErrorQ, SpotAnswer, SpotAnswer>) {
  const { t } = useT();
  const lines = q.code.split('\n').length;
  const exp = result?.expectedTrace;
  return (
    <div className="flex flex-wrap items-end gap-4">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1 text-sm font-semibold text-muted">{t('tokErr')}</legend>
        {ERROR_KINDS.map((k) => (
          <label key={k} className={`btn ${exp?.kind === k ? 'outline-2 outline-[var(--green,#2e7d32)]' : ''}`}>
            <input type="radio" name={`se-${q.id}`} checked={answer.kind === k} disabled={!!result}
              onChange={() => setAnswer((prev) => ({ kind: k, line: k === 'none' ? null : prev.line }))} />
            {k === 'none' ? t('noError') : k}
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2">
        <span className="text-sm font-semibold text-muted">{t('errorLine')}</span>
        <select className="field" value={answer.line ?? ''} disabled={!!result || answer.kind === 'none' || answer.kind === ''}
          onChange={(e) => setAnswer((prev) => ({ ...prev, line: Number(e.target.value) || null }))}>
          <option value="">{t('chooseOne')}</option>
          {Array.from({ length: lines }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
      </label>
      {result && !result.correct && exp && (
        <p className="m-0 w-full text-sm">
          {t('correctAnswer')}: <b>{exp.kind === 'none' ? t('noError') : `${exp.kind}, ${t('errorLine').toLowerCase()} ${exp.line}`}</b>
        </p>
      )}
    </div>
  );
}
