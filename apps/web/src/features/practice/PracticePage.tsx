import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { useT } from '../../i18n';
import { questions } from '../../content/bank';
import { nextQuestion } from '../../progress/model';
import { today, useProgress } from '../../progress/store';
import { QuestionPlayer } from './QuestionPlayer';

/** ?q=id shows that question; without it, the spaced-repetition pick. */
export function PracticePage() {
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const progress = useProgress((p) => p.state);
  const q = questions.find((x) => x.id === params.get('q')) ?? nextQuestion(progress, questions, today()) ?? questions[0]!;
  const next = () => setParams({ q: (nextQuestion(progress, questions, today(), q.id) ?? q).id });
  // pin the pick in the URL: recording an answer changes progress, which would otherwise re-pick mid-question
  useEffect(() => { if (params.get('q') !== q.id) setParams({ q: q.id }, { replace: true }); }, [params, q.id, setParams]);
  const card = progress.cards[q.id];
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">{t('practiceTitle')}</h1>
        <select className="field" aria-label={t('questionWord')} value={q.id} onChange={(e) => setParams({ q: e.target.value })}>
          {questions.map((x, k) => (
            <option key={x.id} value={x.id}>{progress.cards[x.id] ? '✓ ' : ''}{t('questionWord')} {k + 1}/{questions.length} · {x.topic}</option>
          ))}
        </select>
        <button type="button" className="btn primary" onClick={next}>{t('nextQ')}</button>
      </div>
      {card && <p className="m-0 text-sm text-muted">{t('boxWord')} {card.box}/5 · {t('seenWord')} {card.seen} · {t('rightWord')} {card.correct}</p>}
      <QuestionPlayer key={q.id} q={q} />
    </div>
  );
}
