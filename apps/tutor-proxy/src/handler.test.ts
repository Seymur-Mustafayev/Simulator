import { describe, expect, it } from 'vitest';
import { originAllowed } from './handler';

describe('originAllowed', () => {
  it('allows the site itself, the dev origin and non-browser calls', () => {
    expect(originAllowed('https://simulator.vercel.app', 'simulator.vercel.app')).toBe(true);
    expect(originAllowed('http://localhost:5173', '127.0.0.1:8787')).toBe(true);
    expect(originAllowed(undefined, 'simulator.vercel.app')).toBe(true);
  });
  it('rejects other sites and junk', () => {
    expect(originAllowed('https://evil.example', 'simulator.vercel.app')).toBe(false);
    expect(originAllowed('https://simulator.vercel.app.evil.example', 'simulator.vercel.app')).toBe(false);
    expect(originAllowed('not a url', 'simulator.vercel.app')).toBe(false);
    expect(originAllowed('https://evil.example', undefined)).toBe(false);
  });
});
