import { runCode } from './codeRunnerCore';

// Lock the worker down before any learner code runs: no network, no nested workers, no script loading.
const post = self.postMessage.bind(self);
const g = self as unknown as Record<string, unknown>;
for (const k of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'Worker', 'SharedWorker',
  'indexedDB', 'caches', 'BroadcastChannel', 'postMessage', 'close']) {
  try { Object.defineProperty(g, k, { value: undefined, writable: false, configurable: false }); } catch { /* not present */ }
}

self.onmessage = async (e: MessageEvent<{ code: string; strict: boolean }>) => {
  self.onmessage = null; // one run per worker
  post(await runCode(e.data.code, e.data.strict));
};
