import { useState } from 'react';
import type { Step } from '@scope/engine';
import { tr, useT } from '../../i18n';
import type { Question } from '../../content/bank';
import { misconceptions } from '../../content/misconceptions';
import { questionType } from '../../question-types/registry';
import type { GradeResult } from '../../question-types/types';

interface Turn { role: 'user' | 'assistant'; content: string }
interface Props { q: Question; steps: Step[]; result: GradeResult<unknown> | null }

/** Optional AI tutor chat. Talks only to the same-origin proxy (/api/tutor); the key stays on the server. */
export function TutorPanel({ q, steps, result }: Props) {
  const { t } = useT();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    const message = input.trim();
    if (!message || pending) return;
    const type = questionType(q);
    // the tutor answers in Azerbaijani, so its context is sent in Azerbaijani
    const shown = result?.firstMistake ? (type.describe?.(q, steps, result, 'az') ?? result.firstMistake) : null;
    const ids = result?.misconceptionIds.length ? result.misconceptionIds : q.misconceptionIds;
    const body = {
      question: { id: q.id, type: q.type, prompt: q.prompt?.az ?? tr('az', type.promptKey), code: q.code },
      answer: result ? (result.correct ? '(düzgün cavab verib)' : shown?.got ?? '') : '',
      expected: shown?.expected ?? '',
      explanation: q.explanation.az,
      misconceptions: ids.slice(0, 5).map((id) => ({ title: misconceptions[id].title.az, explanation: misconceptions[id].explanation.az })),
      attempt: turns.filter((x) => x.role === 'user').length + 1,
      history: turns.slice(-10),
      message,
    };
    setPending(true);
    setError(null);
    try {
      const res = await fetch('/api/tutor', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (res.ok && data.reply) {
        setTurns((prev) => [...prev, { role: 'user', content: message }, { role: 'assistant', content: data.reply! }]);
        setInput('');
      } else setError(res.status === 503 || res.status === 404 ? t('tutorOffline') : res.status === 429 ? t('tutorBusy') : t('tutorError'));
    } catch {
      setError(t('tutorOffline'));
    } finally {
      setPending(false);
    }
  };

  return (
    <section aria-labelledby={`tutor-${q.id}`} className="space-y-2 rounded-md border border-line bg-panel p-3">
      <h3 id={`tutor-${q.id}`} className="m-0 font-bold">🤖 {t('tutorTitle')}</h3>
      <ol className="m-0 list-none space-y-2 p-0" aria-live="polite">
        {turns.map((x, i) => (
          <li key={i} className={x.role === 'user' ? 'text-right' : ''}>
            <span className={`inline-block max-w-[90%] rounded-md px-2 py-1 text-left whitespace-pre-wrap ${x.role === 'user' ? 'bg-panel-2' : 'border border-line'}`}>
              {x.content}
            </span>
          </li>
        ))}
        {pending && <li className="text-muted">{t('tutorThinking')}</li>}
      </ol>
      {error && <p role="alert" className="m-0 text-sm">{error}</p>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <input className="field min-w-0 flex-1" value={input} maxLength={1000} onChange={(e) => setInput(e.target.value)}
          placeholder={t('tutorPlaceholder')} aria-label={t('tutorPlaceholder')} disabled={pending} />
        <button type="submit" className="btn" disabled={pending || !input.trim()}>{t('tutorSend')}</button>
      </form>
      <p className="m-0 text-xs text-muted">{t('tutorNote')}</p>
    </section>
  );
}
