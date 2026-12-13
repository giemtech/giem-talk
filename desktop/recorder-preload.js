const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('vubbyRec', {
  onCmd: (cb) => ipcRenderer.on('rec-cmd', (_e, c) => cb(c)),
  done: (reqId, data) => ipcRenderer.send('rec-done', reqId, data),
  log: (msg) => ipcRenderer.send('rec-log', msg),
})
