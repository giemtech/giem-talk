// Clipes de jogadas: grava sempre os últimos segundos da tela enquanto um jogo está aberto
// e salva sozinho quando o jogador faz uma jogada boa (ou quando aperta o atalho).
const { BrowserWindow, desktopCapturer, ipcMain, shell, screen, protocol } = require('electron')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { Readable } = require('stream')

const KEEP_PENDING_DAYS = 7

module.exports = function createClips({ send, dir, indexFile }) {
  let list = []
  try { list = JSON.parse(fs.readFileSync(indexFile, 'utf8')) } catch { list = [] }
  const persist = () => { try { fs.writeFileSync(indexFile, JSON.stringify(list, null, 1)) } catch (e) { console.warn('clipes', e.message) } }
  // limpeza: arquivos que sumiram e jogadas não escolhidas há mais de 7 dias
  const old = Date.now() - KEEP_PENDING_DAYS * 86400e3
  list = list.filter((c) => {
    if (!fs.existsSync(c.file)) return false
    if (!c.kept && new Date(c.at).getTime() < old) { try { fs.unlinkSync(c.file) } catch { /* */ } return false }
    return true
  })
  persist()

  let cfg = { on: false, auto: true }
  let game = null, rec = null, recording = false, lastSave = 0, pend = null
  const waiting = new Map()

  function ensureRecorder() {
    if (rec && !rec.isDestroyed()) return rec
    rec = new BrowserWindow({ show: false, width: 320, height: 200, skipTaskbar: true,
      webPreferences: { preload: path.join(__dirname, 'recorder-preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } })
    rec.loadFile(path.join(__dirname, 'recorder.html'))
    rec.on('closed', () => { rec = null; recording = false })
    return rec
  }
  ipcMain.on('rec-log', (_e, m) => console.log('[gravador]', m))
  ipcMain.on('rec-done', (_e, reqId, data) => { const w = waiting.get(reqId); if (w) { waiting.delete(reqId); w(data) } })

  async function sourceId() {
    const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
    const prim = String(screen.getPrimaryDisplay().id)
    return (srcs.find((s) => s.display_id === prim) || srcs[0])?.id
  }
  async function refresh() {
    const want = cfg.on && !!game
    if (want && !recording) {
      const id = await sourceId().catch(() => null); if (!id) return
      const w = ensureRecorder()
      const go = () => w.webContents.send('rec-cmd', { cmd: 'start', sourceId: id, opts: { bitrate: 3_000_000 } })
      if (w.webContents.isLoading()) w.webContents.once('did-finish-load', go); else go()
      recording = true
    } else if (!want && recording) {
      rec?.webContents.send('rec-cmd', { cmd: 'stop' }); recording = false
    }
  }

  const slug = (s) => (s || 'clipe').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
  async function save({ label, gameKey, manual }) {
    if (!recording || !rec) { if (manual) send('clip-saved', { error: cfg.on ? 'A gravação começa quando um jogo estiver aberto.' : 'Ligue os clipes em Configurações → Jogos e atividade.' }); return null }
    const reqId = crypto.randomUUID()
    const data = await new Promise((res) => { waiting.set(reqId, res); rec.webContents.send('rec-cmd', { cmd: 'save', reqId }); setTimeout(() => { if (waiting.has(reqId)) { waiting.delete(reqId); res(null) } }, 15000) })
    if (!data?.bytes?.length) { if (manual) send('clip-saved', { error: 'Não deu para salvar o clipe agora.' }); return null }
    fs.mkdirSync(dir, { recursive: true })
    const ext = /mp4/.test(data.mime) ? 'mp4' : 'webm'
    const at = new Date()
    const name = `${slug(game?.name || gameKey)}_${at.toISOString().slice(0, 19).replace(/[T:]/g, '-')}_${slug(label)}.${ext}`
    const file = path.join(dir, name)
    fs.writeFileSync(file, Buffer.from(data.bytes))
    const clip = { id: crypto.randomUUID(), file, name, mime: data.mime, size: data.bytes.length, dur: data.dur, label: label || 'Clipe', game: gameKey || game?.key || null,
      gameName: game?.name || null, at: at.toISOString(), kept: !!manual, auto: !manual, attached: false }
    list.unshift(clip); persist()
    lastSave = Date.now()
    send('clip-saved', clip)
    return clip
  }

  // jogada boa detectada: espera uns segundos (pega o final da jogada) e junta abates seguidos num clipe só
  function highlight({ gameKey, label, score = 0 }) {
    if (!cfg.on || !cfg.auto) return
    if (pend && pend.gameKey === gameKey) { clearTimeout(pend.t); if (score >= pend.score) { pend.label = label; pend.score = score } }
    else pend = { gameKey, label, score }
    pend.t = setTimeout(() => { const p = pend; pend = null; if (Date.now() - lastSave > 8000) save({ label: p.label, gameKey: p.gameKey }) }, 3500)
  }

  // clipes automáticos desta partida (vão junto com o resumo que o bot manda)
  function forMatch(gameKey, minutes = 90) {
    const since = Date.now() - minutes * 60e3
    const out = list.filter((c) => c.auto && !c.attached && c.game === gameKey && new Date(c.at).getTime() > since).slice(0, 6)
    out.forEach((c) => { c.attached = true }); if (out.length) persist()
    return out.reverse().map((c) => ({ id: c.id, label: c.label, dur: c.dur }))
  }

  const pub = (c) => ({ id: c.id, name: c.name, label: c.label, dur: c.dur, size: c.size, mime: c.mime, game: c.game, gameName: c.gameName, at: c.at, kept: c.kept, auto: c.auto })
  ipcMain.on('clips-config', (_e, c) => { cfg = { ...cfg, ...c }; refresh() })
  ipcMain.handle('clips-list', () => list.map(pub))
  ipcMain.handle('clip-save', () => save({ label: 'Clipe', gameKey: game?.key, manual: true }).then((c) => (c ? pub(c) : null)))
  ipcMain.handle('clip-keep', (_e, id) => { const c = list.find((x) => x.id === id); if (c) { c.kept = true; persist() } return !!c })
  ipcMain.handle('clip-delete', (_e, id) => {
    const c = list.find((x) => x.id === id); if (!c) return false
    try { fs.unlinkSync(c.file) } catch { /* */ }
    list = list.filter((x) => x !== c); persist(); return true
  })
  ipcMain.handle('clip-read', (_e, id) => { const c = list.find((x) => x.id === id); return c ? { bytes: fs.readFileSync(c.file), mime: c.mime, name: c.name } : null })
  ipcMain.on('clips-folder', (_e, id) => { const c = id && list.find((x) => x.id === id); if (c) shell.showItemInFolder(c.file); else { fs.mkdirSync(dir, { recursive: true }); shell.openPath(dir) } })

  // vubbyclip://c/<id> → o vídeo, para tocar dentro do Vubby
  function registerProtocol() {
    // entrega o vídeo em pedaços (Range), para o player saber a duração e poder avançar
    protocol.handle('vubbyclip', (req) => {
      const id = new URL(req.url).pathname.replace(/^\/+/, '')
      const c = list.find((x) => x.id === id)
      if (!c || !fs.existsSync(c.file)) return new Response('não encontrado', { status: 404 })
      const size = fs.statSync(c.file).size
      const type = c.mime?.split(';')[0] || 'video/mp4'
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '')
      if (!m) return new Response(Readable.toWeb(fs.createReadStream(c.file)), { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } })
      const start = m[1] ? +m[1] : Math.max(0, size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1
      if (start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
      return new Response(Readable.toWeb(fs.createReadStream(c.file, { start, end })), { status: 206,
        headers: { 'Content-Type': type, 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes' } })
    })
  }

  return {
    setGame(g, key) { game = g ? { ...g, key } : null; refresh() },
    highlight, forMatch, save, registerProtocol,
    hotkey: () => save({ label: 'Clipe', gameKey: game?.key, manual: true }),
  }
}
