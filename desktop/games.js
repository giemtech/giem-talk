// Outros jogos: detecção automática de qualquer jogo da Steam, resumo do Dota 2 (integração oficial)
// e do League of Legends (dados oficiais que o próprio jogo mostra no PC durante a partida).
const http = require('http')
const https = require('https')
const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')

// ---------- Steam ----------
const reg = (key, val) => new Promise((res) => {
  if (process.platform !== 'win32') return res(null)
  execFile('reg', ['query', key, '/v', val], { windowsHide: true }, (err, out) => {
    const m = !err && out.match(new RegExp(val + '\\s+REG_\\w+\\s+(.+)'))
    res(m ? m[1].trim() : null)
  })
})
let libsCache = null
async function steamLibs() {
  if (libsCache) return libsCache
  const root = ((await reg('HKCU\\Software\\Valve\\Steam', 'SteamPath')) || 'C:\\Program Files (x86)\\Steam').replace(/\//g, '\\')
  const libs = new Set([root])
  try {
    const vdf = fs.readFileSync(path.join(root, 'steamapps', 'libraryfolders.vdf'), 'utf8')
    for (const m of vdf.matchAll(/"path"\s+"([^"]+)"/g)) libs.add(m[1].replace(/\\\\/g, '\\'))
  } catch { /* sem arquivo */ }
  libsCache = [...libs]
  return libsCache
}
const nameCache = {}
async function steamAppName(id) {
  if (nameCache[id]) return nameCache[id]
  for (const lib of await steamLibs()) {
    try {
      const acf = fs.readFileSync(path.join(lib, 'steamapps', `appmanifest_${id}.acf`), 'utf8')
      const m = acf.match(/"name"\s+"([^"]+)"/)
      if (m) return (nameCache[id] = m[1])
    } catch { /* não está nesta biblioteca */ }
  }
  return null
}
const NOT_GAMES = new Set([228980, 250820, 1070560, 1391110, 1493710]) // ferramentas da Steam (redistribuíveis, SteamVR, runtimes)
async function steamRunning() {
  const v = await reg('HKCU\\Software\\Valve\\Steam', 'RunningAppID')
  const id = v ? parseInt(v, 16) || parseInt(v, 10) : 0
  if (!id || NOT_GAMES.has(id)) return null
  const name = await steamAppName(id)
  return name ? { id, name } : null
}

// ---------- Dota 2 ----------
const HEROES = { antimage: 'Anti-Mage', nevermore: 'Shadow Fiend', zuus: 'Zeus', furion: "Nature's Prophet", obsidian_destroyer: 'Outworld Destroyer', wisp: 'Io',
  skeleton_king: 'Wraith King', magnataur: 'Magnus', rattletrap: 'Clockwerk', windrunner: 'Windranger', queenofpain: 'Queen of Pain', shredder: 'Timbersaw',
  treant: 'Treant Protector', doom_bringer: 'Doom', life_stealer: 'Lifestealer', necrolyte: 'Necrophos', abyssal_underlord: 'Underlord', centaur: 'Centaur Warrunner',
  vengefulspirit: 'Vengeful Spirit', keeper_of_the_light: 'Keeper of the Light', drow_ranger: 'Drow Ranger', crystal_maiden: 'Crystal Maiden', sand_king: 'Sand King' }
