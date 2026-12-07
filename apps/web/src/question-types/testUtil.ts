import { simulate } from '@scope/engine';

const text = { az: 'x', en: 'x' };
/** Minimal valid base fields so grader tests only spell out what matters. */
export const baseFields = (code: string) => ({
  id: 't', chapter: 1 as const, topic: 't', difficulty: 1 as const, code, strict: false,
  misconceptionIds: ['shadowing-lookup-order' as const], hints: [text, text] as [typeof text, typeof text], explanation: text,
});
export const run = (code: string, strict = false) => simulate(code, { strict });
