const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('bridge', {
  onIntro: (fn) => ipcRenderer.once('intro', () => fn()),
  call: (action, payload) => ipcRenderer.invoke('savepoint', action, payload),
  onMoments: (fn) => ipcRenderer.on('moments-ready', (_, id) => fn(id)),
  onChange: (fn) => ipcRenderer.on('update', (_, message) => fn(message)),
})
