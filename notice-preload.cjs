const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('notice', {
  listen: (fn) => ipcRenderer.once('prize', (_, item) => fn(item)),
})
