import { describe, expect, it } from 'vitest';
import { applyAttempt, dayOf, dueQuestions, emptyProgress, liveStreak, nextQuestion, type Attempt } from './model';

const T = 20_000;
const att = (over: Partial<Attempt> = {}): Attempt =>
  ({ qid: 'a', correct: true, hintsUsed: 0, revealed: false, trains: ['tdz-vs-undefined'], diagnosed: [], ...over });

describe('progress model', () => {
  it('Leitner: clean answers promote and push the due date out; wrong resets to box 1, due today', () => {
    let s = applyAttempt(emptyProgress(), att(), T);
    expect(s.cards.a).toMatchObject({ box: 1, due: T + 1, seen: 1, correct: 1 });
    s = applyAttempt(s, att(), T + 1);
    expect(s.cards.a).toMatchObject({ box: 2, due: T + 3 });
    s = applyAttempt(s, att({ correct: false }), T + 3);
    expect(s.cards.a).toMatchObject({ box: 1, due: T + 4, seen: 3, correct: 2 });
  });

  it('hints keep the box; a revealed answer counts as wrong', () => {
    let s = applyAttempt(emptyProgress(), att(), T);
    s = applyAttempt(s, att(), T + 1); // box 2
    expect(applyAttempt(s, att({ hintsUsed: 2 }), T + 3).cards.a!.box).toBe(2);
    const r = applyAttempt(s, att({ revealed: true, hintsUsed: 2 }), T + 3);
    expect(r.cards.a!.box).toBe(1);
    expect(r).toMatchObject({ hintsUsed: 2, revealed: 1 });
  });

  it('mastery rises on clean answers and drops for diagnosed misconceptions', () => {
    let s = applyAttempt(emptyProgress(), att(), T);
    expect(s.mastery['tdz-vs-undefined']).toBeCloseTo(0.3);
    s = applyAttempt(s, att({ correct: false, diagnosed: ['tdz-vs-undefined', 'let-not-hoisted'] }), T);
    expect(s.mastery['tdz-vs-undefined']).toBeCloseTo(0.21);
    expect(s.mastery['let-not-hoisted']).toBe(0);
  });

  it('streak: same day keeps, next day grows, a gap restarts; it shows 0 once a day is missed', () => {
    let s = applyAttempt(emptyProgress(), att(), T);
    s = applyAttempt(s, att(), T);
    expect(s.streak).toEqual({ count: 1, lastDay: T });
    s = applyAttempt(s, att(), T + 1);
    expect(s.streak.count).toBe(2);
    expect(liveStreak(s, T + 2)).toBe(2);
    expect(liveStreak(s, T + 3)).toBe(0);
    expect(applyAttempt(s, att(), T + 5).streak.count).toBe(1);
  });

  it('due list and next question: due first, then unseen on the weakest misconception', () => {
    const qs = [
      { id: 'a', misconceptionIds: ['tdz-vs-undefined' as const] },
      { id: 'b', misconceptionIds: ['tdz-vs-undefined' as const] },
      { id: 'c', misconceptionIds: ['let-not-hoisted' as const] },
    ];
    let s = applyAttempt(emptyProgress(), att(), T); // a due T+1, tdz mastery 0.3
    expect(dueQuestions(s, qs, T)).toEqual([]);
    expect(nextQuestion(s, qs, T)!.id).toBe('c'); // unseen, weakest (0 < 0.3)
    expect(dueQuestions(s, qs, T + 1).map((q) => q.id)).toEqual(['a']);
    expect(nextQuestion(s, qs, T + 1)!.id).toBe('a');
    expect(nextQuestion(s, qs, T + 1, 'a')!.id).toBe('c');
    s = applyAttempt(applyAttempt(s, att({ qid: 'b' }), T), att({ qid: 'c' }), T);
    expect(nextQuestion(s, qs, T, 'a')!.id).toBe('b'); // nothing due or unseen: soonest due
  });

  it('dayOf uses the local calendar day', () => {
    expect(dayOf(new Date(2026, 0, 2, 23, 59)) - dayOf(new Date(2026, 0, 2, 0, 1))).toBe(0);
    expect(dayOf(new Date(2026, 0, 3, 0, 0)) - dayOf(new Date(2026, 0, 2, 23, 59))).toBe(1);
  });
});
