const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { createHarness } = require('../harness/server.cjs');

test('loopback recorder validates source and writes evidence with unverified status', async t => {
  const output = await fs.mkdtemp(path.join(os.tmpdir(), 'm0-harness-'));
  const { server, token } = createHarness({ output });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { await new Promise(resolve => server.close(resolve)); await fs.rm(output, { recursive: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = (url, data, authorized = true) => fetch(base + url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base,
      ...(authorized ? { 'X-Gate-Token': token } : {}) }, body: JSON.stringify(data) });
  assert.equal((await fetch(base + '/does-not-exist')).status, 404);
  assert.equal((await send('/api/runs', { displaySurface: 'monitor' }, false)).status, 403);
  assert.equal((await send('/api/runs', { displaySurface: 'window' })).status, 422);
  const page = await (await fetch(base)).text();
  assert.ok(page.includes(token)); assert.ok(!page.includes('__TOKEN__'));
  const created = await send('/api/runs', { displaySurface: 'monitor', browser: 'synthetic' });
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const metadata = JSON.parse(await fs.readFile(path.join(output, id, 'metadata.json'), 'utf8'));
  assert.equal(metadata.gate, 'unverified');
  assert.equal((await send(`/api/runs/${id}/frame`, { not: 'png' })).status, 422);
  const review = await (await send(`/api/runs/${id}/review`, { positiveControlVisible: false, observations: [] })).json();
  assert.equal(review.status, 'unverified');
  assert.equal((await send(`/api/runs/${id}/review`, { positiveControlVisible: true,
    positiveControlFrame: 'nonexistent.png', observations: [] })).status, 422);
  assert.equal((await send(`/api/runs/${id}/review`, { positiveControlVisible: true,
    positiveControlFrame: '../outside.png', observations: [] })).status, 422);
  const wrongOrigin = await fetch(base + '/api/runs', { method: 'POST', headers: { Origin: 'https://external.example', 'X-Gate-Token': token }, body: '{}' });
  assert.equal(wrongOrigin.status, 403);
});
