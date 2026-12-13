// Vubby - programa para Windows (Giem Tech)
const { app, BrowserWindow, session, desktopCapturer, ipcMain, shell, Menu, Tray, nativeImage } = require('electron')
const path = require('path')
const fs = require('fs')
// mantém a mesma pasta de dados da versão "Giem Talk" (login e configurações continuam)
app.setPath('userData', path.join(app.getPath('appData'), 'Giem Talk'))
const crypto = require('crypto')

// ---------- Atualização automática das telas (baixa do GitHub da Giem) ----------
const UPDATE_BASE = 'https://raw.githubusercontent.com/giemtech/giem-talk/main/updates/'
const bundledDir = path.join(__dirname, 'web')
const updatesDir = () => path.join(app.getPath('userData'), 'web-updates')
const readVersion = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'version.json'), 'utf8')).version } catch { return '0.0.0' } }
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) } return false }
function currentWebDir() {
  const cur = path.join(updatesDir(), 'current')
  return fs.existsSync(path.join(cur, 'index.html')) && newer(readVersion(cur), readVersion(bundledDir)) ? cur : bundledDir
}
let installing = false
async function installManifest(latest) {
  if (installing || !latest?.version || !Array.isArray(latest.files)) return
  if (latest.minShell && newer(latest.minShell, app.getVersion())) { win?.webContents.send('update-status', { kind: 'shell', version: latest.version }); return }
  if (!newer(latest.version, readVersion(currentWebDir()))) return
  installing = true
  try {
    const dir = String(latest.dir || 'web')
    if (!/^[\w.-]+$/.test(dir)) throw new Error('pasta inválida')
    const tmp = path.join(updatesDir(), 'download-' + latest.version)
    fs.rmSync(tmp, { recursive: true, force: true })
    for (const f of latest.files) {
      if (typeof f.path !== 'string' || f.path.includes('..') || path.isAbsolute(f.path)) throw new Error('caminho inválido')
      const r = await fetch(UPDATE_BASE + dir + '/' + f.path)
      if (!r.ok) throw new Error('download ' + f.path)
      const buf = Buffer.from(await r.arrayBuffer())
      if (crypto.createHash('sha256').update(buf).digest('hex') !== f.sha256) throw new Error('arquivo corrompido ' + f.path)
      const dest = path.join(tmp, f.path)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, buf)
    }
    const cur = path.join(updatesDir(), 'current')
    fs.rmSync(cur, { recursive: true, force: true })
    fs.renameSync(tmp, cur)
    win?.webContents.send('update-status', { kind: 'ready', version: latest.version, notes: latest.notes || '' })
  } finally { installing = false }
}
async function checkForUpdate() {
  try {
    const res = await fetch(UPDATE_BASE + 'latest.json?t=' + Date.now(), { cache: 'no-store' })
    if (res.ok) await installManifest(await res.json())
  } catch (e) { console.warn('update check failed', e) }
}
// O app avisa na hora (tempo real do servidor) e manda os dados da versão nova
ipcMain.handle('install-update', async (_e, manifest) => {
  try { await installManifest(manifest); return true } catch (e) { console.warn(e); setTimeout(checkForUpdate, 60 * 1000); return false }
})
ipcMain.on('apply-update', () => win?.loadFile(path.join(currentWebDir(), 'index.html')))
ipcMain.handle('app-info', () => ({ shell: app.getVersion(), web: readVersion(currentWebDir()) }))
ipcMain.on('open-download', () => shell.openExternal('https://github.com/giemtech/giem-talk/blob/main/README.md'))

let win, pendingPick = null, tray = null

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 940, minHeight: 600,
    backgroundColor: '#0B1026', title: 'Vubby', autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false },
  })
  Menu.setApplicationMenu(null)
  win.loadFile(path.join(currentWebDir(), 'index.html'))
  win.webContents.once('did-finish-load', () => setTimeout(checkForUpdate, 4000))
  setInterval(checkForUpdate, 10 * 60 * 1000)

  // Links abrem no navegador
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); shell.openExternal(url) } })

  // Microfone, câmera e notificações liberados
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(['media', 'notifications', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'display-capture'].includes(perm)))

  // Compartilhar tela: mostra o seletor dentro do app
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, callback) => {
    const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 } })
    pendingPick = { callback, sources }
    win.webContents.send('pick-screen', sources.map((s) => ({ id: s.id, name: s.name.replace(/^Entire screen$/i, 'Tela inteira').replace(/^Screen (\d+)$/i, 'Tela $1'), thumbnail: s.thumbnail.toDataURL() })))
  })

  // Fechar = minimizar para a bandeja (a chamada continua)
  win.on('close', (e) => { if (!app.isQuitting) { e.preventDefault(); win.hide() } })
}

ipcMain.on('screen-picked', (_e, id) => {
  if (!pendingPick) return
  const src = pendingPick.sources.find((s) => s.id === id)
  if (src) {
    const opts = { video: src }
    if (process.platform === 'win32' && src.id.startsWith('screen')) opts.audio = 'loopback' // som do PC junto
    pendingPick.callback(opts)
  } else pendingPick.callback({})
  pendingPick = null
})

// "Chamar atenção": faz a janela tremer
ipcMain.on('shake', () => {
  if (!win) return
  if (!win.isVisible()) win.show()
  if (win.isMinimized()) win.restore()
  win.flashFrame(true)
  if (win.isMaximized() || win.isFullScreen()) return
  const [x, y] = win.getPosition()
  let i = 0
  const t = setInterval(() => {
    const d = i % 2 ? 10 : -10
    win.setPosition(x + d, y + (i % 3 === 0 ? 4 : -4))
    if (++i > 14) { clearInterval(t); win.setPosition(x, y) }
  }, 35)
})

const single = app.requestSingleInstanceLock()
if (!single) app.quit()
else {
  app.on('second-instance', () => { if (win) { win.show(); win.focus() } })
  app.whenReady().then(() => {
    createWindow()
    const img = nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 })
    tray = new Tray(img)
    tray.setToolTip('Vubby')
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir Vubby', click: () => win.show() },
      { label: 'Sair', click: () => { app.isQuitting = true; app.quit() } },
    ]))
    tray.on('click', () => win.show())
  })
  app.on('before-quit', () => { app.isQuitting = true })
  app.on('window-all-closed', () => app.quit())
}
