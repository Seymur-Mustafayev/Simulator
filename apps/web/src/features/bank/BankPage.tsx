import { Link, useSearchParams } from 'react-router';
import { useT } from '../../i18n';
import { questions, type QuestionTypeId } from '../../content/bank';
import { misconceptions } from '../../content/misconceptions';
import { MISCONCEPTION_IDS } from '../../content/schema';
import { useProgress } from '../../progress/store';

export const TYPE_KEYS = {
  'predict-output': 'typePredict', 'bucket-map': 'typeBuckets', 'lookup-trace': 'typeLookups', 'step-order': 'typeOrder',
  'spot-error': 'typeSpot', 'write-code': 'typeCode', 'complete-conversation': 'typeConvo',
} as const satisfies Record<QuestionTypeId, string>;

/** Every question, filterable by type / misconception / chapter; filters live in the URL so a view can be linked. */
export function BankPage() {
  const { t, lang } = useT();
  const cards = useProgress((p) => p.state.cards);
  const [params, setParams] = useSearchParams();
  const type = params.get('type') ?? '';
  const mc = params.get('mc') ?? '';
  const ch = params.get('ch') ?? '';
  const setFilter = (k: string, v: string) => setParams((p) => { if (v) p.set(k, v); else p.delete(k); return p; }, { replace: true });

  const shown = questions.filter((q) => (!type || q.type === type) && (!mc || q.misconceptionIds.some((x) => x === mc)) && (!ch || String(q.chapter) === ch));
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">{t('bankTitle')}</h1>
      <div className="flex flex-wrap gap-3">
        <label className="flex items-center gap-2">{t('typeWord')}
          <select className="field" value={type} onChange={(e) => setFilter('type', e.target.value)}>
            <option value="">{t('allWord')}</option>
            {Object.entries(TYPE_KEYS).map(([id, k]) => <option key={id} value={id}>{t(k)}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2">{t('mcWord')}
          <select className="field max-w-64" value={mc} onChange={(e) => setFilter('mc', e.target.value)}>
            <option value="">{t('allWord')}</option>
            {MISCONCEPTION_IDS.map((id) => <option key={id} value={id}>{misconceptions[id].title[lang]}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2">{t('chapter')}
          <select className="field" value={ch} onChange={(e) => setFilter('ch', e.target.value)}>
            <option value="">{t('allWord')}</option>
            <option value="1">1</option><option value="2">2</option>
          </select>
        </label>
      </div>
      <p className="m-0 text-sm text-muted" aria-live="polite">{shown.length}/{questions.length} {t('shownCount')}</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th scope="col" className="p-2">#</th><th scope="col" className="p-2">{t('questionWord')}</th>
              <th scope="col" className="p-2">{t('typeWord')}</th><th scope="col" className="p-2">{t('chapter')}</th>
              <th scope="col" className="p-2">{t('difficulty')}</th><th scope="col" className="p-2">{t('mcWord')}</th>
              <th scope="col" className="p-2">{t('statusWord')}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((q) => {
              const c = cards[q.id];
              return (
                <tr key={q.id} className="border-b border-line align-top">
                  <td className="p-2 text-muted">{questions.indexOf(q) + 1}</td>
                  <td className="p-2"><Link to={`/practice?q=${q.id}`}>{q.topic}</Link></td>
                  <td className="p-2">{t(TYPE_KEYS[q.type])}</td>
                  <td className="p-2">{q.chapter}</td>
                  <td className="p-2"><span aria-hidden="true">{'●'.repeat(q.difficulty)}{'○'.repeat(3 - q.difficulty)}</span><span className="sr-only">{q.difficulty}/3</span></td>
                  <td className="p-2">{q.misconceptionIds.map((id) => misconceptions[id].title[lang]).join(', ')}</td>
                  <td className="p-2 whitespace-nowrap">{c ? `${t('boxWord')} ${c.box}/5 · ${c.correct}/${c.seen}` : t('newWord')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
