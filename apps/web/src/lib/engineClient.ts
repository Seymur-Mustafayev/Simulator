import type { SimulateOptions, Step } from '@scope/engine';

export class SimulationTimeout extends Error {}

/** Run the engine in a fresh Web Worker; terminate it if it doesn't answer within timeoutMs. */
export function runSimulation(src: string, opts: SimulateOptions = {}, timeoutMs = 10_000): Promise<Step[]> {
  // the engine caps its own steps and loops; this only catches a hung worker, and also covers loading it on a slow device
  // shortcut: one worker per run (~ms to spin up); pool it if runs become frequent (e.g. live grading)
  const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<Step[]>((resolve, reject) => {
    const timer = setTimeout(() => { worker.terminate(); reject(new SimulationTimeout()); }, timeoutMs);
    worker.onmessage = (e: MessageEvent<{ steps: Step[] }>) => { clearTimeout(timer); worker.terminate(); resolve(e.data.steps); };
    worker.onerror = (e) => { clearTimeout(timer); worker.terminate(); reject(new Error(e.message)); };
    worker.postMessage({ id: 0, src, opts });
  });
}
