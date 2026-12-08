// Local entry (`npm start`): serves the same handler Vercel uses, on loopback by default.
import { createServer } from 'node:http';
import handler from './handler';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '127.0.0.1';

createServer(handler).listen(PORT, HOST, () => console.log(`tutor proxy on http://${HOST}:${PORT}/api/tutor`));
