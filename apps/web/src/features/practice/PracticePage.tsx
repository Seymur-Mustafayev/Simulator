import { useSearchParams } from 'react-router';
import { useT } from '../../i18n';
import { questions } from '../../content/bank';
import { QuestionPlayer } from './QuestionPlayer';

// shortcut: fixed bank order; M6 replaces this with spaced-repetition scheduling.
export function PracticePage() {
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const found = questions.findIndex((q) => q.id === params.get('q'));
  const i = found < 0 ? 0 : found;
  const q = questions[i]!;
  const go = (k: number) => setParams({ q: questions[(k + questions.length) % questions.length]!.id });
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">{t('practiceTitle')}</h1>
        <button type="button" className="btn" onClick={() => go(i - 1)}>{t('prevQ')}</button>
        <select className="field" aria-label={t('questionWord')} value={q.id} onChange={(e) => setParams({ q: e.target.value })}>
          {questions.map((x, k) => <option key={x.id} value={x.id}>{t('questionWord')} {k + 1}/{questions.length} · {x.topic}</option>)}
        </select>
        <button type="button" className="btn" onClick={() => go(i + 1)}>{t('nextQ')}</button>
      </div>
      <QuestionPlayer key={q.id} q={q} />
    </div>
  );
}
