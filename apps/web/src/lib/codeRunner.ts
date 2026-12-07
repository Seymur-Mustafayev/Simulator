export const RUN_TIMEOUT_MS = 2000;
export const TIMEOUT_KIND = 'Timeout';

/** Run learner code in a fresh sandboxed worker; output uses the engine's format. Infinite loops end as `Timeout`. */
export function runUserCode(code: string, strict: boolean, timeoutMs = RUN_TIMEOUT_MS): Promise<string> {
  const worker = new Worker(new URL('./codeRunner.worker.ts', import.meta.url), { type: 'module' });
  return new Promise((resolve) => {
    const end = (out: string) => { clearTimeout(timer); worker.terminate(); resolve(out); };
    const timer = setTimeout(() => end(TIMEOUT_KIND), timeoutMs);
    worker.onmessage = (e: MessageEvent<string>) => end(e.data);
    worker.onerror = (e) => { e.preventDefault(); end('Error'); };
    worker.postMessage({ code, strict });
  });
}
