import { useT } from '../i18n';
import { cardPool, tokenLabel, type OrderTrace, type StepOrderQ } from './stepOrder';
import type { ViewProps } from './registry';


export function StepOrderView({ q, steps, answer, setAnswer, result }: ViewProps<StepOrderQ, string[], OrderTrace>) {
  const { t, lang } = useT();
  const label = (tok: string) => tokenLabel(tok, lang);
  const pool = cardPool(q, steps);
  const byId = new Map(pool.map((c) => [c.id, c]));
  const status = { missing: t('stMissing'), extra: t('stExtra'), moved: t('stMoved'), ok: '' };
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <section aria-label={t('cardsLeft')}>
        <h3 className="mb-1 text-sm font-semibold text-muted">{t('cardsLeft')}</h3>
        <div className="flex flex-wrap gap-1.5">
          {pool.filter((c) => !answer.includes(c.id)).map((c) => (
            <button key={c.id} type="button" className="btn font-mono text-sm" disabled={!!result}
              onClick={() => setAnswer((prev) => [...prev, c.id])}>{label(c.token)}</button>
          ))}
        </div>
      </section>
      <section aria-label={t('yourOrder')}>
        <h3 className="mb-1 flex items-center text-sm font-semibold text-muted">
          <span className="mr-auto">{t('yourOrder')}</span>
          {!result && answer.length > 0 && <button type="button" className="btn text-xs" onClick={() => setAnswer([])}>{t('clearAll')}</button>}
        </h3>
        <ol className="m-0 list-decimal space-y-1 pl-6">
          {answer.map((id, j) => {
            const st = result?.userTrace.status[j];
            return (
              <li key={id}>
                <button type="button" className="btn w-full justify-start font-mono text-sm" disabled={!!result}
                  aria-label={`${label(byId.get(id)?.token ?? '')} ✕`} onClick={() => setAnswer((prev) => prev.filter((x) => x !== id))}>
                  {label(byId.get(id)?.token ?? '')}
                  {st && <span className="ml-auto">{st === 'ok' ? '✓' : `✗ ${status[st]}`}</span>}
                </button>
              </li>
            );
          })}
        </ol>
        {result && !result.correct && (
          <div className="mt-2 text-sm">
            <p className="font-semibold">{t('correctAnswer')}:</p>
            <ol className="m-0 list-decimal pl-6 font-mono">
              {result.expectedTrace.tokens.map((tok, i) => (
                <li key={i}>{label(tok)}{result.expectedTrace.status[i] === 'missing' && ` (${status.missing})`}</li>
              ))}
            </ol>
          </div>
        )}
      </section>
    </div>
  );
}
