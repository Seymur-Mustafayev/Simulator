import { useEffect, useRef, useState } from 'react';
import type { Step } from '@scope/engine';
import { CodeView, type Highlight } from '../../components/CodeView';
import { useT } from '../../i18n';
import { runSimulation } from '../../lib/engineClient';
import type { Question } from '../../content/bank';
import { questionType } from '../../question-types/registry';
import type { GradeResult } from '../../question-types/types';
import { FeedbackCard } from './FeedbackCard';
import { TutorPanel } from './TutorPanel';
import { useSettings } from '../../settings';
import { useProgress } from '../../progress/store';

/** One question: run the engine for ground truth, collect an answer, grade it. Remount per question (key=q.id). */
export function QuestionPlayer({ q }: { q: Question }) {
  const { t, lang } = useT();
  const type = questionType(q);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<unknown>(null);
  const [result, setResult] = useState<GradeResult<unknown> | null>(null);
  // hint ladder: 0–2 hints shown, then the answer can be revealed
  const [hintsUsed, setHintsUsed] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const record = useProgress((p) => p.record);
  const tutorOn = useSettings((s) => s.tutor);
  const recorded = useRef(false);
  // only the first verdict of a visit counts for spaced repetition; retries are practice
  const finish = (r: GradeResult<unknown>, wasRevealed: boolean) => {
    setResult(r);
    if (recorded.current) return;
    recorded.current = true;
    record({ qid: q.id, correct: r.correct, hintsUsed, revealed: wasRevealed, trains: q.misconceptionIds, diagnosed: r.misconceptionIds });
  };

  useEffect(() => {
    let live = true;
    runSimulation(q.code, { strict: q.strict }).then(
      (s) => { if (live) { setSteps(s); setAnswer(type.initial(q, s)); } },
      (e: unknown) => { if (live) setError(String(e)); },
    );
    return () => { live = false; };
  }, [q, type]);

  const mistakeStep = result?.firstMistake?.stepIndex != null ? steps?.[result.firstMistake.stepIndex] : undefined;
  const highlight: Highlight | null = !revealed && mistakeStep?.hl ? { lo: mistakeStep.hl.a, hi: mistakeStep.hl.c, range: mistakeStep.hl } : null;
  const View = type.View;
  const reveal = () => {
    if (!steps) return;
    const sol = type.solution(q, steps);
    setAnswer(sol);
    setRevealed(true);
    finish(type.grade(q, sol, steps), true);
  };

  return (
    <article className="space-y-4" aria-labelledby={`q-${q.id}`}>
      <header>
        <p className="text-sm text-muted">{t('chapter')} {q.chapter} · {q.topic} · {t('difficulty')} {'●'.repeat(q.difficulty)}{q.strict && ' · "use strict"'}</p>
        <h2 id={`q-${q.id}`} className="text-lg font-bold">{q.prompt?.[lang] ?? t(type.promptKey)}</h2>
      </header>
      {!type.editsCode && (
        <div className="overflow-hidden rounded-md border border-line">
          <CodeView value={q.code} readOnly highlight={highlight} label={t('codeLabel')} />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!steps && !error && <p className="text-muted">{t('loadingQ')}</p>}
      {steps && answer !== null && (
        <>
          <View q={q} steps={steps} answer={answer} setAnswer={setAnswer} result={result} />
          {hintsUsed > 0 && (
            <ol className="m-0 space-y-1 pl-6 text-sm" aria-label={t('hint')}>
              {q.hints.slice(0, hintsUsed).map((h, i) => <li key={i}>💡 {h[lang]}</li>)}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            {!result && (
              <button type="button" className="btn primary" disabled={!type.complete(answer)}
                onClick={() => finish(type.grade(q, answer, steps), false)}>{t('check')}</button>
            )}
            {result && !result.correct && !revealed && (
              <button type="button" className="btn" onClick={() => { setResult(null); setAnswer(type.initial(q, steps)); }}>{t('tryAgain')}</button>
            )}
            {!revealed && !result?.correct && (hintsUsed < 2
              ? <button type="button" className="btn" onClick={() => setHintsUsed((n) => n + 1)}>{t('hint')} ({hintsUsed + 1}/2)</button>
              : <button type="button" className="btn" onClick={reveal}>{t('reveal')}</button>)}
          </div>
        </>
      )}
      {result && steps && <FeedbackCard q={q} steps={steps} result={result} revealed={revealed} hintsUsed={hintsUsed} />}
      {tutorOn && steps && <TutorPanel q={q} steps={steps} result={result} />}
    </article>
  );
}
