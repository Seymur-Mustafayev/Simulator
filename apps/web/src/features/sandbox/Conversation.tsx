import { useEffect, useRef, type ReactNode } from 'react';
import type { Grouping, Range, Step } from '@scope/engine';
import { useT } from '../../i18n';
import type { ViewMode } from '../../settings';

/** `x` in engine text renders as inline code, like the legacy markup(). */
export function markup(text: string): ReactNode[] {
  return text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

const WHO: Record<string, [string, string]> = { Compiler: ['🛠️', 'Compiler'], Engine: ['⚙️', 'Engine'], SM: ['📒', 'Scope Manager'] };

function Line({ s, cls = '', onRange }: { s: Step; cls?: string; onRange: (r: Range | null) => void }) {
  const { t, m } = useT();
  if (s.speaker === 'divider') return <div className="divider">{m(s.msg)}</div>;
  const [icon, name] = WHO[s.speaker] ?? ['▸', t('console')];
  const hl = s.hl ?? null;
  return (
    <div
      className={`say sp-${s.speaker}${s.kind === 'error' ? ' k-error' : ''}${s.kind === 'done' ? ' k-done' : ''} ${cls}`}
      data-hl={hl ? '' : undefined}
      onMouseEnter={hl ? () => onRange(hl) : undefined}
      onMouseLeave={hl ? () => onRange(null) : undefined}
      onClick={hl ? () => onRange(hl) : undefined}
    >
      <div className="who"><i className="not-italic" aria-hidden="true">{icon}</i>{name}</div>
      <div className="txt">{markup(m(s.msg))}</div>
    </div>
  );
}

interface Props {
  steps: Step[];
  g: Grouping;
  mode: ViewMode;
  idx: number;
  onRange: (r: Range | null) => void;
}

export function Conversation({ steps, g, mode, idx, onRange }: Props) {
  const { t } = useT();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current?.querySelector('.cursub, .grp.cur, .say.cur');
    el?.scrollIntoView({ block: mode === 'step' ? 'nearest' : 'start' });
  }, [idx, mode]);

  if (mode === 'step') {
    return (
      <div ref={box} className="flex flex-col gap-1.5">
        {steps.slice(0, idx + 1).map((s, i) => (
          <Line key={i} s={s} cls={i === idx ? 'cur recent' : i === idx - 1 ? 'recent' : ''} onRange={onRange} />
        ))}
      </div>
    );
  }

  const gi = g.groupOf[idx]!;
  const curSub = mode === 'sub' ? g.subOf[idx]! : -1;
  return (
    <div ref={box} className="flex flex-col gap-1.5">
      {g.groups.slice(0, gi + 1).map((grp, k) => {
        const last = steps[grp.last]!;
        const a = last.secStart, b = last.secEnd;
        const lines = a ? (a === b ? `${t('lineWord')} ${a}` : `${t('linesWord')} ${a}–${b}`) : '';
        const title = grp.key === 'intro' ? t('secIntro') : grp.key === 'einit' ? t('secInit')
          : grp.key.startsWith('t') ? t('secTimer') + (lines ? ' · ' + lines : '') : lines;
        const limit = mode === 'sub' && k === gi ? idx : Infinity;
        const showSubs = grp.subs.length > 1;
        return (
          <details key={`${k}:${gi}`} className={`grp${k === gi ? ' cur' : ''}`} open={k === gi}>
            <summary>
              <span className="gnum">{k + 1}</span>
              <span className="gtitle">{title}</span>
              <span className={`gphase p${last.phase}`}>{last.phase === 1 ? t('passShort1') : t('passShort2')}</span>
              <span className="gcount" title={t('stepsWord')}>{grp.items.length}</span>
            </summary>
            <div className="gbody">
              {grp.subs.filter((sp) => sp.items[0]! <= limit).map((sp, si) => {
                const items = sp.items.filter((i) => i <= limit).map((i) => <Line key={i} s={steps[i]!} onRange={onRange} />);
                if (!showSubs) return items;
                return (
                  <div key={si} className={`sub${g.subs.indexOf(sp) === curSub ? ' cursub' : ''}`}>
                    <div className="subhead">{si + 1}/{grp.subs.length}{sp.line ? ` · ${t('lineWord')} ${sp.line}` : ''}</div>
                    {items}
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}
