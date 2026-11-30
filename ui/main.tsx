import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Answer } from './Answer';
import { ImagePreview } from './ImagePreview';
import './style.css';

type Config = { provider: 'codex' | 'gateway'; model: string; codexPath: string; language: string; displayId: string;
  gateway: { baseURL: string; model: string; protocol: 'chat' | 'responses'; vision: boolean; hasApiKey?: boolean } };
type Mode = 'solve' | 'debug';
type Message = { id: string; role: string; text: string; status: string; provider: string; model: string; mode: Mode; issue?: { code: string; title: string; guidance: string; retryable: boolean } };
type Question = { id: string; title: string; mode: Mode; createdAt: string; updatedAt: string; messages: Message[]; images: { id: string; url: string }[]; retry?: { needsImages: boolean; mode: Mode } };
type Model = { model: string; name: string; isDefault: boolean; vision: boolean };
type WindowState = { opacity: number; bounds?: { width: number; height: number }; shortcutFailures?: { accelerator: string }[]; basicShortcuts?: Record<string, string> };
type Reading = { fontSize: number; codeWrap: boolean };
type RequestState = { requestId?: string; questionId: string; startedAt: number; phase: 'connecting' | 'waiting' | 'streaming' | 'cancelling' };
declare global { interface Window {
  assistant: { call(method: string, args?: unknown): Promise<any>; onEvent(callback: (event: any) => void): () => void };
  gate: { control(action: string): Promise<void>; onState(callback: (state: WindowState) => void): (() => void) | void };
} }
const api = window.assistant;
const errorText = (error: unknown) => String(error instanceof Error ? error.message : error).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

