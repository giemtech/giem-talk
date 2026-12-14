// Vubby - programa para Windows (Giem Tech)
const { app, BrowserWindow, session, desktopCapturer, ipcMain, shell, Menu, Tray, nativeImage, globalShortcut, protocol } = require('electron')
// endereço dos vídeos dos clipes (vubbyclip://c/<id>), precisa ser registrado antes do app abrir
protocol.registerSchemesAsPrivileged([{ scheme: 'vubbyclip', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, bypassCSP: true } }])
let clips = null
// captura de tela pelo método DXGI (o "WGC" do Windows faz a seta do mouse sumir em alguns jogos, como o CS2, enquanto grava)
app.commandLine.appendSwitch('disable-features', 'AllowWgcScreenCapturer,AllowWgcScreenZeroHz')
const gameKeyOf = (g) => !g ? null : g.steam === 730 || g.exe === 'cs2.exe' ? 'cs2' : g.steam === 570 || g.exe === 'dota2.exe' ? 'dota2' : g.exe === 'league of legends.exe' ? 'lol' : (g.exe || '').replace(/\.exe$/, '')
const path = require('path')
const fs = require('fs')
// mantém a mesma pasta de dados da versão "Giem Talk" (login e configurações continuam)
app.setPath('userData', path.join(app.getPath('appData'), 'Giem Talk'))
// Placa de vídeo: em placas AMD, programas com aceleração de hardware podem sumir com a seta do mouse dentro dos jogos.
// Nelas o Vubby desliga a aceleração sozinho (dá para mudar em Configurações → Avançado).
const gpuFile = path.join(app.getPath('userData'), 'gpu.json')
let gpuPref = {}
try { gpuPref = JSON.parse(fs.readFileSync(gpuFile, 'utf8')) } catch { gpuPref = {} }
if (gpuPref.hw === false) app.disableHardwareAcceleration()
const saveGpu = (o) => { gpuPref = { ...gpuPref, ...o }; try { fs.mkdirSync(path.dirname(gpuFile), { recursive: true }); fs.writeFileSync(gpuFile, JSON.stringify(gpuPref)) } catch { /* */ } }
async function gpuVendor() {
  try {
    const info = await app.getGPUInfo('basic')
    const d = (info.gpuDevice || []).find((x) => x.active) || (info.gpuDevice || [])[0]
    return d ? ({ 4098: 'amd', 4318: 'nvidia', 32902: 'intel' }[d.vendorId] || 'outra') : null
  } catch { return null }
}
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
  if (latest.minShell && newer(latest.minShell, app.getVersion())) { win?.webContents.send('update-status', { kind: 'shell', version: latest.version }); checkShellUpdate(); return }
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
// ---------- Detecção de jogo ("Jogando...") ----------
const { execFile, spawn } = require('child_process')
const GAMES = {
  'cs2.exe': ['Counter-Strike 2', 730], 'valorant-win64-shipping.exe': ['VALORANT'], 'league of legends.exe': ['League of Legends'],
  'dota2.exe': ['Dota 2', 570], 'fortniteclient-win64-shipping.exe': ['Fortnite'], 'gta5.exe': ['GTA V', 271590], 'gta5_enhanced.exe': ['GTA V', 3240220],
  'rdr2.exe': ['Red Dead Redemption 2', 1174180], 'rocketleague.exe': ['Rocket League', 252950], 'r5apex.exe': ['Apex Legends', 1172470],
  'r5apex_dx12.exe': ['Apex Legends', 1172470], 'overwatch.exe': ['Overwatch 2', 2357570], 'eldenring.exe': ['ELDEN RING', 1245620],
  'cod.exe': ['Call of Duty'], 'tslgame.exe': ['PUBG: BATTLEGROUNDS', 578080], 'robloxplayerbeta.exe': ['Roblox'],
  'fc25.exe': ['EA SPORTS FC 25', 2669320], 'fc26.exe': ['EA SPORTS FC 26', 3405690], 'rainbowsix.exe': ['Rainbow Six Siege', 359550],
  'rainbowsix_vulkan.exe': ['Rainbow Six Siege', 359550], 'destiny2.exe': ['Destiny 2', 1085660], 'deadbydaylight-win64-shipping.exe': ['Dead by Daylight', 381210],
  'rustclient.exe': ['Rust', 252490], 'terraria.exe': ['Terraria', 105600], 'stardew valley.exe': ['Stardew Valley', 413150],
  'witcher3.exe': ['The Witcher 3', 292030], 'cyberpunk2077.exe': ['Cyberpunk 2077', 1091500], 'bg3.exe': ["Baldur's Gate 3", 1086940],
  'bg3_dx11.exe': ["Baldur's Gate 3", 1086940], 'palworld-win64-shipping.exe': ['Palworld', 1623730], 'helldivers2.exe': ['HELLDIVERS 2', 553850],
  'marvel-win64-shipping.exe': ['Marvel Rivals', 2767030], 'brawlhalla.exe': ['Brawlhalla', 291550], 'warframe.x64.exe': ['Warframe', 230410],
  'pathofexile_x64.exe': ['Path of Exile', 238960], 'lostark.exe': ['Lost Ark', 1599340], 'osu!.exe': ['osu!'], 'hearthstone.exe': ['Hearthstone'],
  'wow.exe': ['World of Warcraft'], 'diablo iv.exe': ['Diablo IV', 2344520], 'sotgame.exe': ['Sea of Thieves', 1172620],
  'fallguys_client_game.exe': ['Fall Guys', 1097150], 'among us.exe': ['Among Us', 945360], 'valheim.exe': ['Valheim', 892970],
  'phasmophobia.exe': ['Phasmophobia', 739630], 'discovery.exe': ['THE FINALS', 2073850], 'escapefromtarkov.exe': ['Escape from Tarkov'],
  'minecraft.windows.exe': ['Minecraft'], 'deadlock.exe': ['Deadlock'], 'thefinals.exe': ['THE FINALS', 2073850], 'pioneergame.exe': ['Arena Breakout: Infinite'],
}
let customGames = {}
let currentGame = null
let lastProcs = []
let lastWindows = []
let currentMusic = null
function parseCsvLine(l) { const out = []; l.replace(/"([^"]*)"/g, (_, v) => out.push(v)); return out }
function listProcesses(withWindow) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve([])
    // /v traz o título da janela: "N/A" = processo rodando escondido (sem janela)
    execFile('tasklist', withWindow ? ['/v', '/fo', 'csv', '/nh'] : ['/fo', 'csv', '/nh'], { windowsHide: true, maxBuffer: 8 * 1024 * 1024, timeout: 10000 }, (err, out) => {
      if (err) return resolve([])
      const rows = out.split(/\r?\n/).map(parseCsvLine).filter((c) => c.length)
      if (withWindow) lastWindows = rows.map((c) => ({ exe: (c[0] || '').toLowerCase(), title: c[c.length - 1] || '' })).filter((w) => w.title && w.title !== 'N/A' && w.title !== 'N/D')
      const list = rows.filter((c) => !withWindow || (c[c.length - 1] && c[c.length - 1] !== 'N/A' && c[c.length - 1] !== 'N/D')).map((c) => c[0].toLowerCase())
      resolve([...new Set(list)])
    })
  })
}
async function detectGame() {
  lastProcs = await listProcesses(true)
  detectMusic()
  let found = null
  for (const exe of lastProcs) {
    if (customGames[exe]) { found = { name: customGames[exe], exe }; break }
    if (GAMES[exe]) { found = { name: GAMES[exe][0], steam: GAMES[exe][1] || null, exe }; break }
  }
  // qualquer jogo aberto pela Steam, mesmo fora da lista
  if (!found && steamRunning) { try { const st = await steamRunning(); if (st) found = { name: st.name, steam: st.id, exe: 'steam:' + st.id } } catch { /* sem Steam */ } }
  if ((found?.exe || null) !== (currentGame?.exe || null)) {
    currentGame = found ? { ...found, since: Date.now() } : null
    win?.webContents.send('game', currentGame)
    clips?.setGame(currentGame, gameKeyOf(currentGame))
    if (found && !found.exe.startsWith('steam:')) gameIcon(found.exe).then((icon) => {
      if (icon && currentGame?.exe === found.exe) { currentGame = { ...currentGame, icon }; win?.webContents.send('game', currentGame) }
    })
  }
}
// Pega o ícone do próprio .exe do jogo (o mesmo da barra de tarefas)
function gameIcon(exe) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(null)
    const name = exe.replace(/\.exe$/i, '').replace(/'/g, "''")
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', `(Get-Process -Name '${name}' -ErrorAction SilentlyContinue | Where-Object { $_.Path } | Select-Object -First 1).Path`],
      { windowsHide: true, timeout: 8000 }, async (err, out) => {
        const p = (out || '').trim()
        if (err || !p) return resolve(null)
        try { const img = await app.getFileIcon(p, { size: 'large' }); resolve(img.isEmpty() ? null : img.resize({ width: 32, height: 32 }).toDataURL()) } catch { resolve(null) }
      })
  })
}
ipcMain.handle('get-game', () => currentGame)
ipcMain.handle('get-music', () => currentMusic)

