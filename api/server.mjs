import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { pathToFileURL } from 'node:url';

export function createStudyServer() {
  const origin = process.env.UI_ORIGIN || 'http://localhost:3101';
  // Deterministic synthetic scores, not observations about a real student.
  const courses = ['SEN0415', 'COM0402'];
  let tick = 0;
  const start = Date.now();
  const rows = Object.fromEntries(courses.map((course, c) => [course, Array.from({ length: 60 }, (_, i) => ({ time: start - (60 - i) * 60000, value: Number((45 + c * 12 + i * 0.3 + Math.sin(i / 4) * 3).toFixed(2)) }))]));
  function parameters(url) {
    const course = url.searchParams.get('course') || 'SEN0415';
    const limit = Number(url.searchParams.get('limit') || 30);
    if (!courses.includes(course) || !Number.isInteger(limit) || limit < 1 || limit > 120) throw new Error('Invalid course or limit (1-120).');
    return { course, limit };
  }
  const server = createServer((req, res) => {
    if (req.headers.origin && req.headers.origin !== origin) { res.writeHead(403); res.end(); return; }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (req.method !== 'GET') { res.writeHead(405); res.end(JSON.stringify({ error: 'GET only' })); return; }
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health') { res.end(JSON.stringify({ status: 'ok', data: 'simulated' })); return; }
    if (url.pathname !== '/samples') { res.writeHead(404); res.end(JSON.stringify({ error: 'Not found' })); return; }
    try {
      const { course, limit } = parameters(url);
      const from = Number(url.searchParams.get('from') ?? 0);
      const to = Number(url.searchParams.get('to') ?? Date.now());
      if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) throw new Error('Invalid time range.');
      res.end(JSON.stringify(rows[course].filter((p) => p.time >= from && p.time <= to).slice(-limit)));
    } catch (error) { res.writeHead(400); res.end(JSON.stringify({ error: error.message })); }
  });
  const websocket = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname !== '/live' || (req.headers.origin && req.headers.origin !== origin)) throw new Error('Not allowed');
      const selection = parameters(url);
      websocket.handleUpgrade(req, socket, head, (client) => { client.selection = selection; client.send(JSON.stringify(rows[selection.course].slice(-selection.limit))); });
    } catch { socket.write('HTTP/1.1 400 Bad Request\r\n\r\n'); socket.destroy(); }
  });
  const interval = setInterval(() => {
    tick++;
    courses.forEach((course, c) => {
      rows[course].push({ time: Date.now(), value: Number((63 + c * 12 + Math.sin(tick / 6) * 4 + Math.sin(tick / 13)).toFixed(2)) });
      rows[course] = rows[course].slice(-120);
    });
    websocket.clients.forEach((client) => { if (client.readyState === 1) client.send(JSON.stringify(rows[client.selection.course].slice(-client.selection.limit))); });
  }, 2000);
  return { server, close: async () => { clearInterval(interval); websocket.clients.forEach((client) => client.terminate()); websocket.close(); await new Promise((resolve) => server.close(resolve)); } };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = createStudyServer();
  app.server.listen(3102, '0.0.0.0', () => console.log('Simulated study REST/WebSocket API on :3102'));
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => app.close().then(() => process.exit(0)));
}
