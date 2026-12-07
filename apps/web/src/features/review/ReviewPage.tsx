import { Link } from 'react-router';
import { useT } from '../../i18n';
import { questions } from '../../content/bank';
import { misconceptions } from '../../content/misconceptions';
import { MISCONCEPTION_IDS } from '../../content/schema';
import { dueQuestions, liveStreak } from '../../progress/model';
import { today, useProgress } from '../../progress/store';

export function ReviewPage() {
  const { t, lang } = useT();
  const { state, reset } = useProgress();
  const due = dueQuestions(state, questions, today());
  const answered = Object.keys(state.cards).length;
  const stats: [string, string | number][] = [
    [t('streak'), `🔥 ${liveStreak(state, today())}`], [t('answered'), `${answered}/${questions.length}`],
    [t('dueToday'), due.length], [t('hintsTotal'), state.hintsUsed], [t('revealedTotal'), state.revealed],
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">{t('reviewTitle')}</h1>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-md border border-line bg-panel p-2">
            <dt className="text-xs text-muted">{k}</dt><dd className="m-0 text-xl font-bold">{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="due-h" className="space-y-2">
        <h2 id="due-h" className="text-lg font-bold">{t('dueToday')}</h2>
        {due.length === 0 ? <p className="text-muted">{t('noneDue')}</p> : (
          <ul className="m-0 space-y-1 pl-5">
            {due.map((q) => (
              <li key={q.id}>
                <Link to={`/practice?q=${q.id}`}>{t('questionWord')} {questions.indexOf(q) + 1} · {q.topic}</Link>
                <span className="text-sm text-muted"> · {t('boxWord')} {state.cards[q.id]!.box}/5</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="mastery-h" className="space-y-2">
        <h2 id="mastery-h" className="text-lg font-bold">{t('masteryTitle')}</h2>
        <ul className="m-0 list-none space-y-2 p-0">
          {[...MISCONCEPTION_IDS].sort((a, b) => (state.mastery[a] ?? -1) - (state.mastery[b] ?? -1)).map((id) => {
            const m = state.mastery[id];
            const pct = Math.round((m ?? 0) * 100);
            const q = questions.find((x) => x.misconceptionIds.includes(id));
            return (
              <li key={id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                <span>{misconceptions[id].title[lang]}</span>
                {q && <Link className="text-sm" to={`/practice?q=${q.id}`}>{t('practiseThis')} →</Link>}
                <div className="col-span-2 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded bg-panel-2" role="progressbar" aria-label={misconceptions[id].title[lang]}
                    aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                    <div className="h-full bg-ink" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-28 text-right text-sm text-muted">{m === undefined ? t('notStarted') : `${pct}%`}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <button type="button" className="btn" disabled={answered === 0}
        onClick={() => { if (window.confirm(t('resetConfirm'))) reset(); }}>{t('resetProgress')}</button>
    </div>
  );
}
