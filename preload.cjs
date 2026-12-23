const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('bridge', {
  intro: process.argv
    .find((arg) => arg.startsWith('--savepoint-intro='))
    ?.split('=')[1],
  call: (action, payload) => ipcRenderer.invoke('savepoint', action, payload),
  onMoments: (fn) => ipcRenderer.on('moments-ready', (_, id) => fn(id)),
  onChange: (fn) => ipcRenderer.on('update', (_, message) => fn(message)),
})
