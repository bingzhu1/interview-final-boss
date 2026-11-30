const $ = id => document.getElementById(id);
let revision = 1;
function refresh() {
  $('answer').textContent = `# SYNTHETIC ANSWER · revision ${revision++}\ndef example(items):\n    total = 0\n    for value in items:\n        total += value\n    return total\n\n# Marker M0-7281 must not appear\n# in a successful protected recording.\n# This is only a visibility fixture.`;
}
refresh();
setInterval(() => $('counter').textContent = new Date().toLocaleTimeString(), 1000);
window.gate.onState(state => {
  $('protection').textContent = state.protectedContent ? '内容保护：开启（不是隐藏验收结论）' : '内容保护：关闭（正对照）';
  $('state').textContent = `${state.action} · ${state.at}`;
  $('opacity').textContent = `${Math.round(state.opacity * 100)}%`;
  $('dimensions').textContent = state.bounds ? `${state.bounds.width} × ${state.bounds.height}` : '';
  $('shortcut-errors').textContent = state.shortcutFailures?.length ? `快捷键冲突：${state.shortcutFailures.map(item => item.accelerator).join('、')}；可用下方按钮调节。` : '';
});
window.gate.onRefresh(refresh);
window.gate.onScroll(() => $('code').scrollTo({ top: 170, behavior: 'smooth' }));
for (const [id, action] of [['protection-toggle', 'protection'], ['sequence', 'sequence'], ['refresh', 'refresh'], ['hide', 'hide']]) {
  $(id).addEventListener('click', () => window.gate.control(action).catch(error => $('state').textContent = error.message));
}
window.gate.control('state');
document.querySelectorAll('[data-window-action]').forEach(button => {
  button.addEventListener('click', () => window.gate.control(button.dataset.windowAction).catch(error => $('state').textContent = error.message));
});
