import { useEffect, useState } from 'react';
import type { Step } from '@scope/engine';
import { CodeView, type Highlight } from '../../components/CodeView';
import { useT } from '../../i18n';
import { runSimulation } from '../../lib/engineClient';
import type { Question } from '../../content/bank';
import { misconceptions } from '../../content/misconceptions';
import { questionType } from '../../question-types/registry';
import type { GradeResult } from '../../question-types/types';

/** One question: run the engine for ground truth, collect an answer, grade it. Remount per question (key=q.id). */
export function QuestionPlayer({ q }: { q: Question }) {
  const { t, lang } = useT();
  const type = questionType(q);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<unknown>(null);
  const [result, setResult] = useState<GradeResult<unknown> | null>(null);

  useEffect(() => {
    let live = true;
    runSimulation(q.code, { strict: q.strict }).then(
      (s) => { if (live) { setSteps(s); setAnswer(type.initial(q, s)); } },
      (e: unknown) => { if (live) setError(String(e)); },
    );
    return () => { live = false; };
  }, [q, type]);

  const mistakeStep = result?.firstMistake?.stepIndex != null ? steps?.[result.firstMistake.stepIndex] : undefined;
  const highlight: Highlight | null = mistakeStep?.hl ? { lo: mistakeStep.hl.a, hi: mistakeStep.hl.c, range: mistakeStep.hl } : null;
  const View = type.View;

  return (
    <article className="space-y-4" aria-labelledby={`q-${q.id}`}>
      <header>
        <p className="text-sm text-muted">{t('chapter')} {q.chapter} · {q.topic} · {t('difficulty')} {'●'.repeat(q.difficulty)}{q.strict && ' · "use strict"'}</p>
        <h2 id={`q-${q.id}`} className="text-lg font-bold">{q.prompt?.[lang] ?? t(type.promptKey)}</h2>
      </header>
      <div className="overflow-hidden rounded-md border border-line">
        <CodeView value={q.code} readOnly highlight={highlight} label={t('codeLabel')} />
      </div>
      {error && <p role="alert">{error}</p>}
      {!steps && !error && <p className="text-muted">{t('loadingQ')}</p>}
      {steps && answer !== null && (
        <>
          <View q={q} steps={steps} answer={answer} setAnswer={setAnswer} result={result} />
          <div className="flex gap-2">
            {!result && (
              <button type="button" className="btn primary" disabled={!type.complete(answer)}
                onClick={() => setResult(type.grade(q, answer, steps))}>{t('check')}</button>
            )}
            {result && !result.correct && (
              <button type="button" className="btn" onClick={() => { setResult(null); setAnswer(type.initial(q, steps)); }}>{t('tryAgain')}</button>
            )}
          </div>
        </>
      )}
      {result && (
        <section aria-live="polite" className="space-y-2 rounded-md border border-line bg-panel p-3">
          <p className="text-lg font-bold">{result.correct ? t('correct') : t('wrong')}</p>
          {result.misconceptionIds.map((id) => (
            <div key={id}>
              <p className="font-semibold">{t('mcTitle')}: {misconceptions[id].title[lang]}</p>
              <p>{misconceptions[id].explanation[lang]}</p>
            </div>
          ))}
          <p><span className="font-semibold">{t('whyTitle')}</span> {q.explanation[lang]}</p>
        </section>
      )}
    </article>
  );
}
