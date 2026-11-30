const MIN_WIDTH = 360;
const MIN_HEIGHT = 320;
const DEFAULT_BOUNDS = { width: 420, height: 480 };
function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function opacity(value) { return clamp(Number.isFinite(value) ? Math.round(value * 10) / 10 : 1, 0.2, 1); }
function fitBounds(bounds, area) {
  const width = clamp(Math.round(Number.isFinite(bounds.width) ? bounds.width : DEFAULT_BOUNDS.width), Math.min(MIN_WIDTH, area.width), area.width);
  const height = clamp(Math.round(Number.isFinite(bounds.height) ? bounds.height : DEFAULT_BOUNDS.height), Math.min(MIN_HEIGHT, area.height), area.height);
  return { width, height,
    x: clamp(Math.round(Number.isFinite(bounds.x) ? bounds.x : area.x + area.width - width - 30), area.x, area.x + area.width - width),
    y: clamp(Math.round(Number.isFinite(bounds.y) ? bounds.y : area.y + 70), area.y, area.y + area.height - height) };
}
function resize(bounds, area, dx, dy) {
  const target = fitBounds({ ...bounds, width: bounds.width + dx, height: bounds.height + dy }, area);
  return fitBounds({ ...target, x: bounds.x - (target.width - bounds.width) / 2,
    y: bounds.y - (target.height - bounds.height) / 2 }, area);
}
function move(bounds, area, dx, dy) {
  return fitBounds({ ...bounds, x: bounds.x + dx, y: bounds.y + dy }, area);
}
const SHORTCUTS = {
  'move-up': 'Control+Alt+Up', 'move-down': 'Control+Alt+Down',
  'move-left': 'Control+Alt+Left', 'move-right': 'Control+Alt+Right',
  'opacity-up': 'CommandOrControl+Alt+Up', 'opacity-down': 'CommandOrControl+Alt+Down',
  'size-up': 'CommandOrControl+Alt+Right', 'size-down': 'CommandOrControl+Alt+Left',
  'width-up': 'CommandOrControl+Alt+Shift+Right', 'width-down': 'CommandOrControl+Alt+Shift+Left',
  'height-up': 'CommandOrControl+Alt+Shift+Up', 'height-down': 'CommandOrControl+Alt+Shift+Down',
  'window-reset': 'CommandOrControl+Alt+0',
};
module.exports = { opacity, fitBounds, resize, move, DEFAULT_BOUNDS, SHORTCUTS, MIN_WIDTH, MIN_HEIGHT };
