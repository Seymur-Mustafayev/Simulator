import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CodeView } from '../components/CodeView';
import { useT } from '../i18n';
import { runUserCode, TIMEOUT_KIND } from '../lib/codeRunner';
import { replayHref } from '../features/practice/FeedbackCard';
import { expectedOutputs, isFresh, testProgram, type CodeAnswer, type WriteCodeQ } from './writeCode';
import type { ViewProps } from './registry';

export function WriteCodeView({ q, answer, setAnswer, result }: ViewProps<WriteCodeQ, CodeAnswer, string[]>) {
  const { t, lang } = useT();
  const [running, setRunning] = useState(false);
  const expected = useMemo(() => expectedOutputs(q), [q]);
  const fresh = isFresh(answer);
  const show = (out: string) => (out === TIMEOUT_KIND ? t('runTimeout') : out || '∅');

  const runTests = async () => {
    const code = answer.code;
    setRunning(true);
    const runs = await Promise.all(q.tests.map((x) => runUserCode(testProgram(code, x.code), q.strict)));
    setRunning(false);
    setAnswer((prev) => (prev.code === code ? { ...prev, runs, ranFor: code } : prev));
  };

  return (
    <div className="space-y-3">
      <p className="m-0 rounded-md border border-line bg-panel p-2">📝 {q.task[lang]}</p>
      <div className="overflow-hidden rounded-md border border-line">
        <CodeView value={answer.code} readOnly={!!result} highlight={null} label={t('codeLabel')} onRun={() => void runTests()}
          onChange={(code) => setAnswer((prev) => ({ ...prev, code }))} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn" disabled={running || !!result} onClick={() => void runTests()}>
          {running ? t('running') : t('runTests')}
        </button>
        <span className="text-sm text-muted">{t('sandboxNote')}</span>
        <Link className="ml-auto text-sm" to={replayHref({ ...q, code: testProgram(answer.code, q.tests[0]!.code) }, null)}>{t('openInSim')}</Link>
      </div>
      <ol className="m-0 space-y-2 pl-6">
        {q.tests.map((x, i) => {
          const got = fresh ? answer.runs![i] : undefined;
          const ok = got === undefined ? null : got === expected[i];
          return (
            <li key={i} className="space-y-1">
              {x.code && <pre className="m-0 rounded bg-panel-2 p-1.5 text-sm">{x.code}</pre>}
              <div className="grid grid-cols-[auto_1fr] gap-x-3 text-sm">
                <span className="font-semibold">{t('expectedOut')}</span><pre className="m-0">{show(expected[i]!)}</pre>
                <span className="font-semibold">{t('yourOut')}</span>
                <pre className="m-0">{got === undefined ? '—' : `${show(got)} ${ok ? '✓' : '✗'}`}</pre>
              </div>
            </li>
          );
        })}
      </ol>
      {!fresh && answer.runs && <p className="m-0 text-sm text-muted">{t('rerunNeeded')}</p>}
    </div>
  );
}
