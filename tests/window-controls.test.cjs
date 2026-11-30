const { test } = require('node:test');
const assert = require('node:assert/strict');
const { opacity, fitBounds, resize, move } = require('../src/window-controls.cjs');
test('movement preserves size and stops at the current display edge', () => {
  const area = { x: -1920, y: 30, width: 1920, height: 1050 };
  const bounds = { x: -1000, y: 300, width: 420, height: 480 };
  assert.deepEqual(move(bounds, area, 40, -40), { ...bounds, x: -960, y: 260 });
  assert.deepEqual(move({ ...bounds, x: -1920 }, area, -40, 0), { ...bounds, x: -1920 });
  assert.deepEqual(move({ ...bounds, y: 600 }, area, 0, 40), { ...bounds, y: 600 });
});
test('opacity never becomes invisible and invalid saved values recover', () => {
  assert.equal(opacity(0), 0.2); assert.equal(opacity(2), 1);
  assert.equal(opacity(NaN), 1); assert.equal(opacity('0.5'), 1);
  assert.equal(opacity(0.69999999999), 0.7);
});
test('oversized or disconnected-monitor bounds remain reachable', () => {
  const area = { x: -1920, y: 30, width: 1920, height: 1050 };
  assert.deepEqual(fitBounds({ x: 5000, y: -500, width: 9000, height: 9000 }, area), { ...area });
  const fitted = fitBounds({ x: -4000, y: 4000, width: 100, height: 100 }, area);
  assert.deepEqual(fitted, { x: -1920, y: 760, width: 360, height: 320 });
});
test('resize preserves center until a screen edge and is stable at minimum', () => {
  const area = { x: 0, y: 30, width: 1470, height: 850 };
  const first = resize({ x: 400, y: 200, width: 420, height: 480 }, area, 40, 40);
  assert.deepEqual(first, { x: 380, y: 180, width: 460, height: 520 });
  const minimum = { x: 400, y: 200, width: 360, height: 320 };
  assert.deepEqual(resize(minimum, area, -40, -40), minimum);
});
