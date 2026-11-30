const DEFAULT_BINDINGS = { capture: 'CommandOrControl+Shift+1', submit: 'CommandOrControl+Shift+2', hide: 'CommandOrControl+Shift+H' };
class BasicShortcuts {
  constructor(registry, invoke) { this.registry = registry; this.invoke = invoke; this.bindings = {}; }
  bind(value) {
    const next = {};
    for (const action of Object.keys(DEFAULT_BINDINGS)) {
      if (typeof value?.[action] !== 'string' || !value[action].trim() || value[action].length > 100 || /[\r\n]/.test(value[action])) throw Error('请填写有效的快捷键组合');
      next[action] = value[action].trim();
    }
    if (new Set(Object.values(next).map(key => key.toLowerCase())).size !== 3) throw Error('截图、发送和显隐快捷键不能相同');
    const old = { ...this.bindings };
    for (const key of Object.values(old)) this.registry.unregister(key);
    const installed = [];
    try {
      for (const [action, key] of Object.entries(next)) {
        if (!this.registry.register(key, () => this.invoke(action))) throw Error(`快捷键被占用或无效：${key}`);
        installed.push(key);
      }
      this.bindings = next;
    } catch (error) {
      installed.forEach(key => this.registry.unregister(key));
      for (const [action, key] of Object.entries(old)) this.registry.register(key, () => this.invoke(action));
      throw error;
    }
    return { ...next };
  }
}
module.exports = { BasicShortcuts, DEFAULT_BINDINGS };
