// Minimal HTTP entry: POST /api/tutor only, loopback by default, same-origin callers, body ≤ 32 KB, rate-limited.
import { createServer } from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { handleTutor, rateLimiter, type TutorClient } from './tutor';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '127.0.0.1';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173').split(',');
const MAX_BODY = 32 * 1024;
const perIp = rateLimiter(30, 60 * 60 * 1000); // 30 questions per hour per IP
const total = rateLimiter(300, 60 * 60 * 1000); // and a ceiling on total spend

let client: Anthropic | undefined;
// created on first use, so the server starts (and answers "not configured") without credentials
const getClient = () => (client ??= new Anthropic()) as unknown as TutorClient;

const server = createServer((req, res) => {
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'POST' || req.url !== '/api/tutor') return send(404, { error: 'not-found' });
  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return send(403, { error: 'forbidden-origin' });
  if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'json-only' });
  const ip = req.socket.remoteAddress ?? '?';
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
});

server.listen(PORT, HOST, () => console.log(`tutor proxy on http://${HOST}:${PORT}/api/tutor`));
