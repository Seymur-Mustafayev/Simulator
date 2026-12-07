// Pure progress logic: Leitner boxes for spaced repetition, per-misconception mastery, daily streak.
// Storage lives elsewhere (repository.ts), so a backend can replace localStorage later.
import { z } from 'zod';
import { MisconceptionId } from '../content/schema';

/** days until a card in box N is due again */
export const INTERVALS = [0, 1, 2, 4, 8, 16] as const;
export const MAX_BOX = 5;
/** how fast mastery follows new results (exponential moving average) */
export const MASTERY_RATE = 0.3;

const Card = z.object({ box: z.number().int().min(1).max(MAX_BOX), due: z.number().int(), seen: z.number().int(), correct: z.number().int() });
export const ProgressState = z.object({
  version: z.literal(1),
  cards: z.record(z.string(), Card),
  mastery: z.partialRecord(MisconceptionId, z.number().min(0).max(1)),
  streak: z.object({ count: z.number().int().min(0), lastDay: z.number().int().nullable() }),
  hintsUsed: z.number().int().min(0),
  revealed: z.number().int().min(0),
});
export type ProgressState = z.infer<typeof ProgressState>;
export type Card = z.infer<typeof Card>;

export const emptyProgress = (): ProgressState => ({
  version: 1, cards: {}, mastery: {}, streak: { count: 0, lastDay: null }, hintsUsed: 0, revealed: 0,
});

/** Local calendar day as an integer (days since 1970-01-01), so "tomorrow" follows the learner's clock. */
export const dayOf = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

export interface Attempt {
  qid: string;
  correct: boolean;
  hintsUsed: number;
  revealed: boolean;
  /** misconceptions this question trains */
  trains: MisconceptionId[];
  /** misconceptions the wrong answer revealed */
  diagnosed: MisconceptionId[];
}

/** 1 = clean, 0.5 = correct with hints, 0 = wrong or revealed */
export const score = (a: Attempt) => (!a.correct || a.revealed ? 0 : a.hintsUsed > 0 ? 0.5 : 1);

export function applyAttempt(s: ProgressState, a: Attempt, today: number): ProgressState {
  const q = score(a);
  const prev = s.cards[a.qid];
  const box = q === 1 ? Math.min(MAX_BOX, (prev?.box ?? 0) + 1) : q === 0.5 ? (prev?.box ?? 1) : 1;
  const card: Card = { box, due: today + INTERVALS[box]!, seen: (prev?.seen ?? 0) + 1, correct: (prev?.correct ?? 0) + (q > 0 ? 1 : 0) };

  const mastery = { ...s.mastery };
  const move = (id: MisconceptionId, target: number) => {
    const m = mastery[id] ?? 0;
    mastery[id] = m + MASTERY_RATE * (target - m);
  };
  for (const id of a.trains) if (!a.diagnosed.includes(id)) move(id, q);
  for (const id of a.diagnosed) move(id, 0);

  const last = s.streak.lastDay;
  const streak = last === today ? s.streak : { count: last === today - 1 ? s.streak.count + 1 : 1, lastDay: today };
  return {
    ...s, cards: { ...s.cards, [a.qid]: card }, mastery, streak,
    hintsUsed: s.hintsUsed + a.hintsUsed, revealed: s.revealed + (a.revealed ? 1 : 0),
  };
}

/** Streak still alive today? (practised today or yesterday) */
export const liveStreak = (s: ProgressState, today: number) =>
  s.streak.lastDay !== null && s.streak.lastDay >= today - 1 ? s.streak.count : 0;

export interface Q { id: string; misconceptionIds: readonly MisconceptionId[] }

/** Seen questions due today or earlier, most overdue first, then lowest box. */
export function dueQuestions<T extends Q>(s: ProgressState, qs: T[], today: number): T[] {
  return qs
    .filter((q) => { const c = s.cards[q.id]; return c !== undefined && c.due <= today; })
    .sort((x, y) => s.cards[x.id]!.due - s.cards[y.id]!.due || s.cards[x.id]!.box - s.cards[y.id]!.box);
}

const weakness = (s: ProgressState, q: Q) => Math.min(...q.misconceptionIds.map((id) => s.mastery[id] ?? 0));

/** What to practise next: a due card, else an unseen question on the weakest misconception, else the soonest due. */
export function nextQuestion<T extends Q>(s: ProgressState, qs: T[], today: number, skip?: string): T | undefined {
  const pool = qs.filter((q) => q.id !== skip);
  const due = dueQuestions(s, pool, today);
  if (due.length) return due[0];
  const fresh = pool.filter((q) => !s.cards[q.id]);
  if (fresh.length) return fresh.reduce((best, q) => (weakness(s, q) < weakness(s, best) ? q : best));
  return [...pool].sort((x, y) => s.cards[x.id]!.due - s.cards[y.id]!.due)[0];
}
