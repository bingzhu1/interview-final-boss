const { test } = require('node:test');
const assert = require('node:assert/strict');
const { BasicShortcuts, DEFAULT_BINDINGS } = require('../src/basic-shortcuts.cjs');
test('custom shortcuts replace owned bindings and roll back conflicts', () => {
  const installed = new Map(); const fired = [];
  const registry = { unregister: key => installed.delete(key), register: (key, action) => { if (key === 'Taken' || installed.has(key)) return false; installed.set(key, action); return true; } };
  const manager = new BasicShortcuts(registry, action => fired.push(action));
  manager.bind(DEFAULT_BINDINGS); installed.get(DEFAULT_BINDINGS.capture)(); assert.deepEqual(fired, ['capture']);
  const custom = { capture: 'Alt+1', submit: 'Alt+2', hide: 'Alt+H' };
  manager.bind(custom); assert.equal(installed.has(DEFAULT_BINDINGS.capture), false); assert.equal(installed.size, 3);
  assert.throws(() => manager.bind({ ...custom, submit: 'Taken' }));
  assert.deepEqual(manager.bindings, custom); assert.equal(installed.size, 3); assert.ok(installed.has('Alt+2'));
  assert.throws(() => manager.bind({ ...custom, submit: custom.capture })); assert.equal(installed.size, 3);
});
