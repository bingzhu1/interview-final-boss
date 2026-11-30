const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { CodexProvider, generateGateway, gatewayURL } = require('./providers.cjs');
const { normalizeReading } = require('./reading-preferences.cjs');
const { taskMessages } = require('./task-mode.cjs');
const { classifyIssue, issueFromCode } = require('./request-issues.cjs');

class History {
  constructor(filename) {
    this.db = new DatabaseSync(filename);
    this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS questions(id TEXT PRIMARY KEY,title TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,questionId TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      role TEXT NOT NULL,text TEXT NOT NULL,status TEXT NOT NULL,provider TEXT NOT NULL,model TEXT NOT NULL,createdAt TEXT NOT NULL);`);
    for (const [table, columns] of Object.entries({ questions: { mode: "TEXT NOT NULL DEFAULT 'solve'" }, messages: { mode: "TEXT NOT NULL DEFAULT 'solve'", errorCode: "TEXT NOT NULL DEFAULT ''", imageCount: 'INTEGER NOT NULL DEFAULT 0' } })) {
      const existing = new Set(this.db.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name));
      for (const [column, type] of Object.entries(columns)) if (!existing.has(column)) this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
    }
  }
  list() { return this.db.prepare('SELECT * FROM questions ORDER BY updatedAt DESC').all(); }
  create() { const id = crypto.randomUUID(); const now = new Date().toISOString(); this.db.prepare('INSERT INTO questions(id,title,createdAt,updatedAt) VALUES(?,?,?,?)').run(id, '新题目', now, now); return this.get(id); }
  get(id) { const row = this.db.prepare('SELECT * FROM questions WHERE id=?').get(id); if (!row) throw Error('题目不存在'); return { ...row, messages: this.db.prepare('SELECT * FROM messages WHERE questionId=? ORDER BY rowid').all(id).map(message => ({ ...message, issue: message.errorCode ? issueFromCode(message.errorCode) : message.status === 'error' ? issueFromCode('UNKNOWN') : message.status === 'cancelled' ? issueFromCode('CANCELLED') : undefined })) }; }
  mode(id, mode) { this.get(id); if (!['solve', 'debug'].includes(mode)) throw Error('无效的任务模式'); this.db.prepare('UPDATE questions SET mode=? WHERE id=?').run(mode, id); }
  append(id, role, text, status, config, details = {}) {
    this.get(id); const now = new Date().toISOString();
    this.db.prepare('INSERT INTO messages(id,questionId,role,text,status,provider,model,createdAt,mode,errorCode,imageCount) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(crypto.randomUUID(), id, role, text, status, config.provider, config.model || '', now, details.mode || 'solve', details.issue?.code || '', details.imageCount || 0);
    if (role === 'user') this.db.prepare('UPDATE questions SET title=?,updatedAt=? WHERE id=?').run(text.replace(/\s+/g, ' ').slice(0, 48), now, id);
    else this.db.prepare('UPDATE questions SET updatedAt=? WHERE id=?').run(now, id);
  }
  delete(id) { this.db.prepare('DELETE FROM questions WHERE id=?').run(id); }
  close() { this.db.close(); }
}
const DEFAULT_CONFIG = { provider: 'codex', model: '', codexPath: 'codex', language: 'Python 3', displayId: '',
  gateway: { baseURL: '', model: '', protocol: 'chat', vision: false } };
class Assistant {
  constructor({ directory, safeStorage, send, capture, displays }) {
    this.directory = directory; this.safeStorage = safeStorage; this.send = send; this.capture = capture; this.displays = displays;
    fs.mkdirSync(directory, { recursive: true });
    this.history = new History(path.join(directory, 'history.sqlite'));
    this.images = new Map();
    this.reading = normalizeReading();
    try { this.reading = normalizeReading(JSON.parse(fs.readFileSync(path.join(directory, 'reading-preferences.json'), 'utf8'))); } catch {}
    this.config = structuredClone(DEFAULT_CONFIG);
    try { const saved = JSON.parse(fs.readFileSync(path.join(directory, 'settings.json'), 'utf8')); this.config = { ...this.config, ...saved, gateway: { ...this.config.gateway, ...saved.gateway } }; } catch {}
    this.codex = new CodexProvider({ directory, binary: this.config.codexPath });
  }
  publicConfig() { return { ...this.config, gateway: { ...this.config.gateway, hasApiKey: fs.existsSync(path.join(this.directory, 'gateway-key.enc')) } }; }
  key() {
    const p = path.join(this.directory, 'gateway-key.enc');
    if (!fs.existsSync(p)) return '';
    if (!this.safeStorage.isEncryptionAvailable()) throw Error('系统钥匙串当前不可用');
    return this.safeStorage.decryptString(fs.readFileSync(p));
  }
  saveConfig(input) {
    if (this.active || this.checking) throw Error('请先停止当前请求，再修改模型设置');
    if (!input || !['codex', 'gateway'].includes(input.provider)) throw Error('无效的模型入口');
    const gateway = input.gateway || {};
    const next = { provider: input.provider, model: String(input.model || '').slice(0, 200),
      codexPath: String(input.codexPath || 'codex').slice(0, 1000), language: String(input.language || 'Python 3').slice(0, 60),
      displayId: String(input.displayId || ''), gateway: { baseURL: String(gateway.baseURL || '').trim(),
        model: String(gateway.model || '').trim().slice(0, 200), protocol: gateway.protocol === 'responses' ? 'responses' : 'chat', vision: gateway.vision === true } };
    if (next.gateway.baseURL) gatewayURL(next.gateway.baseURL, next.gateway.protocol);
    if (next.provider === 'gateway' && (!next.gateway.baseURL || !next.gateway.model)) throw Error('请填写网关地址和模型名');
    if (input.apiKey) {
      if (typeof input.apiKey !== 'string' || input.apiKey.length > 10000) throw Error('无效的 API Key');
      if (!this.safeStorage.isEncryptionAvailable()) throw Error('系统钥匙串不可用，无法保存 API Key');
      fs.writeFileSync(path.join(this.directory, 'gateway-key.enc'), this.safeStorage.encryptString(input.apiKey.trim()), { mode: 0o600 });
    }
    if (input.clearApiKey) fs.rmSync(path.join(this.directory, 'gateway-key.enc'), { force: true });
    fs.writeFileSync(path.join(this.directory, 'settings.json.tmp'), JSON.stringify(next, null, 2));
    fs.renameSync(path.join(this.directory, 'settings.json.tmp'), path.join(this.directory, 'settings.json'));
    if (next.codexPath !== this.config.codexPath) { this.codex.close(); this.codex = new CodexProvider({ directory: this.directory, binary: next.codexPath }); }
    this.config = next; return this.publicConfig();
  }
  snapshot(id) {
    const question = this.history.get(id); const images = this.images.get(id) || [];
    const last = question.messages.at(-1), user = question.messages.findLast(row => row.role === 'user');
    const canRetry = last?.role === 'assistant' && ['error', 'cancelled'].includes(last.status) && !!user;
    return { ...question, images, retry: canRetry ? { needsImages: (user.imageCount > 0 || last.imageCount > 0 || /^请根据有序截图理解题目/.test(user.text)) && !images.length, mode: last.mode } : undefined };
  }
  async generate(messages, images, onDelta, signal, onStage) {
    if (this.config.provider === 'codex') return this.codex.generate(this.config, messages, images, this.config.language, onDelta, signal, onStage);
    return generateGateway({ ...this.config.gateway, apiKey: this.key() }, messages, images, this.config.language, onDelta, signal, onStage);
  }
  progress(request, phase) {
    if (this.active !== request || request.controller.signal.aborted) return;
    if (!['connecting', 'waiting', 'streaming', 'cancelling'].includes(phase)) return;
    if (request.phase === 'streaming' && phase === 'waiting') return;
    if (request.phase === phase) return;
    request.phase = phase;
    this.send({ type: 'progress', questionId: request.questionId, requestId: request.id, phase, startedAt: request.startedAt });
  }
  cancel() { if (this.active && !this.active.controller.signal.aborted) { this.progress(this.active, 'cancelling'); this.active.controller.abort(); } }
  ask(id, value, retry = false) {
    if (this.active || this.checking) throw Error('已有请求正在运行，请先停止');
    const question = this.history.get(id);
    if (typeof value !== 'string' || value.length > 20000) throw Error('问题长度应不超过 20,000 字');
    const images = (this.images.get(id) || []).map(row => row.url);
    const lastUser = question.messages.findLast(row => row.role === 'user');
    let mode = question.mode;
    if (retry) {
      if (!this.snapshot(id).retry) throw Error('没有可重试的失败或停止请求');
      if (this.snapshot(id).retry.needsImages) throw Error('截图未保存在历史中，请重新截图后重试');
      mode = question.messages.at(-1).mode;
      this.history.mode(id, mode);
    }
    const prompt = retry ? lastUser.text : value.trim() || (images.length ? (mode === 'debug' ? '请分析有序截图中的当前代码、失败测试用例和报错，定位原因并提供修复。' : '请根据有序截图理解题目和当前代码，生成符合接口要求的解法。') : '');
    if (!prompt) throw Error('请先添加截图或输入问题');
    if (!retry) this.history.append(id, 'user', prompt, 'complete', this.config, { mode, imageCount: images.length });
    const previous = this.history.get(id).messages.filter(row => row.status === 'complete').slice(-20);
    const messages = taskMessages(previous.map(row => ({ role: row.role, text: row.text.slice(0, 30000) })), mode);
    const request = { id: crypto.randomUUID(), questionId: id, mode, imageCount: images.length, controller: new AbortController(), text: '', config: { ...this.config, model: this.config.provider === 'gateway' ? this.config.gateway.model : this.config.model } };
    this.active = request;
    const started = Date.now();
    request.startedAt = started;
    this.progress(request, 'connecting');
    const timeout = setTimeout(() => { request.timedOut = true; request.controller.abort(); }, 180000);
    this.generate(messages, images, delta => {
      if (this.active !== request || request.controller.signal.aborted) return;
      if (!delta) return;
      this.progress(request, 'streaming');
      request.text += delta; this.send({ type: 'delta', questionId: id, requestId: request.id, delta });
    }, request.controller.signal, phase => this.progress(request, phase)).then(text => this.finish(request,
      request.controller.signal.aborted ? request.text : text,
      request.controller.signal.aborted ? 'cancelled' : 'complete', started,
      request.controller.signal.aborted ? (request.timedOut ? '已达到 180 秒请求超时' : '已停止生成') : undefined))
      .catch(error => this.finish(request, request.text, request.controller.signal.aborted ? 'cancelled' : 'error', started,
        request.controller.signal.aborted ? (request.timedOut ? '已达到 180 秒请求超时' : '已停止生成') : error)).finally(() => clearTimeout(timeout));
    return { requestId: request.id, startedAt: started, question: this.snapshot(id) };
  }
  finish(request, text, status, started, error) {
    const issue = status === 'complete' ? undefined : status === 'cancelled' ? issueFromCode(request.timedOut ? 'TIMEOUT' : 'CANCELLED') : classifyIssue(error);
    if (request.config.provider === 'codex' && !request.config.model && (status === 'complete' || text)) request.config.model = this.codex.lastModel || '';
    try { this.history.append(request.questionId, 'assistant', text, status, request.config, { mode: request.mode, issue, imageCount: request.imageCount }); } catch { /* The question may have been deleted during cancellation. */ }
    if (this.active === request) this.active = undefined;
    this.send({ type: 'complete', questionId: request.questionId, requestId: request.id, text, status, issue, error: issue?.title, elapsedMs: Date.now() - started });
  }
  async check(kind) {
    if (this.active || this.checking) throw Error('已有请求正在运行');
    if (!['text', 'image', 'cancel'].includes(kind)) throw Error('无效的连接测试');
    this.checking = true; const controller = new AbortController(); this.checkController = controller; const started = Date.now();
    const timeout = setTimeout(() => controller.abort(), 180000);
    try {
      const image = kind === 'image' ? ['data:image/png;base64,' + fs.readFileSync(path.join(__dirname, 'probe.png')).toString('base64')] : [];
      const prompt = kind === 'image' ? '读取图片中的唯一标记，只返回该标记。' : kind === 'cancel' ? '请详细解释归并排序，每一步写一段说明。' : '连接测试：只回复 TEXT_OK。';
      let sawDelta = false;
      const answer = await this.generate([{ role: 'user', text: prompt }], image, () => { sawDelta = true; if (kind === 'cancel') controller.abort(); }, controller.signal);
      if (kind === 'cancel') return { ok: false, message: '回答已完成，未验证到进行中的取消；请重试', elapsedMs: Date.now() - started };
      return { ok: sawDelta && answer.includes(kind === 'image' ? 'SCA_PROBE_17' : 'TEXT_OK'), message: answer.slice(0, 120), elapsedMs: Date.now() - started };
    } catch (error) {
      if (kind === 'cancel' && controller.signal.aborted) return { ok: true, message: '收到首段文字后已取消，后续输出被丢弃', elapsedMs: Date.now() - started };
      throw error;
    } finally { clearTimeout(timeout); this.checking = false; this.checkController = undefined; }
  }
  async call(method, args = {}) {
    switch (method) {
      case 'initialize': return { config: this.publicConfig(), reading: this.reading, history: this.history.list(), displays: this.displays() };
      case 'reading.save': {
        const value = normalizeReading(args);
        const file = path.join(this.directory, 'reading-preferences.json');
        fs.writeFileSync(file + '.tmp', JSON.stringify(value, null, 2)); fs.renameSync(file + '.tmp', file);
        this.reading = value; return value;
      }
      case 'settings.save': return this.saveConfig(args);
      case 'question.mode': if (this.active || this.checking) throw Error('请先停止当前请求，再切换模式'); this.history.mode(args.id, args.mode); return this.snapshot(args.id);
      case 'models': return this.codex.models();
      case 'connection.check': return this.check(args.kind);
      case 'question.create': this.cancel(); this.images.clear(); return this.snapshot(this.history.create().id);
      case 'question.get': return this.snapshot(args.id);
      case 'question.select':
        if (this.active?.questionId !== args.id) this.cancel();
        for (const id of this.images.keys()) if (id !== args.id) this.images.delete(id);
        return this.snapshot(args.id);
      case 'question.delete': if (this.active?.questionId === args.id) this.cancel(); this.history.delete(args.id); this.images.delete(args.id); return this.history.list();
      case 'question.clearImages': this.images.delete(args.id); return this.snapshot(args.id);
      case 'question.removeImage': this.images.set(args.id, (this.images.get(args.id) || []).filter(row => row.id !== args.imageId)); return this.snapshot(args.id);
      case 'capture': {
        this.history.get(args.id);
        const image = await this.capture(this.config.displayId);
        this.history.get(args.id);
        if (this.currentQuestionId && this.currentQuestionId !== args.id) throw Error('题目已切换，本次截图已丢弃');
        const updated = this.images.get(args.id) || [];
        this.images.set(args.id, [...updated, { id: crypto.randomUUID(), url: image, at: new Date().toISOString() }]);
        const question = this.snapshot(args.id); this.send({ type: 'captured', question }); return question;
      }
      case 'ask': return this.ask(args.id, args.text);
      case 'retry': return this.ask(args.id, '', true);
      case 'cancel': this.cancel(); return { stopped: true };
      case 'history.list': return this.history.list();
      default: throw Error('不支持的操作');
    }
  }
  close() { this.cancel(); this.checkController?.abort(); this.codex.close(); this.history.close(); }
}
module.exports = { Assistant, History, DEFAULT_CONFIG };
