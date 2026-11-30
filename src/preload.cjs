const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('gate', {
  control: action => ipcRenderer.invoke('control', action),
  onState: callback => { const listener = (_event, state) => callback(state); ipcRenderer.on('state', listener); return () => ipcRenderer.off('state', listener); },
  onScroll: callback => ipcRenderer.on('scroll-test', () => callback()),
  onRefresh: callback => ipcRenderer.on('refresh-test', () => callback()),
});
contextBridge.exposeInMainWorld('assistant', {
  call: (method, args) => ipcRenderer.invoke('assistant-call', method, args),
  onEvent: callback => { const listener = (_event, event) => callback(event); ipcRenderer.on('assistant-event', listener); return () => ipcRenderer.off('assistant-event', listener); },
});
