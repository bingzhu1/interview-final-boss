const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { generateGateway, gatewayURL } = require('../src/providers.cjs');

test('gateway URLs support both protocols without duplicating endpoint suffixes', () => {
  assert.equal(gatewayURL('https://example.com/v1', 'chat'), 'https://example.com/v1/chat/completions');
  assert.equal(gatewayURL('https://example.com/v1/responses', 'responses'), 'https://example.com/v1/responses');
  assert.throws(() => gatewayURL('http://external.example/v1', 'chat'));
  assert.throws(() => gatewayURL('https://key:secret@example.com/v1', 'chat'));
});
test('gateway text/image payloads, split Unicode SSE, HTTP failures and cancellation', async t => {
  let mode = 'chat'; let payload;
  const server = http.createServer(async (req, res) => {
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    payload = JSON.parse(Buffer.concat(chunks));
    assert.equal(req.headers.authorization, 'Bearer fixture-key');
    if (mode === 'auth') { res.writeHead(401); res.end('sensitive-upstream-body'); return; }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const text = mode === 'responses' ? 'data: {"type":"response.output_text.delta","delta":"代码"}\n\ndata: {"type":"response.completed"}\n\n' : 'data: {"choices":[{"delta":{"content":"代码"}}]}\n\n';
    const bytes = Buffer.from(text); const cut = bytes.indexOf(Buffer.from('代')) + 1;
    res.write(bytes.subarray(0, cut)); res.write(bytes.subarray(cut));
    if (mode === 'cancel') { const timer = setTimeout(() => res.end(), 10000); res.on('close', () => clearTimeout(timer)); return; }
    if (mode !== 'incomplete' && mode !== 'responses') res.write('data: [DONE]\n\n');
    res.end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const config = { baseURL: `http://127.0.0.1:${server.address().port}/v1`, protocol: 'chat', model: 'fixture-model', vision: true, apiKey: 'fixture-key' };
  const messages = [{ role: 'user', text: 'previous' }, { role: 'assistant', text: 'context' }, { role: 'user', text: 'solve' }];
  let output = '';
  assert.equal(await generateGateway(config, messages, ['data:image/png;base64,fixture'], 'Python 3', delta => output += delta, new AbortController().signal), '代码');
  assert.equal(output, '代码'); assert.equal(payload.messages.at(-1).content[1].type, 'image_url');
  assert.match(payload.messages[0].content, /注释像开发者正常写/);
  assert.match(payload.messages[0].content, /代码注释默认用英文/);
  mode = 'responses';
  assert.equal(await generateGateway({ ...config, protocol: mode }, messages, ['data:image/png;base64,fixture'], 'Python 3', () => {}, new AbortController().signal), '代码');
  assert.equal(payload.input.at(-1).content[1].type, 'input_image');
  assert.match(payload.instructions, /代码注释默认用英文/);
  mode = 'auth'; await assert.rejects(generateGateway(config, messages, [], 'Python', () => {}, new AbortController().signal), error => error.message.includes('401') && !error.message.includes('sensitive'));
  mode = 'incomplete'; await assert.rejects(generateGateway(config, messages, [], 'Python', () => {}, new AbortController().signal), /中断/);
  mode = 'cancel'; const controller = new AbortController();
  await assert.rejects(generateGateway(config, messages, [], 'Python', () => controller.abort(), controller.signal));
  await assert.rejects(generateGateway({ ...config, vision: false }, messages, ['image'], 'Python', () => {}, new AbortController().signal), /图片/);
});
