const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('vubbyFx', {
  onJob: (cb) => ipcRenderer.on('fx-job', (_e, j) => cb(j)),
  progress: (id, p) => ipcRenderer.send('fx-progress', id, p),
  done: (id, data) => ipcRenderer.send('fx-done', id, data),
})
