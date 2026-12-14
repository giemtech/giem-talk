// Resumo de partidas do CS2 usando a integração oficial do jogo (Game State Integration).
// O jogo manda os dados da partida para http://127.0.0.1:PORTA; nada de ler memória do jogo.
const http = require('http')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { execFile } = require('child_process')

const PORT = 31745
const MODES = { competitive: 'Competitivo', premier: 'Premier', scrimcomp2v2: 'Wingman', casual: 'Casual', deathmatch: 'Mata-mata', gungameprogressive: 'Corrida armamentista', survival: 'Zona de perigo' }
const prettyMap = (m = '') => m.replace(/^(de|cs|ar|dz)_/, '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

function steamRoot() {
  return new Promise((res) => {
    if (process.platform !== 'win32') return res(null)
    execFile('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { windowsHide: true }, (err, out) => {
      const m = !err && out.match(/SteamPath\s+REG_SZ\s+(.+)/)
      res(m ? m[1].trim().replace(/\//g, '\\') : 'C:\\Program Files (x86)\\Steam')
    })
  })
}
async function findCfgDirs() {
  const root = await steamRoot(); if (!root) return []
  const libs = new Set([root])
  try {
    const vdf = fs.readFileSync(path.join(root, 'steamapps', 'libraryfolders.vdf'), 'utf8')
    for (const m of vdf.matchAll(/"path"\s+"([^"]+)"/g)) libs.add(m[1].replace(/\\\\/g, '\\'))
  } catch { /* sem arquivo */ }
  return [...libs].map((l) => path.join(l, 'steamapps', 'common', 'Counter-Strike Global Offensive', 'game', 'csgo', 'cfg')).filter((d) => fs.existsSync(d))
}

module.exports = function startCs2({ userData, send, routes = {}, highlight }) {
  const tokFile = path.join(userData, 'cs2-token.txt')
  let token
  try { token = fs.readFileSync(tokFile, 'utf8').trim() } catch { token = crypto.randomBytes(12).toString('hex'); try { fs.writeFileSync(tokFile, token) } catch { /* ok */ } }
  const status = { installed: false, paths: [], error: null, listening: false, lastData: null }

  async function install() {
    try {
      const dirs = await findCfgDirs()
      if (!dirs.length) { status.error = 'CS2 não encontrado neste PC'; status.installed = false; return status }
      const cfg = `"Vubby"\n{\n  "uri" "http://127.0.0.1:${PORT}/cs2"\n  "timeout" "5.0"\n  "buffer" "0.1"\n  "throttle" "0.5"\n  "heartbeat" "30.0"\n  "auth" { "token" "${token}" }\n  "data"\n  {\n    "provider" "1"\n    "map" "1"\n    "round" "1"\n    "player_id" "1"\n    "player_state" "1"\n    "player_match_stats" "1"\n  }\n}\n`
      for (const d of dirs) { const f = path.join(d, 'gamestate_integration_vubby.cfg'); if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== cfg) fs.writeFileSync(f, cfg) }
      status.installed = true; status.paths = dirs; status.error = null
    } catch (e) { status.error = 'Não deu para instalar: ' + e.message }
    return status
  }

  // ---------- acompanhamento da partida ----------
  let m = null // partida atual
  let liveKey = ''
  const reset = (map, mode) => ({ key: map + '|' + mode, map, mode, start: Date.now(), rounds: {}, myTeam: null, stats: null, posted: false, curRound: 0 })

  function handle(gs) {
    status.lastData = Date.now()
    const map = gs.map
    if (!map) { if (liveKey) { liveKey = ''; send('cs-live', null) }; return }
    const mode = map.mode || ''
    if (!m || m.key !== map.name + '|' + mode || (map.phase === 'warmup' && m.posted)) m = reset(map.name, mode)
    const me = gs.provider?.steamid
    const p = gs.player
    const round = (map.round || 0) + (map.phase === 'live' && gs.round?.phase !== 'over' ? 1 : 0)
    if (p && me && p.steamid === me) {
      if (p.team) m.myTeam = p.team
      if (p.match_stats) m.stats = p.match_stats
      const st = p.state || {}
      if (round > 0 && map.phase !== 'warmup') {
        const r = m.rounds[round] || { k: 0, hs: 0 }
        const k = st.round_kills || 0
        // jogada boa: 3+ abates no mesmo round vira clipe (triple, quadra, ACE)
        // cada abate fica marcado no tempo (para os efeitos do clipe caírem no segundo certo)
        if (highlight) for (let i = r.k; i < k; i++) highlight({ gameKey: 'cs2', kill: true })
        if (k > r.k && k >= 3 && highlight) highlight({ gameKey: 'cs2', score: k, label: `${{ 3: 'Triple kill', 4: 'Quadra kill' }[k] || 'ACE'} · round ${round}` })
        r.k = Math.max(r.k, k); r.hs = Math.max(r.hs, st.round_killhs || 0)
        m.rounds[round] = r
      }
    }
    const ct = map.team_ct?.score ?? 0, t = map.team_t?.score ?? 0
    const my = m.myTeam === 'T' ? t : ct, opp = m.myTeam === 'T' ? ct : t
    const live = { map: prettyMap(map.name), mode: MODES[mode] || mode, my, opp, phase: map.phase }
    const key = JSON.stringify(live)
    if (key !== liveKey) { liveKey = key; send('cs-live', live) }

    if (map.phase === 'gameover' && !m.posted && m.stats) {
      m.posted = true
      const s = m.stats
      const hs = Object.values(m.rounds).reduce((n, r) => n + r.hs, 0)
      const best = Object.entries(m.rounds).filter(([, r]) => r.k >= 3).sort((a, b) => b[1].k - a[1].k || a[0] - b[0]).slice(0, 3).map(([r, x]) => ({ r: +r, k: x.k }))
      send('match-summary', {
        game: 'cs2', map: prettyMap(map.name), mapId: map.name, mode: MODES[mode] || mode,
        my, opp, result: my > opp ? 'win' : my < opp ? 'loss' : 'draw',
        k: s.kills || 0, d: s.deaths || 0, a: s.assists || 0, mvps: s.mvps || 0, score: s.score || 0,
        hs, hsPct: s.kills ? Math.round((hs / s.kills) * 100) : 0, best, rounds: ct + t,
        min: Math.max(1, Math.round((Date.now() - m.start) / 60000)), at: new Date().toISOString(),
      })
    }
  }

  const server = http.createServer((req, res) => {
    if (req.method !== 'POST') { res.writeHead(404); return res.end() }
    let body = ''
    req.on('data', (c) => { body += c; if (body.length > 2e6) req.destroy() })
    req.on('end', () => {
      res.writeHead(200); res.end()
      try { const gs = JSON.parse(body); if (gs?.auth?.token !== token) return; const r = routes[(req.url || '').split('?')[0]]; if (r) r(gs); else handle(gs) } catch { /* ignora */ }
    })
  })
  server.on('error', (e) => { status.error = 'Porta ocupada: ' + e.code })
  server.listen(PORT, '127.0.0.1', () => { status.listening = true })
  install()
  return { status: () => status, install, token, port: PORT }
}