// "♫ Ouvindo agora": lê o título da janela do Spotify, Deezer ou YouTube Music
const BROWSERS = /^(chrome|msedge|firefox|opera|brave|vivaldi)\.exe$/
function detectMusic() {
  let name = null
  for (const w of lastWindows) {
    const t = w.title.trim()
    if (w.exe === 'spotify.exe' && / - /.test(t) && !/^spotify/i.test(t)) { name = t; break }
    if (w.exe === 'deezer.exe' && / - /.test(t) && !/^deezer$/i.test(t)) { name = t.replace(/\s*-\s*Deezer$/i, ''); break }
    if (BROWSERS.test(w.exe) && / - YouTube Music/i.test(t)) { name = t.replace(/\s*-\s*YouTube Music.*$/i, ''); break }
  }
  if ((name || null) !== (currentMusic?.name || null)) {
    currentMusic = name ? { name, since: Date.now() } : null
    win?.webContents.send('music', currentMusic)
  }
}
ipcMain.handle('list-processes', async () => {
  const skip = /^(svchost|system|registry|smss|csrss|wininit|services|lsass|winlogon|fontdrvhost|dwm|explorer|runtimebroker|searchhost|sihost|taskhostw|ctfmon|conhost|dllhost|vubby|msedgewebview2|searchindexer|spoolsv|audiodg|wmiprvse|securityhealth|startmenuexperiencehost|textinputhost|shellexperiencehost|applicationframehost|lockapp|smartscreen|tasklist|backgroundtaskhost|memory compression|idle|secure system)/
  return (await listProcesses()).filter((p) => p.endsWith('.exe') && !skip.test(p)).sort()
})
ipcMain.on('set-custom-games', (_e, map) => { customGames = map && typeof map === 'object' ? map : {}; currentGame = null; detectGame() })

