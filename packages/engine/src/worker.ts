// Web Worker entry: runs the engine off the main thread. The page terminates the worker on timeout.
import { simulate } from './simulate';
import type { SimulateOptions, Step } from './types';

export interface SimRequest { id: number; src: string; opts?: SimulateOptions }
export interface SimResponse { id: number; steps: Step[] }

self.onmessage = (e: MessageEvent<SimRequest>) => {
  const { id, src, opts } = e.data;
  self.postMessage({ id, steps: simulate(src, opts) } satisfies SimResponse);
};
