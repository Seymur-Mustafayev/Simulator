import { useT } from '../i18n';
import { predictOptions, type PredictOutputQ } from './predictOutput';
import type { ViewProps } from './registry';

export function PredictOutputView({ q, steps, answer, setAnswer, result }: ViewProps<PredictOutputQ, string, string[]>) {
  const { t } = useT();
  const right = result?.expectedTrace.join('\n');
  return (
    <fieldset className="grid gap-2 sm:grid-cols-2">
      <legend className="sr-only">{t('yourAnswer')}</legend>
      {predictOptions(q, steps).map((opt) => {
        const mark = result ? (opt === right ? 'border-[var(--green,#2e7d32)]' : opt === answer ? 'border-[var(--red,#c62828)]' : '') : '';
        return (
          <label key={opt} className={`flex cursor-pointer items-start gap-2 rounded-md border-2 border-line bg-panel p-2 ${mark}`}>
            <input type="radio" name={`po-${q.id}`} value={opt} checked={answer === opt} disabled={!!result}
              onChange={() => setAnswer(opt)} className="mt-1" />
            <pre className="m-0 font-mono text-sm whitespace-pre-wrap">{opt}</pre>
          </label>
        );
      })}
    </fieldset>
  );
}
