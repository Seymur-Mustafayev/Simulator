// HTTP handler: POST /api/tutor only, same-origin callers, body ≤ 32 KB, rate-limited.
// Default export is the Vercel entrypoint; server.ts wraps it for local runs.
import type { IncomingMessage, ServerResponse } from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { handleTutor, rateLimiter, type TutorClient } from './tutor';

// extra allowed origins (comma-separated); the site's own origin is always allowed
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173').split(',');
const MAX_BODY = 32 * 1024;
// shortcut: in-memory limits are per instance (Vercel may run several); move to a shared store (e.g. Redis) if abused
const perIp = rateLimiter(30, 60 * 60 * 1000); // 30 questions per hour per IP
const total = rateLimiter(300, 60 * 60 * 1000); // and a ceiling on total spend

let client: Anthropic | undefined;
// created on first use, so the handler answers "not configured" without credentials
const getClient = () => (client ??= new Anthropic()) as unknown as TutorClient;

/** Origin must be this site (same host) or explicitly allowed; requests without Origin are non-browser. */
export function originAllowed(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  try { return !!host && new URL(origin).host === host; } catch { return false; }
}

const header = (req: IncomingMessage, name: string) => {
  const v = req.headers[name];
  return Array.isArray(v) ? v[0] : v;
};

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'POST' || req.url?.split('?')[0] !== '/api/tutor') return send(404, { error: 'not-found' });
  if (!originAllowed(header(req, 'origin'), header(req, 'x-forwarded-host') ?? header(req, 'host'))) return send(403, { error: 'forbidden-origin' });
  if (!header(req, 'content-type')?.startsWith('application/json')) return send(415, { error: 'json-only' });
  // on Vercel the socket is the platform's; it sets x-forwarded-for to the client IP. Locally the header is ignored (spoofable).
  const ip = (process.env.VERCEL ? header(req, 'x-forwarded-for')?.split(',')[0]?.trim() : undefined) ?? req.socket.remoteAddress ?? '?';
  if (!perIp(ip) || !total('*')) return send(429, { error: 'rate-limited' });

  let size = 0;
  const chunks: Buffer[] = [];
  req.on('data', (c: Buffer) => {
    size += c.length;
    if (size > MAX_BODY) { send(413, { error: 'too-large' }); req.destroy(); return; }
    chunks.push(c);
  });
  req.on('end', async () => {
    if (res.headersSent) return;
    let body: unknown;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(400, { error: 'invalid-json' }); }
    const r = await handleTutor(body, getClient);
    send(r.status, r.body);
  });
}
