import { Link } from 'react-router';
import type { Step } from '@scope/engine';
import { useT } from '../../i18n';
import { questions, type Question } from '../../content/bank';
import { misconceptions } from '../../content/misconceptions';
import { questionType } from '../../question-types/registry';
import type { GradeResult } from '../../question-types/types';

/** Sandbox URL that opens this question's code at the step of the first mistake. */
export function replayHref(q: Question, step: number | null): string {
  const p = new URLSearchParams({ code: q.code, mode: 'sub' });
  if (q.strict) p.set('strict', '1');
  if (step !== null) p.set('step', String(step));
  return `/sandbox?${p}`;
}

/** Next bank question (after q, wrapping) that targets one of the same misconceptions. */
export function followUp(q: Question, ids: readonly string[]): Question | undefined {
  const i = questions.indexOf(q);
  const rest = [...questions.slice(i + 1), ...questions.slice(0, i)];
  return rest.find((x) => x.misconceptionIds.some((id) => ids.includes(id)));
}

interface Props { q: Question; steps: Step[]; result: GradeResult<unknown>; revealed: boolean; hintsUsed: number }

export function FeedbackCard({ q, steps, result, revealed, hintsUsed }: Props) {
  const { t, lang } = useT();
  const fm = result.firstMistake;
  const shown = fm && (questionType(q).describe?.(q, steps, result, lang) ?? fm);
  const ids = result.misconceptionIds.length ? result.misconceptionIds : q.misconceptionIds;
  const next = followUp(q, ids);
  const first = misconceptions[ids[0]!];
  const tone = result.correct && !revealed ? 'border-[var(--green,#2e7d32)]' : 'border-[var(--red,#c62828)]';
  return (
    <section aria-live="polite" className={`space-y-3 rounded-md border-2 bg-panel p-3 ${tone}`}>
      <p className="m-0 text-lg font-bold">{revealed ? t('revealed') : result.correct ? t('correct') : t('wrong')}</p>
      {!result.correct && shown && !revealed && (
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="font-semibold">{t('yourAnswer')}</dt><dd className="m-0 font-mono whitespace-pre-wrap">{shown.got || '—'}</dd>
          <dt className="font-semibold">{t('correctAnswer')}</dt><dd className="m-0 font-mono whitespace-pre-wrap">{shown.expected || '—'}</dd>
        </dl>
      )}
      {!result.correct && result.misconceptionIds.map((id) => (
        <div key={id}>
          <p className="m-0 font-semibold">{t('mcTitle')}: {misconceptions[id].title[lang]}</p>
          <p className="m-0">{misconceptions[id].explanation[lang]}</p>
        </div>
      ))}
      <p className="m-0"><span className="font-semibold">{t('whyTitle')}</span> {q.explanation[lang]}</p>
      {first && <p className="m-0 text-muted">🧩 <span className="font-semibold">{t('metaphorTitle')}:</span> {first.metaphor[lang]}</p>}
      {hintsUsed > 0 && <p className="m-0 text-sm text-muted">{t('hintsUsed')}: {hintsUsed}/2</p>}
      <div className="flex flex-wrap gap-2">
        <Link className="btn no-underline" to={replayHref(q, result.firstMistake?.stepIndex ?? null)}>{t('replay')}</Link>
        {next && <Link className="btn no-underline" to={`/practice?q=${next.id}`}>{t('followUp')} →</Link>}
      </div>
    </section>
  );
}
