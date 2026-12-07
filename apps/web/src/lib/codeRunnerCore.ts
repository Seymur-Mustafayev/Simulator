// Runs learner code and returns its output in the engine's format: console lines, then the uncaught
// error kind. Only ever called inside codeRunner.worker.ts (a disposable, network-less worker).

/** Format a logged value the way the engine's console does. */
export function show(v: unknown, nested = false): string {
  if (typeof v === 'string') return nested ? `'${v}'` : v;
  if (typeof v === 'function') return `ƒ ${v.name}()`;
  if (Array.isArray(v)) return `[${v.map((x) => show(x, true)).join(', ')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `${k}: ${show(x, true)}`).join(', ')}}`;
  if (Object.is(v, -0)) return '0';
  return String(v);
}

const kindOf = (e: unknown) => (e instanceof Error ? e.name : 'Error');

export function runCode(code: string, strict: boolean): Promise<string> {
  const lines: string[] = [];
  const log = (...args: unknown[]) => { lines.push(args.map((a) => show(a)).join(' ')); };
  const fakeConsole = { log, info: log, warn: log, error: log };
  return new Promise((resolve) => {
    let pending = 0;
    let done = false;
    const finish = (err?: unknown) => {
      if (done) return;
      done = true;
      resolve([...lines, ...(err === undefined ? [] : [kindOf(err)])].join('\n'));
    };
    // timers are queued in order; the run ends when none are left (the worker's own timeout covers loops)
    const fakeSetTimeout = (fn: unknown, ms = 0, ...args: unknown[]) => {
      if (typeof fn !== 'function') return 0;
      pending++;
      return setTimeout(() => {
        pending--;
        if (done) return;
        try { fn(...args); } catch (e) { finish(e); return; }
        if (pending === 0) finish();
      }, Number(ms) || 0);
    };
    try {
      // eslint-disable-next-line no-new-func -- the one sanctioned use: inside the sandbox worker only
      const fn = new Function('console', 'setTimeout', (strict ? '"use strict";\n' : '') + code);
      fn(fakeConsole, fakeSetTimeout);
    } catch (e) {
      finish(e);
      return;
    }
    if (pending === 0) finish();
  });
}
