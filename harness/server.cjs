const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { evaluate } = require('./gate.cjs');
const MAX_BYTES = 96 * 1024 * 1024;
const MIME = { '/': ['recorder.html', 'text/html; charset=utf-8'], '/recorder.js': ['recorder.js', 'text/javascript; charset=utf-8'] };

function createHarness({ output = path.join(__dirname, '..', 'artifacts'), token = crypto.randomBytes(24).toString('hex') } = {}) {
  const runs = new Map();
  const server = http.createServer(async (req, res) => {
    const base = `http://127.0.0.1:${server.address().port}`;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; img-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'");
    const reply = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(value)); };
    try {
      if (req.headers.host !== `127.0.0.1:${server.address().port}`) return reply(403, { error: 'Invalid host' });
      if (req.method === 'GET' && MIME[req.url]) {
        const [name, type] = MIME[req.url];
        let content = await fs.readFile(path.join(__dirname, name), 'utf8');
        if (req.url === '/') content = content.replace('__TOKEN__', token);
        res.writeHead(200, { 'Content-Type': type }); return res.end(content);
      }
      if (req.method !== 'POST') return reply(404, { error: 'Not found' });
      if (req.headers.origin !== base || req.headers['x-gate-token'] !== token) return reply(403, { error: 'Invalid origin/token' });
      const chunks = []; let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BYTES) return reply(413, { error: 'Evidence exceeds 96 MiB; shorten recording.' });
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      if (req.url === '/api/runs') {
        const metadata = JSON.parse(body.toString());
        if (metadata.displaySurface !== 'monitor') return reply(422, { error: 'Select an entire display, not a tab or window.' });
        const id = crypto.randomUUID(); const directory = path.join(output, id);
        await fs.mkdir(directory, { recursive: true });
        const record = { ...metadata, id, createdAt: new Date().toISOString(), gate: 'unverified' };
        await fs.writeFile(path.join(directory, 'metadata.json'), JSON.stringify(record, null, 2));
        runs.set(id, { directory, nextFrame: 0 });
        return reply(201, { id });
      }
      const route = /^\/api\/runs\/([\da-f-]{36})\/(frame|video|review|events)$/.exec(req.url);
      if (!route || !runs.has(route[1])) return reply(404, { error: 'Unknown run' });
      const run = runs.get(route[1]); const kind = route[2];
      if (kind === 'frame') {
        if (!body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return reply(422, { error: 'Expected PNG' });
        const name = `frame-${String(run.nextFrame++).padStart(4, '0')}.png`;
        await fs.writeFile(path.join(run.directory, name), body, { flag: 'wx' });
        return reply(201, { file: name });
      }
      if (kind === 'video') {
        if (!body.length || !body.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return reply(422, { error: 'Expected WebM' });
        await fs.writeFile(path.join(run.directory, 'chrome-display.webm'), body, { flag: 'wx' });
        return reply(201, { file: 'chrome-display.webm' });
      }
      if (kind === 'events') {
        const event = JSON.parse(body.toString());
        await fs.appendFile(path.join(run.directory, 'events.jsonl'), JSON.stringify({ at: new Date().toISOString(), event }) + '\n');
        return reply(201, { saved: true });
      }
      const review = JSON.parse(body.toString());
      // The stored source wins over review input; a reviewer cannot relabel a tab as a monitor.
      const metadata = JSON.parse(await fs.readFile(path.join(run.directory, 'metadata.json'), 'utf8'));
      const evidence = [review.positiveControlFrame,
        ...(Array.isArray(review.observations) ? review.observations.flatMap(row => [row.frame, row.localEvidence]) : [])];
      if (review.positiveControlVisible === true) {
        // Every asserted observation must point at a real file inside this run.
        // A reviewer may copy local witness images into the run before reviewing.
        for (const name of evidence) {
          if (typeof name !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(png|webm)$/.test(name)) {
            return reply(422, { error: 'Review needs safe local evidence filenames, including a positive-control frame.' });
          }
          try { if (!(await fs.stat(path.join(run.directory, name))).isFile()) throw Error(); }
          catch { return reply(422, { error: 'Referenced evidence file is missing.' }); }
        }
      }
      const verdict = evaluate({ ...review, displaySurface: metadata.displaySurface });
      await fs.writeFile(path.join(run.directory, 'review.json'), JSON.stringify({ review, verdict }, null, 2));
      return reply(200, verdict);
    } catch (error) {
      return reply(error instanceof SyntaxError ? 400 : 500, { error: error instanceof SyntaxError ? 'Invalid JSON' : 'Evidence write failed' });
    }
  });
  return { server, token };
}
if (require.main === module) {
  const { server } = createHarness();
  server.listen(0, '127.0.0.1', () => console.log(`M0 recorder: http://127.0.0.1:${server.address().port}`));
}
module.exports = { createHarness };