// Contador de mensagens no ícone da barra de tarefas
ipcMain.on('set-badge', (_e, { count, image }) => {
  if (!win) return
  try {
    if (process.platform === 'win32') win.setOverlayIcon(count > 0 && image ? nativeImage.createFromDataURL(image) : null, count > 0 ? `${count} mensagens não lidas` : '')
    if (tray) tray.setToolTip(count > 0 ? `Vubby — ${count} não lidas` : 'Vubby')
  } catch (e) { console.warn(e) }
})
ipcMain.on('flash', () => { if (win && !win.isFocused()) win.flashFrame(true) })
app.on('browser-window-focus', () => win?.flashFrame(false))

ipcMain.on('apply-update', () => win?.loadFile(path.join(currentWebDir(), 'index.html')))
ipcMain.handle('app-info', () => ({ shell: app.getVersion(), web: readVersion(currentWebDir()) }))
ipcMain.on('open-download', () => shell.openExternal('https://giemtech.com.br/vubby/'))

// ---------- Atualização automática do PROGRAMA (baixa em segundo plano e instala ao abrir) ----------
const SHELL_BASE = 'https://raw.githubusercontent.com/giemtech/giem-talk/download/'
const shellDir = () => path.join(app.getPath('userData'), 'shell-update')
const readyFile = () => path.join(shellDir(), 'ready.json')
function pendingShell() {
  try {
    const p = JSON.parse(fs.readFileSync(readyFile(), 'utf8'))
    if (newer(p.version, app.getVersion()) && fs.existsSync(path.join(p.dir, 'Vubby.exe'))) return p
  } catch { /* nada pendente */ }
  return null
}
let shellBusy = false, shellApplying = false
async function checkShellUpdate() {
  if (shellBusy || process.platform !== 'win32' || !app.isPackaged) return
  shellBusy = true
  try {
    const r = await fetch(SHELL_BASE + 'info.json'); if (!r.ok) return
    const info = await r.json()
    if (!info?.version || !newer(info.version, app.getVersion()) || !(info.parts > 0)) return
    if (pendingShell()?.version === info.version) { win?.webContents.send('update-status', { kind: 'shell-ready', version: info.version }); return }
    const base = path.join(shellDir(), info.version)
    fs.rmSync(base, { recursive: true, force: true }); fs.mkdirSync(base, { recursive: true })
    const zip = path.join(base, 'vubby.zip'), hash = crypto.createHash('sha256'), out = fs.createWriteStream(zip)
    for (let i = 0; i < info.parts; i++) {
      const pr = await fetch(SHELL_BASE + 'Vubby-Windows.zip.part' + i)
      if (!pr.ok) throw new Error('parte ' + i)
      const buf = Buffer.from(await pr.arrayBuffer())
      hash.update(buf)
      if (!out.write(buf)) await new Promise((res) => out.once('drain', res))
    }
    await new Promise((res) => out.end(res))
    if (info.sha256 && hash.digest('hex') !== info.sha256) throw new Error('arquivo corrompido')
    const dest = path.join(base, 'x')
    await new Promise((res, rej) => execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${dest.replace(/'/g, "''")}' -Force`],
      { windowsHide: true, timeout: 5 * 60e3 }, (err) => (err ? rej(err) : res())))
    const appDir = fs.existsSync(path.join(dest, 'Vubby', 'Vubby.exe')) ? path.join(dest, 'Vubby') : dest
    if (!fs.existsSync(path.join(appDir, 'Vubby.exe'))) throw new Error('programa não encontrado no pacote')
    try { fs.unlinkSync(zip) } catch { /* */ }
    fs.writeFileSync(readyFile(), JSON.stringify({ version: info.version, dir: appDir, attempts: 0 }))
    win?.webContents.send('update-status', { kind: 'shell-ready', version: info.version })
  } catch (e) { console.warn('atualização do programa:', e.message) } finally { shellBusy = false }
}
// troca os arquivos do programa depois que ele fecha (um script do Windows espera o Vubby sair, copia e abre de novo)
function applyShell(p, relaunch) {
  if (shellApplying) return false
  if ((p.attempts || 0) >= 2) return false // já tentou e não deu: deixa para baixar na mão
  shellApplying = true
  p.attempts = (p.attempts || 0) + 1
  try { fs.writeFileSync(readyFile(), JSON.stringify(p)) } catch { /* */ }
  const dst = path.dirname(process.execPath), pid = process.pid
  const script = path.join(app.getPath('temp'), `vubby-update-${pid}.cmd`)
  const q = (x) => x.replace(/"/g, '')
  fs.writeFileSync(script, [
    '@echo off',
    'chcp 65001 >nul',
    'for /l %%i in (1,1,40) do (',
    `  tasklist /FI "PID eq ${pid}" 2>nul | find "${pid}" >nul || goto copy`,
    '  timeout /t 1 /nobreak >nul',
    ')',
    ':copy',
    'timeout /t 1 /nobreak >nul',
    `robocopy "${q(p.dir)}" "${q(dst)}" /E /R:5 /W:1 /NFL /NDL /NJH /NJS /NP >nul`,
    `if errorlevel 8 (echo falhou> "${q(path.join(shellDir(), 'failed.txt'))}") else (del /q "${q(readyFile())}" & rmdir /s /q "${q(path.join(shellDir(), p.version))}")`,
    relaunch ? `start "" "${q(path.join(dst, 'Vubby.exe'))}"` : 'rem',
    '(goto) 2>nul & del "%~f0"',
  ].join('\r\n'))
  spawn('cmd.exe', ['/c', script], { detached: true, stdio: 'ignore', windowsHide: true }).unref()
  return true
}
ipcMain.handle('gpu-get', async () => ({ hw: gpuPref.hw !== false, vendor: gpuPref.vendor || (await gpuVendor()), auto: !!gpuPref.auto }))
ipcMain.on('gpu-set', (_e, hw) => { saveGpu({ hw: !!hw, auto: false, decided: true }); app.relaunch(); app.isQuitting = true; app.exit(0) })
ipcMain.on('apply-shell-update', () => { const p = pendingShell(); if (p && applyShell(p, true)) { app.isQuitting = true; app.quit() } })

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
  win.webContents.once('did-finish-load', () => { setTimeout(checkForUpdate, 4000); setTimeout(checkShellUpdate, 20000) })
  setInterval(checkForUpdate, 10 * 60 * 1000)
  setInterval(checkShellUpdate, 3 * 60 * 60 * 1000)
  setTimeout(detectGame, 3000)
  setInterval(detectGame, 15 * 1000)

  // Links abrem no navegador
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); shell.openExternal(url) } })

  // Microfone, câmera e notificações liberados
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(['media', 'notifications', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'display-capture'].includes(perm)))

  // Compartilhar tela: mostra o seletor dentro do app
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, callback) => {
    const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 480, height: 270 }, fetchWindowIcons: true })
    if (pendingPick) { try { pendingPick.callback(null) } catch {} }
    pendingPick = { callback, sources }
    win.webContents.send('pick-screen', sources.map((s) => ({ id: s.id, name: s.name.replace(/^Entire screen$/i, 'Tela inteira').replace(/^Screen (\d+)$/i, 'Tela $1'), thumbnail: s.thumbnail.toDataURL(), icon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : null })))
  })

  // Fechar = minimizar para a bandeja (a chamada continua)
  win.on('close', (e) => { if (!app.isQuitting) { e.preventDefault(); win.hide() } })
}

ipcMain.on('screen-picked', (_e, id) => {
  if (!pendingPick) return
  const { callback, sources } = pendingPick
  pendingPick = null
  const src = id && sources.find((s) => s.id === id)
  try {
    if (!src) return callback(null) // cancelou: recusa sem erro
    const opts = { video: src }
    if (process.platform === 'win32' && src.id.startsWith('screen')) opts.audio = 'loopback' // som do PC junto
    callback(opts)
  } catch (err) { console.error('screen-picked', err) }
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

// Atalhos que funcionam em qualquer lugar (até dentro do jogo)
// 1) "Escuta" do teclado e do mouse (uiohook): aceita qualquer tecla sozinha e botões laterais do mouse,
//    sem roubar a tecla do jogo — igual aos atalhos de programas de voz.
// 2) Se a escuta não carregar, usa os atalhos do sistema (exigem Ctrl/Alt/Shift ou teclas F).
let hook = null, hookKeys = {}, hookStarted = false, hookBinds = []
try {
  const u = require('uiohook-napi')
  hook = u.uIOhook
  const K = u.UiohookKey
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') hookKeys[c] = K[c]
  for (let i = 1; i <= 24; i++) hookKeys['F' + i] = K['F' + i]
  for (let i = 0; i <= 9; i++) hookKeys['num' + i] = K['Numpad' + i]
  Object.assign(hookKeys, {
    Space: K.Space, Insert: K.Insert, Delete: K.Delete, Home: K.Home, End: K.End, PageUp: K.PageUp, PageDown: K.PageDown,
    Up: K.ArrowUp, Down: K.ArrowDown, Left: K.ArrowLeft, Right: K.ArrowRight, Tab: K.Tab,
    numadd: K.NumpadAdd, numsub: K.NumpadSubtract, nummult: K.NumpadMultiply, numdiv: K.NumpadDivide, numdec: K.NumpadDecimal,
    '`': K.Backquote, '-': K.Minus, '=': K.Equal, '[': K.BracketLeft, ']': K.BracketRight, ';': K.Semicolon, "'": K.Quote,
    ',': K.Comma, '.': K.Period, '/': K.Slash, '\\': K.Backslash,
    Capslock: K.CapsLock, Numlock: K.NumLock, Scrolllock: K.ScrollLock, PrintScreen: K.PrintScreen, Enter: K.Enter,
    // teclas do teclado brasileiro (ABNT2) e outras sem nome na lista
    IntlRo: 0x73, IntlBackslash: 0x56, IntlYen: 0x7D, numcomma: 0x7E, numenter: 0x0E1C,
  })
} catch (e) { console.warn('escuta de teclado indisponível:', e.message); hook = null }

function fireHotkey(action) {
  if (action === 'clip') { clips?.hotkey(); return }
  if (action === 'show') { if (win?.isVisible() && win.isFocused()) win.hide(); else { win?.show(); win?.focus() } }
  else win?.webContents.send('hotkey', action)
}
const MODS = ['Ctrl', 'Alt', 'Shift', 'Super']
function parseAccel(a) {
  const parts = a.split('+'); const key = parts.pop() || '+'
  return { key, mods: MODS.filter((m) => parts.includes(m)).join('+') }
}
const modsOf = (e) => [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean).join('+')
const down = new Set()
function startHook() {
  if (!hook || hookStarted) return
  hook.on('keydown', (e) => {
    if (down.has(e.keycode)) return // tecla segurada: dispara uma vez só
    down.add(e.keycode)
    const m = modsOf(e)
    for (const b of hookBinds) if (b.code === e.keycode && b.mods === m) fireHotkey(b.action)
  })
  hook.on('keyup', (e) => down.delete(e.keycode))
  hook.on('mousedown', (e) => {
    const m = modsOf(e), btn = 'Mouse' + e.button
    for (const b of hookBinds) if (b.mouse === btn && b.mods === m) fireHotkey(b.action)
  })
  try { hook.start(); hookStarted = true } catch (e) { console.warn('escuta não iniciou:', e.message); hook = null }
}

ipcMain.handle('hotkey-hook', () => !!hook)
ipcMain.on('set-hotkeys', (_e, map) => {
  globalShortcut.unregisterAll()
  hookBinds = []
  for (const [action, accel] of Object.entries(map || {})) {
    if (!accel) continue
    const { key, mods } = parseAccel(accel)
    if (hook && /^Mouse[345]$/.test(key)) { hookBinds.push({ action, mods, mouse: key }); continue }
    if (hook && hookKeys[key] != null) { hookBinds.push({ action, mods, code: hookKeys[key] }); continue }
    try {
      globalShortcut.register(accel.replace(/^Ctrl\+/, 'CommandOrControl+').replace(/\+Ctrl\+/, '+CommandOrControl+'), () => fireHotkey(action))
    } catch (e) { console.warn('atalho', accel, e.message) }
  }
  if (hookBinds.length) startHook()
})
app.on('will-quit', () => { try { hookStarted && hook?.stop() } catch { /* */ } })
app.on('will-quit', () => globalShortcut.unregisterAll())

let cs2 = null
let steamRunning = null
const gameLive = {}
ipcMain.handle('game-live-all', () => gameLive)
ipcMain.handle('cs2-status', () => cs2?.status() || { error: 'indisponível' })
ipcMain.handle('cs2-install', () => cs2?.install())

const single = app.requestSingleInstanceLock()
if (!single) app.quit()
else {
  app.on('second-instance', () => { if (win) { win.show(); win.focus() } })
  app.whenReady().then(async () => {
    // programa novo já baixado: instala agora (fecha, troca os arquivos e abre de novo em poucos segundos)
    const pend = process.platform === 'win32' && app.isPackaged && pendingShell()
    if (pend && applyShell(pend, true)) { app.isQuitting = true; app.quit(); return }
    // primeira vez numa placa AMD: desliga a aceleração e reinicia (só uma vez, antes de mostrar a janela)
    if (!gpuPref.decided) {
      const v = await Promise.race([gpuVendor(), new Promise((r) => setTimeout(() => r(null), 3000))])
      if (v === 'amd' && gpuPref.hw !== false) { saveGpu({ hw: false, auto: true, decided: true, vendor: v }); app.relaunch(); app.isQuitting = true; app.exit(0); return }
      saveGpu({ decided: !!v, vendor: v })
    }
    createWindow()
    // resumo de partidas do CS2
    try {
      const rawSend = (ch, data) => win?.webContents.send(ch, data)
      // clipes de jogadas (VUBBY+)
      try {
        clips = require('./clips')({ hwOff: gpuPref.hw === false, send: rawSend, dir: path.join(app.getPath('videos'), 'Vubby Clipes'), indexFile: path.join(app.getPath('userData'), 'clips.json') })
        clips.registerProtocol()
      } catch (e) { console.error('clipes', e); clips = null }
      // o resumo da partida leva junto os clipes automáticos dela
      const send = (ch, data) => rawSend(ch, ch === 'match-summary' && clips ? { ...data, clips: clips.forMatch(data.game) } : data)
      const highlight = (h) => clips?.highlight(h)
      const setLive = (game, text) => { if (gameLive[game] !== text) { gameLive[game] = text; send('game-live', { game, text }) } }
      const routes = {}
      cs2 = require('./cs2')({ userData: app.getPath('userData'), send, routes, highlight })
      const g = require('./games')
      const dota = g.startDota({ token: cs2.token, port: cs2.port, send, setLive, highlight })
      routes['/dota'] = dota.handle
      g.startLol({ send, setLive, highlight, isRunning: () => lastProcs.includes('league of legends.exe') })
      steamRunning = g.steamRunning
    } catch (e) { console.error('jogos', e) }
    const img = nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 })
    tray = new Tray(img)
    tray.setToolTip('Vubby')
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir Vubby', click: () => win.show() },
      { label: 'Sair', click: () => { app.isQuitting = true; app.quit() } },
    ]))
    tray.on('click', () => win.show())
  })
  app.on('before-quit', () => {
    app.isQuitting = true
    // saindo pelo "Sair": se tiver programa novo baixado, já deixa instalado para a próxima vez
    const p = !shellApplying && process.platform === 'win32' && app.isPackaged && pendingShell()
    if (p) applyShell(p, false)
  })
  app.on('window-all-closed', () => app.quit())
}
