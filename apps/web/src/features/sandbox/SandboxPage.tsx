import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { buildGroups, type Range, type Step } from '@scope/engine';
import { CodeView } from '../../components/CodeView';
import { useT } from '../../i18n';
import { runSimulation } from '../../lib/engineClient';
import { useSettings, type ViewMode } from '../../settings';
import { Buckets } from './Buckets';
import { Conversation } from './Conversation';
import { EXAMPLES } from './examples';
import { focus, position, snap, stepTo } from './player';
import './sandbox.css';

const MODES: ViewMode[] = ['group', 'sub', 'step'];
const SPEED_FACTOR: Record<ViewMode, number> = { group: 2.5, sub: 1.6, step: 1 };

/** Sandbox: the full legacy simulator. URL ?code=&strict=1&step=N&mode= opens a run at a given step (used by Replay). */
export function SandboxPage() {
  const { t, lang } = useT();
  const { mode: savedMode, speed, set } = useSettings();
  const [params, setParams] = useSearchParams();
  const urlMode = params.get('mode') as ViewMode | null;
  const mode = urlMode && MODES.includes(urlMode) ? urlMode : savedMode;

  const [code, setCode] = useState(() => params.get('code') ?? EXAMPLES[0]!.code);
  const [example, setExample] = useState(() => (params.get('code') ? 'custom' : '0'));
  const [strict, setStrict] = useState(params.get('strict') === '1');
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [edited, setEdited] = useState(false);
  const [idx, setIdx] = useState(-1);
  const [hover, setHover] = useState<Range | null>(null);
  const [playing, setPlaying] = useState(false);
  const prevIdx = useRef(-1);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const g = useMemo(() => (steps ? buildGroups(steps) : null), [steps]);
  const total = steps?.length ?? 0;

  const run = useCallback(async (src: string, isStrict: boolean, startAt = 0) => {
    setPlaying(false);
    setFailed(false);
    try {
      const s = await runSimulation(src, { strict: isStrict });
      prevIdx.current = -1;
      setSteps(s);
      setIdx(snap(startAt, modeRef.current, buildGroups(s), s.length));
    } catch {
      setSteps(null);
      setFailed(true);
    }
  }, []);

  // open straight into a run when the URL carries code (Replay links)
  useEffect(() => {
    const c = params.get('code');
    if (c !== null) void run(c, params.get('strict') === '1', Number(params.get('step')) || 0);
  }, []); // mount only

  const go = useCallback((n: number) => {
    if (!g) return;
    setIdx((cur) => { prevIdx.current = cur; return snap(n, mode, g, total); });
  }, [g, mode, total]);

  const move = useCallback((dir: 1 | -1) => {
    if (!g || idx < 0) return false;
    const next = stepTo(idx, dir, mode, g, total);
    if (next === null) return false;
    prevIdx.current = idx;
    setIdx(next);
    return true;
  }, [g, idx, mode, total]);

  // re-snap when the view mode changes
  useEffect(() => { if (g && idx >= 0) setIdx(snap(idx, mode, g, total)); }, [mode]); // mode only

  // keep the URL shareable
  useEffect(() => {
    if (!steps || idx < 0) return;
    setParams((p) => { p.set('code', code); p.set('step', String(idx)); if (strict) p.set('strict', '1'); else p.delete('strict'); return p; }, { replace: true });
  }, [idx]); // idx only

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => { if (!move(1)) setPlaying(false); }, speed * SPEED_FACTOR[mode]);
    return () => clearInterval(id);
  }, [playing, move, speed, mode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null;
      if (!steps || a?.closest('.cm-editor') || a?.tagName === 'SELECT' || a?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); setPlaying(false); move(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setPlaying(false); move(-1); }
      else if (e.key === ' ' && a?.tagName !== 'BUTTON' && a?.tagName !== 'SUMMARY') { e.preventDefault(); setPlaying((p) => !p); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [steps, move]);

  const viewing = steps !== null && g !== null && idx >= 0;
  const f = viewing ? focus(steps, g, mode, idx) : null;
  const highlight = f ? (hover ? { lo: hover.a, hi: hover.c, range: hover } : f) : null;
  const [pos, count] = viewing ? position(idx, mode, g, total) : [0, 0];
  const atStart = !viewing || pos <= 0;
  const atEnd = !viewing || pos >= count - 1;
  const step = viewing ? steps[idx]! : null;
  // "fresh" marbles: compare with the previous unit only when we moved one unit forward
  const prevBuckets = viewing && prevIdx.current >= 0 && stepTo(prevIdx.current, 1, mode, g, total) === idx ? steps[prevIdx.current]!.buckets : null;
  const phase = step ? (mode === 'step' ? step.phase : steps![g!.groups[g!.groupOf[idx]!]!.last]!.phase) : null;

  const edit = () => { setPlaying(false); setSteps(null); setIdx(-1); setEdited(true); setHover(null); };
  const pickExample = (v: string) => {
    setExample(v);
    if (v === 'custom') return;
    const c = EXAMPLES[Number(v)]!.code;
    setCode(c);
    if (viewing) void run(c, strict);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-5 pt-4 pb-3">
        <div>
          <h1 className="m-0 text-2xl font-bold tracking-tight">{t('appName')}</h1>
          <p className="mt-0.5 max-w-[62ch] text-muted">{t('intro')}</p>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm" aria-label="Compiler, Engine, Scope Manager">
          {[['🛠️', 'Compiler', t('castCompiler')], ['⚙️', 'Engine', t('castEngine')], ['📒', 'Scope Manager', t('castSM')]].map(([i, n, r]) => (
            <li key={n} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel py-1 pr-2.5 pl-2 text-muted">
              <span aria-hidden="true">{i}</span><b className="font-semibold text-ink">{n}</b> {r}
            </li>
          ))}
        </ul>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 px-3 pb-3 md:grid-cols-2 xl:grid-cols-[minmax(280px,1fr)_minmax(340px,1.25fr)_minmax(260px,0.95fr)]">
        <section className="flex min-h-[320px] flex-col overflow-hidden rounded-[10px] border border-line bg-panel" aria-label={t('codeLabel')}>
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line bg-panel-2 px-3 py-2.5">
            <select className="field" aria-label={t('exampleLabel')} value={example} onChange={(e) => pickExample(e.target.value)}>
              {EXAMPLES.map((ex, i) => <option key={i} value={i}>{ex[lang]}</option>)}
              <option value="custom">{t('custom')}</option>
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted">
              <input type="checkbox" className="size-4 accent-focus" checked={strict}
                onChange={(e) => { setStrict(e.target.checked); if (viewing) void run(code, e.target.checked); }} />
              Strict mode
            </label>
          </div>
          <div className="min-h-[260px] flex-1 md:min-h-0">
            <CodeView value={code} readOnly={viewing} highlight={highlight} label={t('codeLabel')}
              onChange={(v) => { setCode(v); setExample('custom'); }} onRun={() => void run(code, strict)} />
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line bg-panel-2 px-3 py-2.5">
            {viewing
              ? <button className="btn" onClick={edit}>{t('edit')}</button>
              : <button className="btn primary" onClick={() => void run(code, strict)}>{t('run')}</button>}
          </div>
        </section>

        <section className="flex min-h-[360px] flex-col overflow-hidden rounded-[10px] border border-line bg-panel" aria-label={t('conversation')}>
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line bg-panel-2 px-3 py-2.5">
            <span className="font-semibold">{phase ? t(phase === 1 ? 'phase1' : 'phase2') : t('conversation')}</span>
            <div className="seg" role="group" aria-label={t('modeLabel')}>
              {MODES.map((md) => (
                <button key={md} type="button" aria-pressed={md === mode}
                  onClick={() => { setPlaying(false); set({ mode: md }); if (urlMode) setParams((p) => { p.delete('mode'); return p; }, { replace: true }); }}>
                  {t(md === 'group' ? 'modeGroup' : md === 'sub' ? 'modeSub' : 'modeStep')}
                </button>
              ))}
            </div>
            <span className="text-sm text-muted tabular-nums">
              {viewing && (mode === 'step' ? `${idx + 1} / ${total}` : `${t(mode === 'sub' ? 'subWord' : 'groupWord')} ${pos + 1} / ${count}`)}
            </span>
          </div>
          <div className="h-[3px] bg-line"><div className="h-full bg-ink transition-[width]" style={{ width: viewing ? `${((idx + 1) / total) * 100}%` : 0 }} /></div>
          <div className="flex min-h-0 flex-1 flex-col overflow-auto p-3" aria-live="polite" onMouseLeave={() => setHover(null)}>
            {viewing ? (
              <Conversation steps={steps} g={g} mode={mode} idx={idx}
                onRange={setHover} />
            ) : (
              <div className="m-auto max-w-[36ch] text-center text-muted">
                {failed ? <strong className="text-error">{t('timeout')}</strong> : (
                  <><strong className="mb-1 block text-[1.05rem] text-ink">{t(edited ? 'emptyEditTitle' : 'emptyStartTitle')}</strong>{t(edited ? 'emptyEdit' : 'emptyStart')}</>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 border-t border-line bg-panel-2 px-3 py-2.5">
            <button className="btn" title={t('first')} aria-label={t('first')} disabled={atStart} onClick={() => { setPlaying(false); go(0); }}>⏮</button>
            <button className="btn" disabled={atStart} onClick={() => { setPlaying(false); move(-1); }}>{t('prev')}</button>
            <button className="btn" disabled={atEnd} onClick={() => { setPlaying(false); move(1); }}>{t('next')}</button>
            <button className="btn" disabled={!viewing || (atEnd && !playing)} onClick={() => setPlaying((p) => !p)}>{playing ? t('pause') : t('play')}</button>
            <button className="btn" title={t('last')} aria-label={t('last')} disabled={atEnd} onClick={() => { setPlaying(false); go(total - 1); }}>⏭</button>
            <span className="flex-1" />
            <select className="field" aria-label={t('speed')} value={speed} onChange={(e) => set({ speed: Number(e.target.value) })}>
              <option value={1600}>{t('slow')}</option>
              <option value={900}>{t('medium')}</option>
              <option value={400}>{t('fast')}</option>
            </select>
          </div>
        </section>

        <section className="flex min-h-[260px] flex-col overflow-hidden rounded-[10px] border border-line bg-panel md:col-span-2 xl:col-span-1" aria-label={t('bucketsTitle')}>
          <div className="border-b border-line bg-panel-2 px-3 py-2.5 font-semibold">{t('bucketsTitle')}</div>
          <div className="flex min-h-0 flex-1 flex-col overflow-auto p-3">
            <Buckets list={step ? step.buckets : null} prev={prevBuckets} />
          </div>
          <div className="space-y-1 border-t border-line bg-panel-2 px-3 py-2.5 text-[0.82rem] text-muted">
            <p className="m-0"><span className="sw d" />{t('legend1')}</p>
            <p className="m-0"><span className="sw" />{t('legend2')}</p>
            <p className="m-0">{t('legend3')}</p>
          </div>
        </section>
      </main>
    </div>
  );
}
