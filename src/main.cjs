const { app, BrowserWindow, globalShortcut, ipcMain, Menu, screen, desktopCapturer, systemPreferences, safeStorage, clipboard, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const controls = require('./window-controls.cjs');
const { BasicShortcuts, DEFAULT_BINDINGS } = require('./basic-shortcuts.cjs');

const fixture = process.argv.includes('--m0') || process.argv.includes('--unprotected-control') || process.argv.includes('--test-console');
app.setName(fixture ? 'Screen Code Assistant — M0' : 'Screen Code Assistant');
const output = fixture ? path.join(__dirname, '..', 'artifacts') : path.join(app.getPath('userData'), 'diagnostics');
fs.mkdirSync(output, { recursive: true });
let win;
let protectedContent = !process.argv.includes('--unprotected-control') && !process.argv.includes('--qa-visible');
let timers = [];
let inSequence = false;
let saveTimer;
let preferencesPath;
let assistant;
let basicShortcuts;
let windowOpacity = 1;
let visibilityRevision = 0;
const shortcutFailures = [];
const logPath = path.join(output, `overlay-${Date.now()}.jsonl`);

function record(action, extra = {}) {
  const event = { at: new Date().toISOString(), action, protectedContent,
    visible: win?.isVisible() ?? false, focused: win?.isFocused() ?? false,
    bounds: win?.getBounds(), opacity: windowOpacity, nativeOpacity: win?.getOpacity(), shortcutFailures,
    basicShortcuts: basicShortcuts?.bindings || DEFAULT_BINDINGS, ...extra };
  fs.appendFileSync(logPath, `${JSON.stringify(event)}\n`);
  if (win && !win.isDestroyed()) win.webContents.send('state', event);
}
function toggle() {
  visibilityRevision++;
  if (win.isVisible()) win.hide(); else win.showInactive();
  record('visibility-toggle');
}
function clearSequence() {
  timers.forEach(clearTimeout);
  timers = [];
  inSequence = false;
}
function saveWindowPreferences() {
  if (!win || win.isDestroyed() || inSequence) return;
  const value = { opacity: windowOpacity, bounds: win.getBounds() };
  try {
    fs.writeFileSync(preferencesPath + '.tmp', JSON.stringify(value, null, 2));
    fs.renameSync(preferencesPath + '.tmp', preferencesPath);
  } catch (error) { record('preferences-save-failed', { error: error.code || 'unknown' }); }
}
function adjustWindow(action) {
  if (!win || win.isDestroyed()) return;
  const bounds = win.getBounds();
  const area = screen.getDisplayMatching(bounds).workArea;
  const deltas = { 'size-up': [40, 40], 'size-down': [-40, -40],
    'width-up': [40, 0], 'width-down': [-40, 0], 'height-up': [0, 40], 'height-down': [0, -40] };
  const movement = { 'move-up': [0, -40], 'move-down': [0, 40], 'move-left': [-40, 0], 'move-right': [40, 0] };
  if (action === 'opacity-up' || action === 'opacity-down') {
    windowOpacity = controls.opacity(windowOpacity + (action === 'opacity-up' ? 0.1 : -0.1)); win.setOpacity(windowOpacity);
  } else if (action === 'window-reset') {
    windowOpacity = 1; win.setOpacity(windowOpacity);
    win.setBounds(controls.fitBounds({ ...bounds, ...controls.DEFAULT_BOUNDS }, area));
  } else if (movement[action]) {
    win.setBounds(controls.move(bounds, area, ...movement[action]));
  } else if (deltas[action]) {
    win.setBounds(controls.resize(bounds, area, ...deltas[action]));
  } else throw Error('Unsupported window action');
  record(action);
  clearTimeout(saveTimer); saveTimer = setTimeout(saveWindowPreferences, 180);
}
function sequence() {
  clearSequence();
  inSequence = true;
  const initial = win.getBounds();
  const initialOpacity = windowOpacity;
  const steps = [
    [0, 'protected-steady', () => { protectedContent = true; win.setAlwaysOnTop(true, 'floating'); win.setContentProtection(true); win.showInactive(); }],
    [4000, 'move', () => win.setPosition(initial.x - 120, initial.y + 50)],
    [6000, 'resize-test', () => adjustWindow('size-up')],
    [8000, 'scroll', () => win.webContents.send('scroll-test')],
    [10000, 'opacity-test', () => { windowOpacity = 0.6; win.setOpacity(windowOpacity); }],
    [12000, 'refresh-text', () => win.webContents.send('refresh-test')],
    [13000, 'focus-test', () => win.focus()],
    [14500, 'blur-test', () => win.blur()],
    [16000, 'hide', () => win.hide()],
    [19000, 'restore', () => win.showInactive()],
    [23000, 'sequence-complete', () => { win.setBounds(initial); windowOpacity = initialOpacity; win.setOpacity(windowOpacity); inSequence = false; }],
  ];
  for (const [delay, action, perform] of steps) timers.push(setTimeout(() => {
    if (!win || win.isDestroyed()) return;
    perform(); record(action);
  }, delay));
}

app.whenReady().then(async () => {
  const area = screen.getPrimaryDisplay().workArea;
  preferencesPath = path.join(app.getPath('userData'), 'window-preferences.json');
  let preferences = {};
  try { preferences = JSON.parse(fs.readFileSync(preferencesPath, 'utf8')) || {}; }
  catch { // Migrate only this project's earlier fixture window preferences.
    if (!fixture) try { preferences = JSON.parse(fs.readFileSync(path.join(app.getPath('appData'), 'Screen Code Assistant — M0', 'window-preferences.json'), 'utf8')) || {}; } catch {}
  }
  const saved = preferences.bounds;
  const candidate = saved && ['x', 'y', 'width', 'height'].every(key => Number.isFinite(saved[key]) && Math.abs(saved[key]) < 1e6)
    && saved.width > 0 && saved.height > 0 ? saved : {};
  const targetArea = Object.keys(candidate).length ? screen.getDisplayMatching(candidate).workArea : area;
  const initialBounds = controls.fitBounds(candidate, targetArea);
  win = new BrowserWindow({
    ...initialBounds, minWidth: Math.min(controls.MIN_WIDTH, targetArea.width), minHeight: Math.min(controls.MIN_HEIGHT, targetArea.height),
    show: false, alwaysOnTop: true, backgroundColor: '#171a24', title: fixture ? 'M0 · SYNTHETIC OVERLAY' : 'Screen Code Assistant',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.setAlwaysOnTop(true, 'floating');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setContentProtection(protectedContent);
  windowOpacity = controls.opacity(preferences.opacity); win.setOpacity(windowOpacity);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  ipcMain.handle('control', (event, action) => {
    if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) throw Error('Invalid sender');
    if (Object.hasOwn(controls.SHORTCUTS, action)) return adjustWindow(action);
    switch (action) {
      case 'protection':
        clearSequence(); protectedContent = !protectedContent;
        win.setContentProtection(protectedContent); record('protection-change'); break;
      case 'sequence': sequence(); break;
      case 'hide': toggle(); break;
      case 'refresh': win.webContents.send('refresh-test'); record('manual-refresh'); break;
      case 'state': record('state-request'); break;
      default: throw Error('Unsupported control');
    }
  });
  const scheduleSave = () => {
    clearTimeout(saveTimer);
    if (!inSequence) saveTimer = setTimeout(saveWindowPreferences, 150);
  };
  win.on('move', () => { record('window-moved'); scheduleSave(); });
  win.on('resize', () => { record('window-resized'); scheduleSave(); });
  win.on('focus', () => record('focused'));
  win.on('blur', () => record('blurred'));
  win.on('closed', () => { clearSequence(); win = undefined; });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: app.name, submenu: [{ role: 'quit' }] },
    ...(fixture ? [{ label: 'Test', submenu: [
      { label: 'Show / Hide', accelerator: 'CommandOrControl+Shift+H', click: toggle },
      { label: 'Protected sequence (23 seconds)', click: sequence },
    ] }] : []),
    { label: 'Window', submenu: Object.entries(controls.SHORTCUTS).map(([action, accelerator]) => ({
      label: action, accelerator, click: () => adjustWindow(action),
    })) },
  ]));
  if (!fixture) {
    const { Assistant } = require('./assistant.cjs');
    const send = event => { if (win && !win.isDestroyed()) win.webContents.send('assistant-event', event); };
    assistant = new Assistant({ directory: app.getPath('userData'), safeStorage, send,
      displays: () => screen.getAllDisplays().map(display => ({ id: String(display.id), name: display.label || `显示器 ${display.id}`, width: display.size.width, height: display.size.height })),
      capture: async displayId => {
        const permission = process.platform === 'darwin' ? systemPreferences.getMediaAccessStatus('screen') : 'granted';
        if (permission === 'denied' || permission === 'restricted') throw Error('请在系统设置 → 隐私与安全性 → 屏幕与系统音频录制中允许本应用，然后退出并重新打开应用');
        const display = displayId ? screen.getAllDisplays().find(row => String(row.id) === displayId) : screen.getPrimaryDisplay();
        if (!display) throw Error('所选显示器已断开，请重新选择');
        const revision = visibilityRevision; const wasVisible = win.isVisible();
        if (wasVisible) win.hide();
        try {
          await new Promise(resolve => setTimeout(resolve, 120));
          const scale = Math.min(display.scaleFactor, 2560 / Math.max(display.size.width, display.size.height));
          const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: {
            width: Math.round(display.size.width * scale), height: Math.round(display.size.height * scale) } });
          const source = sources.find(row => row.display_id === String(display.id));
          if (!source || source.thumbnail.isEmpty()) throw Error('未取得所选屏幕的截图，请检查屏幕录制权限');
          const png = source.thumbnail.toPNG(); if (png.length > 8_000_000) throw Error('截图过大，请缩小目标显示区域后重试');
          return 'data:image/png;base64,' + png.toString('base64');
        } finally { if (wasVisible && visibilityRevision === revision && !win.isDestroyed()) win.showInactive(); }
      } });
    ipcMain.handle('assistant-call', async (event, method, args) => {
      if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) throw Error('Invalid sender');
      if (method === 'copy') { if (typeof args?.text !== 'string' || args.text.length > 300000) throw Error('无法复制此内容'); clipboard.writeText(args.text); return true; }
      if (method === 'screen-settings') { await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'); return true; }
      if (method === 'shortcuts.save') {
        const old = { ...basicShortcuts.bindings }; const next = basicShortcuts.bind(args);
        try {
          const target = path.join(app.getPath('userData'), 'shortcuts.json');
          fs.writeFileSync(target + '.tmp', JSON.stringify(next, null, 2)); fs.renameSync(target + '.tmp', target);
        } catch (error) { if (Object.keys(old).length) basicShortcuts.bind(old); throw error; }
        for (let i = shortcutFailures.length - 1; i >= 0; i--) if (shortcutFailures[i].action === 'basic') shortcutFailures.splice(i, 1);
        record('shortcuts-changed'); return next;
      }
      const result = await assistant.call(method, args);
      if (method === 'question.create' || method === 'question.select') assistant.currentQuestionId = result.id;
      return result;
    });
    basicShortcuts = new BasicShortcuts(globalShortcut, async action => {
      if (action === 'hide') return toggle();
      if (action === 'submit') return send({ type: 'submit-shortcut' });
      try { if (!assistant.currentQuestionId) throw Error('请先新建或打开题目'); await assistant.call('capture', { id: assistant.currentQuestionId }); }
      catch (error) { send({ type: 'notice', message: error.message }); }
    });
  }
  await win.loadFile(fixture ? path.join(__dirname, 'overlay.html') : path.join(__dirname, '..', 'dist', 'index.html'));
  win.show();
  record('ready', { versions: process.versions, platform: process.platform,
    arch: process.arch, os: require('node:os').release(), logPath });
  // Synthetic-fixture control only. Lets an Orca terminal trigger the same
  // sequence when the desktop provider cannot enumerate this dev app's window.
  if (process.argv.includes('--test-console')) {
    process.stdin.setEncoding('utf8');
    let input = '';
    process.stdin.on('data', chunk => {
      input += chunk;
      let end;
      while ((end = input.indexOf('\n')) !== -1) {
        const command = input.slice(0, end).trim(); input = input.slice(end + 1);
        if (command === 'sequence') sequence();
        else if (command === 'status') record('console-status');
        else if (Object.hasOwn(controls.SHORTCUTS, command)) adjustWindow(command);
        else record('unknown-test-command');
      }
    });
    console.log('M0 fixture console ready: sequence | status | window-control action');
  }
  if (fixture && !globalShortcut.register('CommandOrControl+Shift+H', toggle)) record('shortcut-unavailable');
  for (const [action, accelerator] of Object.entries(controls.SHORTCUTS)) {
    if (!globalShortcut.register(accelerator, () => adjustWindow(action))) shortcutFailures.push({ action, accelerator });
  }
  if (basicShortcuts) {
    let bindings = DEFAULT_BINDINGS;
    try { bindings = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'shortcuts.json'), 'utf8')); } catch {}
    try { basicShortcuts.bind(bindings); }
    catch (error) { shortcutFailures.push({ action: 'basic', accelerator: error.message }); }
  }
  record('shortcuts-registered');
});
app.on('activate', () => { if (win && !win.isDestroyed()) win.show(); });
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { clearTimeout(saveTimer); clearSequence(); assistant?.close(); globalShortcut.unregisterAll(); });