const hero = (n = '') => { const k = n.replace(/^npc_dota_hero_/, ''); return HEROES[k] || k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) }
const DOTA_MODES = { DOTA_GAMEMODE_ALL_PICK: 'All Pick', DOTA_GAMEMODE_AP: 'All Pick', DOTA_GAMEMODE_TURBO: 'Turbo', DOTA_GAMEMODE_CM: "Captain's Mode", DOTA_GAMEMODE_AR: 'All Random', DOTA_GAMEMODE_SD: 'Single Draft', DOTA_GAMEMODE_RD: 'Random Draft' }
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.abs(s % 60)).padStart(2, '0')}`

function startDota({ token, port, send, setLive, highlight }) {
  let m = null
  async function install() {
    for (const lib of await steamLibs()) {
      const dir = path.join(lib, 'steamapps', 'common', 'dota 2 beta', 'game', 'dota', 'cfg')
      if (!fs.existsSync(dir)) continue
      const gdir = path.join(dir, 'gamestate_integration'); fs.mkdirSync(gdir, { recursive: true })
      const cfg = `"Vubby"\n{\n  "uri" "http://127.0.0.1:${port}/dota"\n  "timeout" "5.0"\n  "buffer" "0.5"\n  "throttle" "1.0"\n  "heartbeat" "30.0"\n  "auth" { "token" "${token}" }\n  "data"\n  {\n    "provider" "1"\n    "map" "1"\n    "player" "1"\n    "hero" "1"\n  }\n}\n`
      const f = path.join(gdir, 'gamestate_integration_vubby.cfg')
      try { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== cfg) fs.writeFileSync(f, cfg) } catch { /* sem permissão */ }
    }
  }
  function handle(gs) {
    const map = gs.map, p = gs.player, h = gs.hero
    if (!map || !p) { setLive('dota2', null); return }
    if (!m || m.id !== map.matchid) m = { id: map.matchid, posted: false, kills: p.kills || 0, times: [] }
    // multi-kill: 3+ abates em até 18 segundos vira clipe
    if ((p.kills || 0) > m.kills) {
      const now = Date.now()
      for (let i = m.kills; i < p.kills; i++) { m.times.push(now); highlight?.({ gameKey: 'dota2', kill: true }) }
      m.kills = p.kills
      m.times = m.times.filter((t) => now - t <= 18000)
      const n = m.times.length
      if (n >= 3 && highlight) highlight({ gameKey: 'dota2', score: n, label: { 3: 'Triple kill', 4: 'Ultra kill' }[n] || 'Rampage!' })
    }
    const my = p.team_name === 'dire' ? map.dire_score : map.radiant_score, opp = p.team_name === 'dire' ? map.radiant_score : map.dire_score
    const heroName = h?.name ? hero(h.name) : ''
    setLive('dota2', `${heroName ? heroName + ' · ' : ''}${my ?? 0} x ${opp ?? 0}`)
    if (map.game_state === 'DOTA_GAMERULES_STATE_POST_GAME' && !m.posted) {
      m.posted = true
      const won = map.win_team && map.win_team === p.team_name
      send('match-summary', {
        game: 'dota2', map: heroName || 'Dota 2', mode: DOTA_MODES[map.game_mode] || 'Partida', my: my || 0, opp: opp || 0,
        result: map.win_team === 'none' || !map.win_team ? 'draw' : won ? 'win' : 'loss',
        k: p.kills || 0, d: p.deaths || 0, a: p.assists || 0, lh: p.last_hits || 0, dn: p.denies || 0, gpm: p.gpm || 0, xpm: p.xpm || 0,
        level: h?.level || 0, dur: clock(Math.max(0, map.clock_time || 0)), at: new Date().toISOString(),
      })
    }
  }
  install()
  return { handle, install }
}

// ---------- League of Legends ----------
const LOL_MODES = { CLASSIC: 'Clássico', ARAM: 'ARAM', URF: 'URF', ARURF: 'URF', CHERRY: 'Arena', NEXUSBLITZ: 'Nexus Blitz', ONEFORALL: 'Um por Todos' }
function startLol({ send, setLive, isRunning, highlight }) {
  let last = null, posted = null, timer = null, lastEvent = -1
  const get = () => new Promise((res) => {
    const req = https.get({ host: '127.0.0.1', port: 2999, path: '/liveclientdata/allgamedata', rejectUnauthorized: false, timeout: 3000 }, (r) => {
      let b = ''; r.on('data', (c) => { b += c }); r.on('end', () => { try { res(JSON.parse(b)) } catch { res(null) } })
    })
    req.on('error', () => res(null)); req.on('timeout', () => { req.destroy(); res(null) })
  })
  async function tick() {
    if (!isRunning()) { posted = null; lastEvent = -1; if (last) { last = null; setLive('lol', null) } return }
    const d = await get(); if (!d?.activePlayer) return
    last = d
    const me = d.activePlayer.riotId || d.activePlayer.summonerName
    const pl = (d.allPlayers || []).find((x) => (x.riotId || x.summonerName) === me) || {}
    const team = pl.team
    const kills = (t) => (d.allPlayers || []).filter((x) => x.team === t).reduce((n, x) => n + (x.scores?.kills || 0), 0)
    const my = kills(team), opp = kills(team === 'ORDER' ? 'CHAOS' : 'ORDER')
    setLive('lol', `${pl.championName || 'LoL'} · ${my} x ${opp}`)
    // multi-kill e ace do próprio jogador viram clipe
    const evs = d.events?.Events || []
    const myNames = [me, d.activePlayer.summonerName, d.activePlayer.riotIdGameName, (me || '').split('#')[0]].filter(Boolean)
    if (lastEvent < 0) lastEvent = evs.length ? evs[evs.length - 1].EventID : 0 // não pega eventos antigos ao abrir no meio da partida
    for (const e of evs) {
      if (e.EventID <= lastEvent) continue
      lastEvent = e.EventID
      if (!highlight) continue
      // abate do jogador: marca o horário real (o evento chega até 3 s atrasado; a hora vem do relógio do jogo)
      if (e.EventName === 'ChampionKill' && myNames.includes(e.KillerName)) {
        const late = Math.max(0, ((d.gameData?.gameTime || e.EventTime) - e.EventTime) * 1000)
        highlight({ gameKey: 'lol', kill: true, at: Date.now() - late })
      }
      if (e.EventName === 'Multikill' && myNames.includes(e.KillerName) && e.KillStreak >= 3) highlight({ gameKey: 'lol', score: e.KillStreak, label: { 3: 'Triple kill', 4: 'Quadra kill' }[e.KillStreak] || 'PENTAKILL!' })
      if (e.EventName === 'Ace' && myNames.includes(e.Acer)) highlight({ gameKey: 'lol', score: 3, label: 'Ace' })
    }
    const end = (d.events?.Events || []).find((e) => e.EventName === 'GameEnd')
    const gid = (d.gameData?.gameTime ? '' : '') + me + (pl.championName || '')
    if (end && posted !== gid + d.events.Events.length) {
      posted = gid + d.events.Events.length
      const s = pl.scores || {}, t = d.gameData?.gameTime || 0
      send('match-summary', {
        game: 'lol', map: pl.championName || 'League of Legends', mode: LOL_MODES[d.gameData?.gameMode] || d.gameData?.gameMode || 'Partida',
        my, opp, result: end.Result === 'Win' ? 'win' : end.Result === 'Lose' ? 'loss' : 'draw',
        k: s.kills || 0, d: s.deaths || 0, a: s.assists || 0, cs: s.creepScore || 0, csMin: t ? +((s.creepScore || 0) / (t / 60)).toFixed(1) : 0,
        vision: Math.round(s.wardScore || 0), level: pl.level || 0, dur: clock(Math.round(t)), at: new Date().toISOString(),
      })
    }
  }
  timer = setInterval(tick, 3000)
  return { stop: () => clearInterval(timer) }
}

module.exports = { steamRunning, startDota, startLol }
