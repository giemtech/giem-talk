const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('giem', {
  onPickScreen: (cb) => { ipcRenderer.removeAllListeners('pick-screen'); ipcRenderer.on('pick-screen', (_e, list) => cb(list)) },
  pickScreen: (id) => ipcRenderer.send('screen-picked', id),
  shake: () => ipcRenderer.send('shake'),
  onUpdate: (cb) => { ipcRenderer.removeAllListeners('update-status'); ipcRenderer.on('update-status', (_e, info) => cb(info)) },
  applyUpdate: () => ipcRenderer.send('apply-update'),
  installUpdate: (manifest) => ipcRenderer.invoke('install-update', manifest),
  openDownload: () => ipcRenderer.send('open-download'),
  appInfo: () => ipcRenderer.invoke('app-info'),
})
