const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('spiDesktop', {
  host: 'electron',
  product: 'Spiracle',
  save: (name, json) => ipcRenderer.invoke('dps-save', name, json),
  load: (name) => ipcRenderer.invoke('dps-load', name),
  list: () => ipcRenderer.invoke('dps-list'),
  userData: () => ipcRenderer.invoke('dps-userdata'),
  packaged: () => ipcRenderer.invoke('dps-packaged'),
  onFlush: (fn) => { ipcRenderer.on('dps-flush', fn); },
  onStopMusic: (fn) => { ipcRenderer.on('dps-music-stop', fn); },
  openListen: (url, label) => ipcRenderer.invoke('dps-open-listen', url, label),
  flushed: () => ipcRenderer.invoke('dps-flushed'),
  progress: (pct) => ipcRenderer.send('dps-progress', pct),
});
