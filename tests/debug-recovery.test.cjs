const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { Assistant, History } = require('../src/assistant.cjs');
const { classifyIssue, RequestIssue, providerIssue } = require('../src/request-issues.cjs');
const { taskMessages } = require('../src/task-mode.cjs');
const tick = () => new Promise(resolve => setImmediate(resolve));
test('errors distinguish observed auth/quota/rate/network signals and never expose upstream secrets', () => {
  for (const [input, expected] of [
    [{ status: 401 }, 'AUTH'], [{ status: 403 }, 'ACCESS'], [{ status: 429 }, 'RATE_LIMIT'],
    [{ status: 429, code: 'insufficient_quota' }, 'QUOTA'], [{ codexErrorInfo: 'UsageLimitExceeded' }, 'QUOTA'],
    [{ codexErrorInfo: { httpConnectionFailed: { httpStatusCode: 401 } } }, 'AUTH'],
    [new Error('fetch failed'), 'NETWORK'], [{ cause: { code: 'ENOTFOUND' } }, 'NETWORK'],
    [new Error('请求超时'), 'TIMEOUT'], [new Error('当前模型不支持图片'), 'VISION'],
    [new Error('无法启动 Codex，请检查 CLI 路径和现有登录'), 'MODEL'], [{ status: 503 }, 'SERVICE'],
    [new Error('模型输出未正常完成'), 'INTERRUPTED'], [new Error('unclassified sk-sensitive-fixture'), 'UNKNOWN'],
  ]) assert.equal(classifyIssue(input).code, expected);
  const e = providerIssue({ message: 'ECONNRESET sk-sensitive-fixture', status: 'sk-sensitive-fixture' });
  assert.ok(!JSON.stringify(e).includes('sk-sensitive')); assert.ok(!e.message.includes('sk-sensitive'));
});
test('debug request contract asks for visible evidence and forbids fabricated test results', () => {
  const original = [{ role: 'user', text: 'code and Input/Expected/Actual' }];
  const debug = taskMessages(original, 'debug');
  assert.equal(original[0].text, 'code and Input/Expected/Actual');
  assert.match(debug[0].text, /最小修改/); assert.match(debug[0].text, /没有运行代码或测试/);
  assert.ok(debug[0].text.endsWith(original[0].text)); assert.deepEqual(taskMessages(original, 'solve'), original);
});
test('existing history migrates additively and modes persist per question with new solve defaults', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-migrate-')); t.after(() => fs.rmSync(dir, { recursive: true }));
  const file = path.join(dir, 'history.sqlite'); const old = new DatabaseSync(file);
  old.exec("CREATE TABLE questions(id TEXT PRIMARY KEY,title TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL); CREATE TABLE messages(id TEXT PRIMARY KEY,questionId TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,role TEXT NOT NULL,text TEXT NOT NULL,status TEXT NOT NULL,provider TEXT NOT NULL,model TEXT NOT NULL,createdAt TEXT NOT NULL); INSERT INTO questions VALUES('old','old title','now','now'); INSERT INTO messages VALUES('m','old','user','original text','complete','codex','','now')"); old.close();
  let h = new History(file); assert.equal(h.get('old').messages[0].text, 'original text'); assert.equal(h.get('old').mode, 'solve');
  h.mode('old', 'debug'); const next = h.create(); assert.equal(next.mode, 'solve'); h.close();
  h = new History(file); assert.equal(h.get('old').mode, 'debug'); assert.throws(() => h.mode('old', 'invalid')); h.close();
});
test('manual retry retains current screenshots/original mode, uses saved model and avoids duplicate prompts', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-retry-')); const events = [], calls = [];
  const app = new Assistant({ directory: dir, safeStorage: {}, send: e => events.push(e), capture: async () => 'data:image/png;base64,synthetic', displays: () => [] });
  t.after(() => { app.close(); fs.rmSync(dir, { recursive: true }); });
  const q = await app.call('question.create'); await app.call('question.mode', { id: q.id, mode: 'debug' });
  await app.call('capture', { id: q.id });
  app.generate = async (messages, images) => { calls.push({ messages, images, model: app.config.model }); throw new Error('ECONNRESET sk-sensitive-upstream'); };
  app.ask(q.id, 'fix the assertion'); await tick();
  const failed = app.snapshot(q.id); assert.equal(failed.images.length, 1); assert.equal(failed.messages.at(-1).issue.code, 'NETWORK');
  assert.ok(!JSON.stringify(events).includes('sk-sensitive'));
  app.saveConfig({ ...app.publicConfig(), model: 'new-model' }); app.history.mode(q.id, 'solve');
  app.generate = async (messages, images) => { calls.push({ messages, images, model: app.config.model }); return 'fixed'; };
  await app.call('retry', { id: q.id }); await tick();
  const fixed = app.snapshot(q.id); assert.equal(fixed.messages.filter(m => m.role === 'user').length, 1);
  assert.equal(fixed.messages.at(-1).mode, 'debug'); assert.equal(calls[1].model, 'new-model');
  assert.equal(fixed.mode, 'debug');
  assert.deepEqual(calls[1].messages, calls[0].messages); assert.deepEqual(calls[1].images, calls[0].images);
  assert.ok(!fixed.retry); await assert.rejects(app.call('retry', { id: q.id }));
  assert.ok(!fs.readFileSync(path.join(dir, 'history.sqlite')).includes(Buffer.from('data:image')));
});
test('retry after screenshot disposal requires recapture, and partial error output is excluded', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-recapture-'));
  const app = new Assistant({ directory: dir, safeStorage: {}, send: () => {}, capture: async () => 'data:image/png;base64,synthetic', displays: () => [] });
  t.after(() => { app.close(); fs.rmSync(dir, { recursive: true }); });
  const q = await app.call('question.create'); await app.call('capture', { id: q.id });
  app.generate = async (_messages, _images, delta) => { delta('bad partial'); throw new RequestIssue('SERVICE'); };
  app.ask(q.id, 'help'); await tick(); await app.call('question.clearImages', { id: q.id });
  assert.equal(app.snapshot(q.id).retry.needsImages, true); await assert.rejects(app.call('retry', { id: q.id }), /重新截图/);
  await app.call('capture', { id: q.id }); let received;
  app.generate = async messages => { received = messages; return 'success'; };
  await app.call('retry', { id: q.id }); await tick(); assert.ok(received.every(m => !m.text.includes('bad partial')));
  assert.equal(app.history.get(q.id).messages.filter(m => m.role === 'user').length, 1);
});
