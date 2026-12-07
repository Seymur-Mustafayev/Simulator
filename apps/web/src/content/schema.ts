import { z } from 'zod';

export const MISCONCEPTION_IDS = [
  'dynamic-scope-confusion', 'let-not-hoisted', 'var-function-scoped-vs-block', 'assignment-vs-declaration',
  'target-vs-source', 'shadowing-lookup-order', 'closure-captures-variable-not-value', 'tdz-vs-undefined',
  'accidental-global', 'function-hoisting-vs-expression',
] as const;
export const MisconceptionId = z.enum(MISCONCEPTION_IDS);
export type MisconceptionId = z.infer<typeof MisconceptionId>;

export const Text = z.object({ az: z.string().min(1), en: z.string().min(1) });
export type Text = z.infer<typeof Text>;

/** Fields every question has; each question type extends this with `type` and its own fields. */
export const baseQuestion = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  chapter: z.union([z.literal(1), z.literal(2)]),
  topic: z.string().min(1),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  code: z.string().min(1),
  strict: z.boolean().default(false),
  prompt: Text.optional(),
  misconceptionIds: z.array(MisconceptionId).min(1),
  hints: z.tuple([Text, Text]),
  explanation: Text,
});

export const Misconception = z.object({ title: Text, explanation: Text, metaphor: Text });
