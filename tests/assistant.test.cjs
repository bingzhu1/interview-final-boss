const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Assistant, History } = require('../src/assistant.cjs');
const { normalizeReading } = require('../src/reading-preferences.cjs');
test('more than six screenshots stay ordered and reach the request', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-images-')); let count = 0; let sent;
  const app = new Assistant({ directory: dir, safeStorage: {}, send: () => {}, capture: async () => `image-${++count}`, displays: () => [] });
  t.after(() => { app.close(); fs.rmSync(dir, { recursive: true }); });
  const q = app.history.create();
  for (let i = 0; i < 10; i++) await app.call('capture', { id: q.id });
  app.generate = async (_messages, images) => { sent = images; return 'done'; };
  app.ask(q.id, 'solve'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sent, Array.from({ length: 10 }, (_, i) => `image-${i + 1}`));
});
test('reading preferences clamp invalid values and persist independently of active model settings', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-reading-'));
  const options = { directory: dir, safeStorage: {}, send: () => {}, capture: () => {}, displays: () => [] };
  const app = new Assistant(options);
  t.after(() => fs.rmSync(dir, { recursive: true }));
  assert.deepEqual(normalizeReading({ fontSize: Infinity, codeWrap: 'true' }), { fontSize: 13, codeWrap: false });
  assert.equal(normalizeReading({ fontSize: -50 }).fontSize, 12);
  app.active = { controller: new AbortController() };
  await app.call('reading.save', { fontSize: 99, codeWrap: true, apiKey: 'not-a-reading-setting' });
  app.active = undefined; app.close();
  assert.equal(fs.existsSync(path.join(dir, 'settings.json')), false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'reading-preferences.json'))), { fontSize: 22, codeWrap: true });
  const restored = new Assistant(options);
  assert.deepEqual((await restored.call('initialize')).reading, { fontSize: 22, codeWrap: true });
  restored.close();
});
test('request phases share identity/start time and ignore late waiting or cancelled progress', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-phases-')); const events = [];
  const app = new Assistant({ directory: dir, safeStorage: {}, send: event => events.push(event), capture: () => {}, displays: () => [] });
  t.after(() => { app.close(); fs.rmSync(dir, { recursive: true }); });
  let done, delta, stage;
  app.generate = (_messages, _images, onDelta, _signal, onStage) => new Promise(resolve => { done = resolve; delta = onDelta; stage = onStage; });
  const q = app.history.create(); const started = app.ask(q.id, 'test');
  stage('waiting'); delta('first'); stage('waiting');
  app.cancel(); stage('waiting'); delta('late'); done('late final');
  await new Promise(resolve => setImmediate(resolve));
  const progress = events.filter(e => e.type === 'progress');
  assert.deepEqual(progress.map(e => e.phase), ['connecting', 'waiting', 'streaming', 'cancelling']);
  assert.ok(progress.every(e => e.requestId === started.requestId && e.questionId === q.id && e.startedAt === started.startedAt));
  assert.equal(events.filter(e => e.type === 'delta').length, 1);
  assert.equal(events.at(-1).status, 'cancelled');
  assert.equal(events.at(-1).error, '已停止生成');
});
test('history isolates questions, persists text and cascades explicit deletion', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-history-'));
  const file = path.join(dir, 'history.sqlite'); const history = new History(file);
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const a = history.create().id; const b = history.create().id;
  history.append(a, 'user', 'hello', 'complete', { provider: 'codex' });
  history.append(a, 'assistant', 'partial', 'cancelled', { provider: 'codex' });
  assert.equal(history.get(a).messages.length, 2); assert.equal(history.get(b).messages.length, 0);
  history.close(); const reopened = new History(file);
  assert.equal(reopened.get(a).messages[1].status, 'cancelled');
  const columns = reopened.db.prepare('PRAGMA table_info(messages)').all();
  assert.ok(columns.some(row => row.name === 'imageCount' && row.type === 'INTEGER')); // Count only, never screenshot bytes.
  assert.ok(!columns.some(row => row.type === 'BLOB' || /imageData|imageUrl|screenshot|audio/i.test(row.name)));
  reopened.delete(a); assert.throws(() => reopened.get(a)); assert.equal(reopened.get(b).messages.length, 0); reopened.close();
});
test('cancel discards late deltas and never persists a completed late answer', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-request-')); const events = [];
  const app = new Assistant({ directory: dir, safeStorage: {}, send: event => events.push(event), capture: () => {}, displays: () => [] });
  t.after(() => { app.close(); fs.rmSync(dir, { recursive: true }); });
  let finish, emit;
  app.generate = (_messages, _images, onDelta) => new Promise(resolve => { finish = resolve; emit = onDelta; });
  const question = app.history.create(); app.ask(question.id, 'test'); emit('visible prefix'); app.cancel(); emit('late output'); finish('late completed answer');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(events.filter(row => row.type === 'delta').length, 1);
  const answer = app.history.get(question.id).messages.at(-1);
  assert.equal(answer.status, 'cancelled'); assert.equal(answer.text, 'visible prefix');
});
test('saved gateway keys are delegated to protected storage and never returned as settings', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-settings-'));
  const app = new Assistant({ directory: dir, send: () => {}, capture: () => {}, displays: () => [],
    safeStorage: { isEncryptionAvailable: () => true, encryptString: text => Buffer.from(text).map(byte => byte ^ 0x5a), decryptString: bytes => Buffer.from(bytes).map(byte => byte ^ 0x5a).toString() } });
  t.after(() => { app.close(); fs.rmSync(dir, { recursive: true }); });
  const saved = app.saveConfig({ ...app.publicConfig(), apiKey: 'fixture-secret-7281' });
  assert.equal(saved.gateway.hasApiKey, true);
  assert.ok(!JSON.stringify(saved).includes('fixture-secret'));
  assert.ok(!fs.readFileSync(path.join(dir, 'settings.json'), 'utf8').includes('fixture-secret'));
  assert.ok(!fs.readFileSync(path.join(dir, 'gateway-key.enc')).includes(Buffer.from('fixture-secret')));
  assert.equal(app.key(), 'fixture-secret-7281');
});
