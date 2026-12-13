const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('giem', {
  onPickScreen: (cb) => { ipcRenderer.removeAllListeners('pick-screen'); ipcRenderer.on('pick-screen', (_e, list) => cb(list)) },
  pickScreen: (id) => ipcRenderer.send('screen-picked', id),
  shake: () => ipcRenderer.send('shake'),
  onUpdate: (cb) => { ipcRenderer.removeAllListeners('update-status'); ipcRenderer.on('update-status', (_e, info) => cb(info)) },
  applyUpdate: () => ipcRenderer.send('apply-update'),
  onGame: (cb) => { ipcRenderer.removeAllListeners('game'); ipcRenderer.on('game', (_e, g) => cb(g)) },
  getGame: () => ipcRenderer.invoke('get-game'),
  onMusic: (cb) => { ipcRenderer.removeAllListeners('music'); ipcRenderer.on('music', (_e, m) => cb(m)) },
  getMusic: () => ipcRenderer.invoke('get-music'),
  listProcesses: () => ipcRenderer.invoke('list-processes'),
  setCustomGames: (map) => ipcRenderer.send('set-custom-games', map),
  setBadge: (count, image) => ipcRenderer.send('set-badge', { count, image }),
  flash: () => ipcRenderer.send('flash'),
  installUpdate: (manifest) => ipcRenderer.invoke('install-update', manifest),
  openDownload: () => ipcRenderer.send('open-download'),
  appInfo: () => ipcRenderer.invoke('app-info'),
})
