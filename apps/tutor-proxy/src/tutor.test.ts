import { describe, expect, it } from 'vitest';
import Anthropic from '@anthropic-ai/sdk';
import { contextBlock, handleTutor, MODEL, rateLimiter, REFUSAL_REPLY, TutorRequest, type TutorClient } from './tutor';

const req = (over: Partial<TutorRequest> = {}): TutorRequest => ({
  question: { id: 'po-var-hoist', type: 'predict-output', prompt: 'Nə çap olunur?', code: 'console.log(a);\nvar a = 2;' },
  answer: 'ReferenceError', expected: 'undefined', explanation: 'var hoist olunur.',
  misconceptions: [{ title: 'TDZ vs undefined', explanation: 'var → undefined' }],
  attempt: 1, history: [], message: 'Niyə səhvdir?', ...over,
});

function fake(reply: unknown | Error) {
  const calls: unknown[] = [];
  const client = { beta: { messages: { create: async (p: unknown) => { calls.push(p); if (reply instanceof Error) throw reply; return reply; } } } };
  return { client: () => client as unknown as TutorClient, calls };
}
const ok = (text: string, stop = 'end_turn') => ({ stop_reason: stop, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }] });
const H = new Headers();

describe('tutor proxy', () => {
  it('withholds the correct answer on the first attempt only', () => {
    expect(contextBlock(req())).not.toContain('Düzgün cavab');
    expect(contextBlock(req())).toContain('cavabı açma');
    expect(contextBlock(req({ attempt: 2 }))).toContain('Düzgün cavab: undefined');
  });

  it('calls Claude with the system prompt, context and history, and returns the text', async () => {
    const f = fake(ok('Birinci sətirdə a hansı qutudadır?'));
    const history = [{ role: 'user' as const, content: 'salam' }, { role: 'assistant' as const, content: 'salam!' }];
    const r = await handleTutor(req({ history }), f.client);
    expect(r).toEqual({ status: 200, body: { reply: 'Birinci sətirdə a hansı qutudadır?' } });
    const p = f.calls[0] as { model: string; system: { text: string }[]; messages: unknown[] };
    expect(p.model).toBe(MODEL);
    expect(p.system[1]!.text).toContain('console.log(a);');
    expect(p.messages).toEqual([...history, { role: 'user', content: 'Niyə səhvdir?' }]);
  });

  it('rejects malformed or oversized input before calling Claude', async () => {
    const f = fake(ok('x'));
    for (const bad of [null, { ...req(), extra: 1 }, req({ message: 'x'.repeat(1001) }), req({ history: [{ role: 'assistant', content: 'hi' }] })]) {
      expect((await handleTutor(bad, f.client)).status).toBe(400);
    }
    expect(f.calls).toHaveLength(0);
  });

  it('maps refusals and API errors', async () => {
    expect((await handleTutor(req(), fake(ok('', 'refusal')).client)).body).toEqual({ reply: REFUSAL_REPLY });
    expect((await handleTutor(req(), fake(new Anthropic.AuthenticationError(401, undefined, 'x', H)).client)).status).toBe(503);
    expect((await handleTutor(req(), fake(new Anthropic.RateLimitError(429, undefined, 'x', H)).client)).status).toBe(429);
    expect((await handleTutor(req(), fake(new Anthropic.InternalServerError(500, undefined, 'x', H)).client)).status).toBe(502);
    expect((await handleTutor(req(), () => { throw new Error('no credentials'); })).status).toBe(503);
  });

  it('rate limiter allows N per window per key', () => {
    let t = 0;
    const allow = rateLimiter(2, 1000, () => t);
    expect([allow('a'), allow('a'), allow('a'), allow('b')]).toEqual([true, true, false, true]);
    t = 1000;
    expect(allow('a')).toBe(true);
  });
});
