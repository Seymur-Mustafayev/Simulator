import { useT } from '../i18n';
import { markup } from '../features/sandbox/Conversation';
import { blanks, optText, replyOptions, type CompleteConversationQ } from './completeConversation';
import type { ViewProps } from './registry';

export function CompleteConversationView({ q, steps, answer, setAnswer, result }: ViewProps<CompleteConversationQ, string[], string[]>) {
  const { t, m, lang } = useT();
  const opts = replyOptions(q, steps);
  const text = (id: string) => optText(q, steps, id, lang);
  return (
    <ol className="m-0 list-none space-y-3 p-0">
      {blanks(q, steps).map((b, i) => {
        const got = answer[i] ?? '';
        const exp = result?.expectedTrace[i];
        const ok = exp !== undefined ? got !== '' && text(got) === text(exp) : null;
        return (
          <li key={b.ask} className="space-y-1 rounded-md border border-line bg-panel p-2">
            <p className="m-0"><b>⚙️ {t('engineAsks')}</b> <span className="text-muted">({t('lineWord')} {steps[b.ask]!.line})</span>: {markup(m(steps[b.ask]!.msg))}</p>
            <label className="flex flex-wrap items-center gap-2">
              <b>🗂️ {t('smReplies')}:</b>
              <select className="field min-w-0 flex-1" value={got} disabled={!!result}
                onChange={(e) => setAnswer((prev) => { const n = [...prev]; n[i] = e.target.value; return n; })}>
                <option value="">{t('chooseOne')}</option>
                {opts.map((o) => <option key={o} value={o}>{text(o)}</option>)}
              </select>
              {ok === true && '✓'}
            </label>
            {ok === false && exp && <p className="m-0 text-sm">✗ → {text(exp)}</p>}
          </li>
        );
      })}
    </ol>
  );
}