function App() {
  const [config, setConfig] = useState<Config>();
  const [savedConfig, setSavedConfig] = useState<Config>();
  const [question, setQuestion] = useState<Question>();
  const [history, setHistory] = useState<Question[]>([]);
  const [displays, setDisplays] = useState<{ id: string; name: string; width: number; height: number }[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [page, setPage] = useState<'answer' | 'settings' | 'history' | 'window'>('answer');
  const [prompt, setPrompt] = useState('');
  const [stream, setStream] = useState<{ requestId: string; text: string }>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [windowState, setWindowState] = useState<WindowState>({ opacity: 1 });
  const [apiKey, setApiKey] = useState('');
  const [checkStatus, setCheckStatus] = useState('');
  const [shortcutDraft, setShortcutDraft] = useState<Record<string, string>>({});
  const [reading, setReading] = useState<Reading>({ fontSize: 13, codeWrap: false });
  const readingRef = useRef(reading);
  const readingVersion = useRef(0);
  const [previewId, setPreviewId] = useState<string>();
  const [request, setRequest] = useState<RequestState>();
  const requestRef = useRef<RequestState | undefined>(undefined);
  const [now, setNow] = useState(Date.now());
  const currentId = useRef('');
  const completedRequests = useRef(new Set<string>());
  const submitRef = useRef<() => void>(() => {});
  const bottom = useRef<HTMLDivElement>(null);
  function updateRequest(value: RequestState | undefined) { requestRef.current = value; setRequest(value); }
  function select(row: Question) {
    currentId.current = row.id; setQuestion(row); setStream(undefined); updateRequest(undefined); setPreviewId(undefined); setPrompt(''); setPage('answer');
    setNotice(row.messages.length ? (row.images.length ? `已打开题目：本次会话保留 ${row.images.length} 张截图` : '已打开题目历史；需要图片时请重新截图') : '');
  }
  async function refreshHistory() { setHistory(await api.call('history.list')); }
  async function guarded(action: () => Promise<void>) {
    try { await action(); } catch (error) { setNotice(errorText(error)); }
  }
  useEffect(() => {
    const off = api.onEvent(event => {
      if (event.type === 'notice') return setNotice(event.message);
      if (event.type === 'submit-shortcut') return submitRef.current();
      if (event.type === 'captured') { if (event.question.id === currentId.current) { setPreviewId(undefined); setQuestion(event.question); setNotice(`已添加第 ${event.question.images.length} 张截图`); } return; }
      const active = requestRef.current;
      const currentRequest = !!active && event.questionId === currentId.current && active.questionId === event.questionId && (!active.requestId || active.requestId === event.requestId);
      if (event.type === 'progress' && currentRequest && active && !completedRequests.current.has(event.requestId)) {
        if (active.phase === 'streaming' && event.phase === 'waiting') return;
        updateRequest({ ...active, requestId: event.requestId, phase: event.phase, startedAt: event.startedAt });
      }
      if (event.type === 'delta' && currentRequest && active && !completedRequests.current.has(event.requestId)) {
        updateRequest({ ...active, requestId: event.requestId, phase: 'streaming' });
        setStream(previous => ({ requestId: event.requestId, text: (previous && previous.requestId === event.requestId ? previous.text : '') + event.delta }));
      }
      if (event.type === 'complete') {
        completedRequests.current.add(event.requestId);
        if (completedRequests.current.size > 100) completedRequests.current.delete(completedRequests.current.values().next().value!);
        if (currentRequest) {
          updateRequest(undefined); setStream(undefined); setNotice(event.error || `回答完成 · ${(event.elapsedMs / 1000).toFixed(1)} 秒`);
          api.call('question.get', { id: event.questionId }).then(row => { if (row.id === currentId.current) setQuestion(row); }).catch(() => {});
        }
        refreshHistory().catch(() => {});
      }
    });
    const offWindow = window.gate.onState(setWindowState);
    window.gate.control('state').catch(() => {});
    guarded(async () => {
      const initial = await api.call('initialize'); setConfig(initial.config); setSavedConfig(initial.config); setHistory(initial.history); setDisplays(initial.displays);
      if (initial.reading) { readingRef.current = initial.reading; setReading(initial.reading); }
      select(initial.history.length ? await api.call('question.select', { id: initial.history[0].id }) : await api.call('question.create'));
    });
    return () => { off(); offWindow?.(); };
  }, []);
  useEffect(() => { if (!request) return; setNow(Date.now()); const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, [request?.startedAt]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [stream?.text, question?.messages.length]);
  async function submit(retry = false) {
    if (!question || stream || busy) return;
    setPreviewId(undefined); setBusy(true); setNotice(retry ? '正在重试上一条请求…' : '正在连接模型…');
    updateRequest({ questionId: question.id, startedAt: Date.now(), phase: 'connecting' });
    try {
      const response = retry ? await api.call('retry', { id: question.id }) : await api.call('ask', { id: question.id, text: prompt });
      if (response.question.id !== currentId.current) return;
      if (!retry) setPrompt('');
      if (completedRequests.current.has(response.requestId)) { updateRequest(undefined); setQuestion(await api.call('question.get', { id: response.question.id })); }
      else {
        const active = requestRef.current;
        updateRequest({ questionId: response.question.id, requestId: response.requestId, startedAt: response.startedAt || active?.startedAt || Date.now(), phase: active?.phase || 'connecting' });
        setQuestion(response.question); setStream(previous => previous?.requestId === response.requestId ? previous : { requestId: response.requestId, text: '' });
      }
    } catch (error) { updateRequest(undefined); setNotice(errorText(error)); }
    finally { setBusy(false); }
  }
  submitRef.current = () => { void submit(); };
  async function capture() {
    if (!question || busy) return;
    setPreviewId(undefined); setBusy(true);
    try { const row = await api.call('capture', { id: question.id }); if (row.id === currentId.current) setQuestion(row); }
    catch (error) { setNotice(errorText(error)); }
    finally { setBusy(false); }
  }
  async function save() {
    const saved = await api.call('settings.save', { ...config, apiKey }); setConfig(saved); setSavedConfig(saved); setApiKey(''); setNotice('设置已保存');
  }
  async function check(kind: string) {
    setBusy(true); setCheckStatus('测试中…');
    try { await save(); const result = await api.call('connection.check', { kind }); setCheckStatus(`${result.ok ? '通过' : '未通过'} · ${(result.elapsedMs / 1000).toFixed(1)} 秒 · ${result.message}`); }
    catch (error) { setCheckStatus(errorText(error)); }
    finally { setBusy(false); }
  }
  function copy(text: string) { guarded(async () => { await api.call('copy', { text }); setNotice('已复制到剪贴板'); }); }
  async function newQuestion() {
    select(await api.call('question.create')); setNotice('已新建题目：上下文与截图已清空'); await refreshHistory();
  }
  async function changeMode(mode: Mode) {
    if (!question || mode === question.mode) return;
    const row = await api.call('question.mode', { id: question.id, mode });
    if (row.id === currentId.current) { setQuestion(row); setNotice(mode === 'debug' ? '调试模式：请补充当前代码、失败用例和报错' : '已切换为解题模式'); }
  }
  async function changeReading(next: Reading) {
    const version = ++readingVersion.current;
    readingRef.current = next; setReading(next);
    try { const saved = await api.call('reading.save', next); if (version === readingVersion.current) { readingRef.current = saved; setReading(saved); } }
    catch (error) { if (version === readingVersion.current) setNotice(`阅读偏好保存失败：${errorText(error)}`); }
  }
  async function stop() { if (requestRef.current) updateRequest({ ...requestRef.current, phase: 'cancelling' }); setNotice('正在停止…'); await api.call('cancel'); }
  const loading = !!stream || busy;
  const elapsed = request ? Math.max(0, Math.floor((now - request.startedAt) / 1000)) : 0;
  const phaseText = request && ({ connecting: '正在连接', waiting: '等待首段回答', streaming: '正在生成', cancelling: '正在停止' }[request.phase]);
  const progressContent = request && <><div><strong>{phaseText}</strong><time>已用 {elapsed} 秒</time>
    {elapsed >= 30 && ['connecting', 'waiting'].includes(request.phase) && <small>暂未收到正文，可继续等待或停止。请求最长 180 秒。</small>}</div>
    <button className="stop" type="button" disabled={request.phase === 'cancelling'} onClick={() => guarded(stop)}>停止生成</button></>;
  const basic = { capture: 'CommandOrControl+Shift+1', submit: 'CommandOrControl+Shift+2', hide: 'CommandOrControl+Shift+H', ...windowState.basicShortcuts };
  const chord = (action: keyof typeof basic) => basic[action].replace(/CommandOrControl|CmdOrCtrl|Command|Cmd/g, '⌘').replace(/Control|Ctrl/g, '⌃').replace(/Alt|Option/g, '⌥').replace(/Shift/g, '⇧').replace(/\+/g, '');
  return <div className="app" style={{ '--answer-font-size': `${reading.fontSize}px` } as React.CSSProperties}>
    <header className="topbar"><div className="brand"><span className="brand-dot" />Screen Code</div><nav>
      <button title="历史记录" onClick={() => { setPage(page === 'history' ? 'answer' : 'history'); refreshHistory().catch(error => setNotice(errorText(error))); }}>历史</button>
      <button title="不透明度与窗口大小" onClick={() => setPage(page === 'window' ? 'answer' : 'window')}>窗口</button>
      <button onClick={() => setPage(page === 'settings' ? 'answer' : 'settings')}>设置</button>
      <button title={`隐藏 ${chord('hide')}`} onClick={() => window.gate.control('hide')}>隐藏</button>
    </nav></header>
    {request && <div className="generation-status" role="status" aria-live="polite">{progressContent}</div>}
    {page === 'answer' && <>
      <div className="question-tools"><button disabled={busy} onClick={() => guarded(newQuestion)}>＋ 新题目</button>
        <span className="provider-tag">{savedConfig?.provider === 'gateway' ? savedConfig.gateway.model || '网关未配置' : savedConfig?.model || 'Codex 默认模型'}</span>
        <span className="language-tag">{savedConfig?.language || 'Python 3'}</span></div>
      <div className="reading-controls" aria-label="任务与阅读设置"><div className="mode-tabs" role="group" aria-label="任务模式">
        <button disabled={loading || !question} aria-pressed={question?.mode !== 'debug'} onClick={() => guarded(async () => changeMode('solve'))}>解题</button>
        <button disabled={loading || !question} aria-pressed={question?.mode === 'debug'} onClick={() => guarded(async () => changeMode('debug'))}>调试</button>
      </div>
        <button aria-label="缩小回答字号" disabled={reading.fontSize <= 12} onClick={() => changeReading({ ...readingRef.current, fontSize: Math.max(12, readingRef.current.fontSize - 1) })}>A−</button>
        <output aria-label="回答字号">{reading.fontSize} px</output>
        <button aria-label="放大回答字号" disabled={reading.fontSize >= 22} onClick={() => changeReading({ ...readingRef.current, fontSize: Math.min(22, readingRef.current.fontSize + 1) })}>A＋</button>
        <button className="wrap-toggle" aria-pressed={reading.codeWrap} onClick={() => changeReading({ ...readingRef.current, codeWrap: !readingRef.current.codeWrap })}>代码换行</button>
      </div>
      <div className={`conversation ${reading.codeWrap ? 'code-wrap' : ''}`}>
        {question?.mode === 'debug' && <details className="debug-guide"><summary>调试需要哪些信息？</summary><p>按顺序全屏截图：题意与函数签名、当前代码、失败用例和报错。可在输入框粘贴 Input / Expected / Actual / 堆栈。缺少的信息会明确提示；助手只分析，不实际运行测试。</p></details>}
        {!question?.messages.length && <div className="empty"><div className="empty-icon">{chord('capture')}</div><h1>{question?.mode === 'debug' ? '从代码和报错开始' : '从题目截图开始'}</h1><p>{question?.mode === 'debug' ? '添加当前代码、失败用例、期望与实际输出的截图。' : '添加题目、示例和函数签名的截图。'}<br />按 {chord('submit')} 或点击发送，{question?.mode === 'debug' ? '分析原因并获取修复代码。' : '生成可复制的代码。'}</p><button className="primary" disabled={busy} onClick={capture}>添加截图</button><p className="subtle">也可以直接输入代码或问题。<br />图片仅在本题会话中临时保留，历史只保存文字。</p></div>}
        {question?.messages.map((message, index) => <section key={message.id} className={`message ${message.role}`}><div className="message-label">{message.role === 'user' ? '你' : '助手'}{message.mode === 'debug' && ' · 调试'}{message.status !== 'complete' && <span className="status-label"> · {message.status === 'cancelled' ? '已停止' : '未完成'}</span>}</div>
          {message.text && <Answer text={message.text} copy={copy} />}
          {message.issue && <div className="failure-card"><strong>{message.issue.title}</strong><p>{message.issue.guidance}</p>
            {index === question.messages.length - 1 && question.retry && <><small>重试原{question.retry.mode === 'debug' ? '调试' : '解题'}请求，使用当前已保存模型；不重复添加问题。{question.retry.needsImages ? '截图未保存，请先重新截图。' : `当前保留 ${question.images.length} 张截图。`}</small>
              <button disabled={loading || question.retry.needsImages} onClick={() => void submit(true)}>重试上一条请求</button></>}
          </div>}
        </section>)}
        {stream && <section className="message assistant"><div className="message-label"><span className="pulse" /> {phaseText || '正在回答'}</div><Answer text={stream.text || '暂未收到回答正文…'} copy={copy} /></section>}
        <div ref={bottom} />
      </div>
      {!!question?.images.length && <div className="images">{question.images.map((image, index) => <div className="image-item" key={image.id}><button className="image-open" aria-label={`预览题目截图 ${index + 1}`} onClick={() => setPreviewId(image.id)}><img src={image.url} alt={`题目截图 ${index + 1}`} /><span>{index + 1}</span></button><button className="image-remove" title="移除截图" disabled={loading} onClick={() => guarded(async () => { if (previewId === image.id) setPreviewId(undefined); setQuestion(await api.call('question.removeImage', { id: question.id, imageId: image.id })); })}>×</button></div>)}</div>}
      <form className="composer" onSubmit={event => { event.preventDefault(); void submit(); }}><textarea value={prompt} onChange={event => setPrompt(event.target.value)} maxLength={20000} placeholder={question?.mode === 'debug' ? '粘贴代码、Input / Expected / Actual、堆栈，或发送报错截图…' : '补充要求、贴入代码，或直接发送截图…'} onKeyDown={event => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); void submit(); } }} />
        <div className="composer-actions"><button type="button" disabled={busy} onClick={capture}>截图 <kbd>{chord('capture')}</kbd>{question?.images.length ? ` · ${question.images.length} 张` : ''}</button>
          {request ? <button className="stop" type="button" disabled={request.phase === 'cancelling'} onClick={() => guarded(stop)}>停止生成</button> : <button className="primary" disabled={busy || !question} type="submit">{question?.mode === 'debug' ? '分析报错' : '发送'} <kbd>⌘↵</kbd></button>}</div>
      </form>
    </>}
    {page === 'history' && <div className="panel"><h2>本机文字历史</h2><p className="subtle">截图不会写入历史。重新打开旧题时，可补充新截图再追问。</p>{history.map(row => <div className="history-row" key={row.id}><button onClick={() => guarded(async () => select(await api.call('question.select', { id: row.id })))}><strong>{row.title}</strong><small>{new Date(row.updatedAt).toLocaleString()}</small></button><button className="danger" onClick={() => guarded(async () => { const rows = await api.call('question.delete', { id: row.id }); setHistory(rows); if (row.id === currentId.current) select(await api.call('question.create')); })}>删除</button></div>)}{!history.length && <p>还没有历史记录。</p>}</div>}
    {page === 'window' && <div className="panel"><h2>窗口控制</h2><div className="control-card"><strong>移动窗口</strong><div>{[['move-left', '←'], ['move-up', '↑'], ['move-down', '↓'], ['move-right', '→']].map(([action, label]) => <button key={action} onClick={() => window.gate.control(action)}>{label}</button>)}</div><small>⌃⌥ + 方向键 · 每次移动 40 像素，限当前显示器</small></div><div className="control-card"><strong>{Math.round(windowState.opacity * 100)}% 不透明度</strong><div><button onClick={() => window.gate.control('opacity-down')}>− 更透明</button><button onClick={() => window.gate.control('opacity-up')}>＋ 更不透明</button></div><small>⌘⌥↓ / ⌘⌥↑ · 范围 20%–100%</small></div>
      <div className="control-card"><strong>{windowState.bounds?.width} × {windowState.bounds?.height}</strong><div><button onClick={() => window.gate.control('size-down')}>缩小 ⌘⌥←</button><button onClick={() => window.gate.control('size-up')}>放大 ⌘⌥→</button></div><div>{[['width-down', '宽 −'], ['width-up', '宽 ＋'], ['height-down', '高 −'], ['height-up', '高 ＋']].map(([action, label]) => <button key={action} onClick={() => window.gate.control(action)}>{label}</button>)}</div><small>按住 ⇧，配合 ⌘⌥←/→ 调宽度、⌘⌥↑/↓ 调高度。</small></div>
      <button onClick={() => window.gate.control('window-reset')}>重置窗口 ⌘⌥0</button><p className="subtle">手动选择会保存在本机。⌘⇧H 可随时隐藏或显示。</p>
      <h3>截图与回答快捷键</h3><p className="subtle">可填写 Cmd+Shift+1 这样的组合。保存失败会保留原快捷键。</p>
      {([['capture', '添加截图'], ['submit', '发送问题'], ['hide', '隐藏 / 显示']] as const).map(([action, label]) => <label key={action}>{label}<input value={shortcutDraft[action] ?? basic[action]} onChange={event => setShortcutDraft({ ...shortcutDraft, [action]: event.target.value })} /></label>)}
      <button onClick={() => guarded(async () => { await api.call('shortcuts.save', { ...basic, ...shortcutDraft }); setShortcutDraft({}); setNotice('快捷键已保存'); })}>保存快捷键</button>
      <button onClick={() => guarded(async () => { await api.call('shortcuts.save', { capture: 'CommandOrControl+Shift+1', submit: 'CommandOrControl+Shift+2', hide: 'CommandOrControl+Shift+H' }); setShortcutDraft({}); setNotice('已恢复默认快捷键'); })}>恢复默认快捷键</button>
      {!!windowState.shortcutFailures?.length && <p className="error">快捷键冲突：{windowState.shortcutFailures.map(row => row.accelerator).join('、')}</p>}</div>}
    {page === 'settings' && config && <div className="panel settings"><h2>模型与截图</h2><p className="subtle">更改仅在保存后生效；回答页显示实际使用的已保存模型。</p><label>模型入口<select disabled={loading} value={config.provider} onChange={event => setConfig({ ...config, provider: event.target.value as Config['provider'] })}><option value="codex">Codex · 现有 ChatGPT 登录</option><option value="gateway">API 网关 · 千问等模型</option></select></label>
      {config.provider === 'codex' ? <><label>Codex CLI 路径<input value={config.codexPath} onChange={event => setConfig({ ...config, codexPath: event.target.value })} /></label><div className="inline"><label>模型<select value={config.model} onChange={event => setConfig({ ...config, model: event.target.value })}><option value="">使用 Codex 默认模型</option>{models.map(model => <option key={model.model} value={model.model}>{model.name}{model.vision ? ' · 图片' : ''}</option>)}</select></label><button disabled={loading} onClick={() => guarded(async () => { await save(); setModels(await api.call('models')); setNotice('模型列表已刷新'); })}>刷新</button></div><p className="subtle">复用本机登录；使用云端模型时仍需联网，并使用现有 Codex 额度。</p></> : <><label>Base URL<input placeholder="https://你的网关/v1" value={config.gateway.baseURL} onChange={event => setConfig({ ...config, gateway: { ...config.gateway, baseURL: event.target.value } })} /></label><label>协议<select value={config.gateway.protocol} onChange={event => setConfig({ ...config, gateway: { ...config.gateway, protocol: event.target.value as 'chat' | 'responses' } })}><option value="chat">Chat Completions</option><option value="responses">Responses</option></select></label><label>模型名称<input value={config.gateway.model} onChange={event => setConfig({ ...config, gateway: { ...config.gateway, model: event.target.value } })} /></label><label>API Key<input type="password" autoComplete="off" value={apiKey} placeholder={config.gateway.hasApiKey ? '已保存；留空保留现有 Key' : '在此输入，保存到系统钥匙串保护的存储'} onChange={event => setApiKey(event.target.value)} /></label><label className="checkbox"><input type="checkbox" checked={config.gateway.vision} onChange={event => setConfig({ ...config, gateway: { ...config.gateway, vision: event.target.checked } })} />此模型支持图片（请完成图片测试）</label><p className="subtle">发送时，文字和所选截图将交给上述网关。</p></>}
      <label>默认语言<select value={config.language} onChange={event => setConfig({ ...config, language: event.target.value })}>{['Python 3', 'C++17', 'Java', 'JavaScript', 'TypeScript', 'Go'].map(language => <option key={language}>{language}</option>)}</select></label>
      <label>截图显示器<select value={config.displayId} onChange={event => setConfig({ ...config, displayId: event.target.value })}><option value="">主显示器</option>{displays.map(display => <option key={display.id} value={display.id}>{display.name} · {display.width}×{display.height}</option>)}</select></label>
      <button className="primary" disabled={loading} onClick={() => guarded(save)}>保存设置</button><button onClick={() => guarded(async () => { await api.call('screen-settings'); })}>打开屏幕录制设置</button>
      <h3>连接检查</h3><p className="subtle">先保存当前设置，再用合成内容验证所选模型；不会发送你的题目。</p><div className="test-actions">{[['text', '文字与流式'], ['image', '图片识别'], ['cancel', '取消请求']].map(([kind, label]) => <button key={kind} disabled={loading} onClick={() => check(kind)}>{label}</button>)}</div><p className="check-result">{checkStatus}</p>
    </div>}
    <footer role="status" className={notice.includes('失败') || notice.includes('请检查') ? 'error' : ''}>{notice || '本机文字历史 · 截图仅在当前题目中保留'}</footer>
    {previewId && question?.images.some(image => image.id === previewId) && <ImagePreview images={question.images} selectedId={previewId} onSelect={setPreviewId} onClose={() => setPreviewId(undefined)}>
      {request && <div className="generation-status preview-progress">{progressContent}</div>}
    </ImagePreview>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<App />);
