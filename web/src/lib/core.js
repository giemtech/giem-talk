import { createClient } from '@supabase/supabase-js'
import { createAvatar } from '@dicebear/core'
import * as styles from '@dicebear/collection'
import { getSettings } from './settings'

export const APP_NAME = 'Vubby'

// ---------- Configuração (chaves do Supabase e do LiveKit) ----------
const KEY = 'giemtalk.config'
export function getConfig() {
  const baked = {
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
    supabaseKey: import.meta.env.VITE_SUPABASE_KEY,
    livekitUrl: import.meta.env.VITE_LIVEKIT_URL,
  }
  if (baked.supabaseUrl && baked.supabaseKey) return baked
  try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null }
}
export function saveConfig(c) { localStorage.setItem(KEY, JSON.stringify(c)) }
export function clearConfig() { localStorage.removeItem(KEY) }
export const encodeSetup = (c) => btoa(unescape(encodeURIComponent(JSON.stringify(c))))
export function decodeSetup(code) {
  const c = JSON.parse(decodeURIComponent(escape(atob(code.trim()))))
  if (!c.supabaseUrl || !c.supabaseKey) throw new Error('Código inválido')
  return c
}

// "Manter conectado": guarda a sessão no computador (localStorage) ou só até fechar o programa (sessionStorage)
export const REMEMBER_KEY = 'giemtalk.remember'
export const LAST_EMAIL_KEY = 'giemtalk.lastEmail'
export const getRemember = () => { try { return localStorage.getItem(REMEMBER_KEY) !== '0' } catch { return true } }
export const setRemember = (v) => { try { localStorage.setItem(REMEMBER_KEY, v ? '1' : '0') } catch { /* */ } }
const authStorage = {
  getItem: (k) => { try { return (getRemember() ? localStorage : sessionStorage).getItem(k) ?? sessionStorage.getItem(k) ?? localStorage.getItem(k) } catch { return null } },
  setItem: (k, v) => { try { if (getRemember()) { localStorage.setItem(k, v); sessionStorage.removeItem(k) } else { sessionStorage.setItem(k, v); localStorage.removeItem(k) } } catch { /* */ } },
  removeItem: (k) => { try { localStorage.removeItem(k); sessionStorage.removeItem(k) } catch { /* */ } },
}

let _sb = null
export function sb() {
  if (!_sb) {
    const c = getConfig()
    _sb = createClient(c.supabaseUrl, c.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, storage: authStorage } })
  }
  return _sb
}

// ---------- Avatares ----------
export const AVATAR_STYLES = [
  ['adventurer', 'Aventureiro'], ['avataaars', 'Clássico'], ['bigSmile', 'Sorrisão'],
  ['funEmoji', 'Emoji'], ['bottts', 'Robô'], ['pixelArt', 'Pixel'], ['lorelei', 'Lorelei'],
  ['micah', 'Micah'], ['notionists', 'Rabisco'], ['thumbs', 'Joinha'], ['croodles', 'Doodle'], ['toonHead', 'Toon'],
]
const cache = new Map()
export function avatarSrc(profile) {
  const v = profile?.avatar_url
  if (v && !v.startsWith('dice:')) return v
  const [, style, seed] = v ? v.split(':') : [null, 'adventurer', profile?.username || profile?.id || 'x']
  const k = style + ':' + seed
  if (!cache.has(k)) {
    const s = styles[style] || styles.adventurer
    cache.set(k, createAvatar(s, { seed, backgroundColor: ['b6e3f4', 'c0aede', 'd1d4f9', 'ffd5dc', 'ffdfbf'] }).toDataUri())
  }
  return cache.get(k)
}

// ---------- Status ----------
export const STATUS = {
  online: { label: 'Disponível', color: '#22c55e' },
  ausente: { label: 'Ausente', color: '#f59e0b' },
  ocupado: { label: 'Ocupado', color: '#ef4444' },
  invisivel: { label: 'Invisível', color: '#80848e' },
  offline: { label: 'Offline', color: '#80848e' },
}
export const displayName = (p) => p?.display_name || p?.username || 'usuário'
export const isPremium = (p) => !!(p?.premium_forever || (p?.premium_until && new Date(p.premium_until) > new Date()))
// ---------- Visual Premium do perfil ----------
export const FRAMES = [
  ['', 'Nenhuma'], ['vubby', 'Vubby'], ['rgb', 'RGB gamer'], ['neon', 'Neon'], ['ouro', 'Ouro'],
  ['fogo', 'Fogo'], ['gelo', 'Gelo'], ['rosa', 'Rosa'], ['coroa', 'Coroa 👑'], ['estrelas', 'Estrelas ✨'],
]
export const NAME_FX = [['', 'Normal'], ['arco', 'Arco-íris'], ['neon', 'Neon'], ['ouro', 'Dourado'], ['fogo', 'Fogo'], ['vubby', 'Vubby']]
// Capas prontas (Premium). Guardadas como banner_url = "preset:<id>"
export const COVERS = [
  ['galaxia', 'Galáxia', 'radial-gradient(circle at 20% 30%, #ffffff55 0 1px, transparent 2px) 0 0/40px 40px, radial-gradient(circle at 70% 60%, #ffffff44 0 1px, transparent 2px) 0 0/55px 55px, radial-gradient(ellipse at 30% 120%, #7C4DFF, transparent 60%), radial-gradient(ellipse at 90% -20%, #F9A8D4aa, transparent 55%), #0B1026'],
  ['aurora', 'Aurora', 'linear-gradient(120deg, #0f2027, #5EEAD4, #7C4DFF, #F9A8D4, #0f2027)', 'cv-move 10s ease infinite', '300% 300%'],
  ['por-do-sol', 'Pôr do sol', 'linear-gradient(180deg, #ff7e5f 0%, #feb47b 45%, #7b2ff7 100%)'],
  ['neon', 'Cidade neon', 'linear-gradient(0deg, #ff00cc22 2px, transparent 2px) 0 0/100% 18px, linear-gradient(90deg, #00e5ff33 2px, transparent 2px) 0 0/28px 100%, linear-gradient(180deg, #12002b, #3a0ca3 60%, #f72585)'],
  ['fogo', 'Fogo', 'linear-gradient(0deg, #ff1744, #ff9100, #ffd000, #ff3d00)', 'cv-move 4s ease infinite', '100% 300%'],
  ['oceano', 'Oceano', 'radial-gradient(ellipse at 50% 140%, #5EEAD4, transparent 60%), linear-gradient(180deg, #0b3d91, #062456)'],
  ['furacao', 'Rubro-negro', 'repeating-linear-gradient(135deg, #c8102e 0 22px, #111 22px 44px)'],
  ['floresta', 'Floresta', 'radial-gradient(circle at 80% 20%, #fff7 0 6%, transparent 7%), linear-gradient(180deg, #a8e063, #1e5631)'],
  ['vubby', 'Vubby', 'radial-gradient(circle at 15% 50%, #5EEAD4aa, transparent 40%), radial-gradient(circle at 85% 40%, #F9A8D4aa, transparent 40%), linear-gradient(135deg, #7C4DFF, #35006F)'],
  ['pixel', 'Pixel', 'conic-gradient(#7C4DFF 25%, #5b3bd6 0 50%, #7C4DFF 0 75%, #5b3bd6 0) 0 0/24px 24px'],
  ['ondas', 'Ondas', 'radial-gradient(circle at 50% 120%, transparent 30%, #ffffff22 31% 33%, transparent 34%) 0 0/60px 30px, linear-gradient(135deg, #2193b0, #6dd5ed)'],
  ['ouro', 'Ouro', 'linear-gradient(110deg, #b8860b, #fff3b0, #c9971c, #fff3b0, #b8860b)', 'cv-move 6s linear infinite', '300% 100%'],
]
export const BADGES = ['🎮', '🔥', '⚡', '👑', '💀', '🎧', '🏆', '🐐', '⭐', '💜', '🌪️', '🍕', '🦁', '🚀', '🎯', '😎']
export const CARD_THEMES = [
  ['', 'Padrão', null], ['meianoite', 'Meia-noite', 'linear-gradient(180deg, #1b1f3b, #0b0d1a)'], ['roxo', 'Roxo', 'linear-gradient(180deg, #3b1d7a, #1a0b3d)'],
  ['menta', 'Menta', 'linear-gradient(180deg, #0f4c45, #082a26)'], ['rosa', 'Rosa', 'linear-gradient(180deg, #6b2148, #2e0c20)'],
  ['sangue', 'Rubro', 'linear-gradient(180deg, #6d0f1c, #1e0408)'], ['oceano', 'Oceano', 'linear-gradient(180deg, #0b3d91, #061a3d)'], ['ouro', 'Dourado', 'linear-gradient(180deg, #5c4310, #1f1605)'],
]
export const badgeOf = (p) => (isPremium(p) && p?.profile_badge) || ''
export const cardThemeOf = (p) => (isPremium(p) && CARD_THEMES.find(([k]) => k && k === p?.card_theme)?.[2]) || null
export const FREE_STICKERS = 12
export const uploadLimitMB = (p) => (isPremium(p) ? 25 : 10)
export const frameOf = (p) => (isPremium(p) && p?.avatar_frame) || ''
export const nameFx = (p) => (isPremium(p) && p?.name_effect ? 'nfx nfx-' + p.name_effect : undefined)
export const coverStyle = (url, color = '#7C4DFF') => {
  if (url?.startsWith('preset:')) {
    const c = COVERS.find(([k]) => k === url.slice(7))
    if (c) return { background: c[2], ...(c[3] ? { animation: c[3], backgroundSize: c[4] } : {}) }
  }
  return url ? { background: `center/cover no-repeat url("${url}"), ${color}` } : { background: color }
}
export const bannerOf = (p) => (isPremium(p) && p?.banner_url ? coverStyle(p.banner_url, p.banner_color || '#7C4DFF') : { background: p?.banner_color || '#7C4DFF' })
export const steamCover = (id) => `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg`
export function since(ms) {
  const m = Math.max(0, Math.floor((Date.now() - ms) / 60000))
  return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`
}

// ---------- Upload de imagens e arquivos ----------
export async function compressImage(file, max = 1600, quality = 0.82, keepGif = true) {
  if (!file.type.startsWith('image/') || (file.type === 'image/gif' && keepGif)) return file
  const img = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  const type = file.type === 'image/png' ? 'image/webp' : 'image/jpeg'
  const blob = await new Promise((r) => c.toBlob(r, type, quality))
  return new File([blob], file.name.replace(/\.\w+$/, type === 'image/webp' ? '.webp' : '.jpg'), { type })
}
export async function uploadFile(userId, file, max, opts = {}) {
  const f = await compressImage(file, max, 0.82, opts.keepGif !== false)
  const lim = opts.limitMB || 10
  if (f.size > lim * 1024 * 1024) throw new Error(`Arquivo maior que ${lim} MB` + (lim < 25 ? ' (com o Premium o limite é 25 MB)' : ''))
  const path = `${userId}/${Date.now()}-${f.name.replace(/[^\w.-]/g, '_')}`
  const { error } = await sb().storage.from('anexos').upload(path, f, { contentType: f.type })
  if (error) throw error
  return { url: sb().storage.from('anexos').getPublicUrl(path).data.publicUrl, type: f.type, name: file.name }
}

// ---------- Sons (gerados, sem arquivos) ----------
let actx
function tone(freqs, dur = 0.12, type = 'sine', gap = 0.09, vol = 0.15) {
  if (!getSettings().sounds) return
  try {
    actx = actx || new AudioContext()
    freqs.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain()
      o.type = type; o.frequency.value = f
      const t = actx.currentTime + i * gap
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur)
    })
  } catch { /* sem áudio */ }
}
// Pacotes de sons (Premium escolhe; o padrão é o "vubby")
export const SOUND_PACKS = {
  vubby: { name: 'Vubby (padrão)', message: [[880, 1320], 0.18], nudge: [[180, 140, 180, 140, 180, 140], 0.1, 'square', 0.07, 0.08], join: [[523, 784], 0.15], leave: [[784, 523], 0.15], wink: [[660, 880, 1100, 1320], 0.12, 'triangle', 0.07] },
  classico: { name: 'Clássico', message: [[1046, 784, 1318], 0.14, 'sine', 0.08, 0.13], nudge: [[300, 260, 300, 260, 300], 0.09, 'sawtooth', 0.06, 0.06], join: [[659, 880, 1046], 0.16, 'sine', 0.1], leave: [[880, 659], 0.16], wink: [[784, 988, 1175, 1568], 0.12, 'sine', 0.08] },
  suave: { name: 'Suave', message: [[660, 990], 0.35, 'sine', 0.16, 0.08], nudge: [[220, 196, 220], 0.25, 'sine', 0.2, 0.12], join: [[440, 660], 0.3, 'sine', 0.15, 0.1], leave: [[660, 440], 0.3, 'sine', 0.15, 0.1], wink: [[523, 659, 784], 0.3, 'sine', 0.14, 0.1] },
  gamer: { name: 'Gamer', message: [[1200, 1600], 0.08, 'square', 0.06, 0.07], nudge: [[90, 70, 90, 70, 90, 70], 0.12, 'sawtooth', 0.08, 0.1], join: [[400, 800, 1200], 0.08, 'square', 0.06, 0.07], leave: [[1200, 600], 0.1, 'square', 0.07, 0.07], wink: [[800, 1200, 1600, 2000], 0.07, 'square', 0.05, 0.06] },
  bit8: { name: '8-bit', message: [[988, 1319], 0.09, 'square', 0.09, 0.09], nudge: [[131, 165, 131, 165, 131], 0.08, 'square', 0.08, 0.09], join: [[523, 659, 784, 1047], 0.07, 'square', 0.07, 0.08], leave: [[1047, 784, 523], 0.07, 'square', 0.07, 0.08], wink: [[1319, 1568, 2093], 0.08, 'square', 0.08, 0.08] },
}
const customAudio = {}
function play(event) {
  const s = getSettings()
  if (!s.sounds || s.soundsOff?.[event]) return
  const url = s.customSounds?.[event]
  if (url) {
    try { const a = customAudio[url] || (customAudio[url] = new Audio(url)); a.currentTime = 0; a.volume = 0.8; a.play().catch(() => {}); return } catch { /* cai no som normal */ }
  }
  const pack = SOUND_PACKS[s.soundPack] || SOUND_PACKS.vubby
  const [freqs, ...rest] = pack[event] || SOUND_PACKS.vubby[event]
  tone(freqs, ...rest)
}
export const playPack = (pack, event = 'message') => { const [f, ...r] = (SOUND_PACKS[pack] || SOUND_PACKS.vubby)[event]; tone(f, ...r) }
export const sounds = {
  message: () => play('message'),
  nudge: () => play('nudge'),
  join: () => play('join'),
  leave: () => play('leave'),
  wink: () => play('wink'),
}

// ---------- Emoticons e figurinhas ----------
export const SHORTCUTS = { ':)': '🙂', ':-)': '🙂', ':D': '😃', ';)': '😉', ':(': '🙁', ':P': '😛', ':p': '😛', ':O': '😮', '<3': '❤️', '(y)': '👍', '(n)': '👎', ':*': '😘', "8)": '😎', ':@': '😠', ":'(": '😢' }
export function applyShortcuts(text) {
  return text.replace(/(^|\s)(:-\)|:\)|:D|;\)|:\(|:P|:p|:O|<3|\(y\)|\(n\)|:\*|8\)|:@|:'\()(?=\s|$)/g, (_, s, k) => s + SHORTCUTS[k])
}
export const EMOJIS = '😀😃😄😁😆😅🤣😂🙂😉😊😇🥰😍🤩😘😋😛😜🤪😎🤓🧐🤔🤨😐😑😶🙄😏😴🤤😪😮😯😲😳🥺😢😭😤😠😡🤬🤯😱😨😰🥶🥵🤢🤮🤧😷🤠🥳🤡👻💀👽🤖💩😺😹😻🙈🙉🙊💋❤️🧡💛💚💙💜🖤🤍💔❣️💕💯💥💫💦💨🔥✨⭐🌟🎉🎊🎁🏆🥇⚽🏀🏈🎮🕹️🎧🎵🍕🍔🍟🌭🍿🍺🍻☕🥤👍👎👊✊🤛🤜👏🙌🙏🤝💪👀🫡🫶🤙✌️🤞👋'
  .match(/\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*/gu)
export const STICKER_PACK = ['😂', '🤣', '😍', '😎', '🥳', '😭', '😡', '🤯', '🥶', '😱', '🤡', '💀', '👍', '👏', '🙏', '🔥', '❤️', '💯', '🎮', '🏆', '🍕', '🍺', '😴', '🤔', '🫡', '👀', '💩', '🤖']
// formato das mensagens especiais
export const SPECIAL = {
  sticker: (src) => `[[sticker:${src}]]`,
  nudge: '[[nudge]]',
  call: '[[call]]',
  wink: (id) => `[[wink:${id}]]`,
  game: (g) => `[[game:${g}]]`,              // começa um jogo (ex.: velha)
  move: (gid, cell) => `[[move:${gid}:${cell}]]`, // jogada (fica escondida na conversa)
  match: (o) => `[[match:${JSON.stringify(o)}]]`, // resumo de partida
}
// Animações em tela cheia  [id, nome, emoji principal, partículas, estilo]
// Mural "Procurando time"
export const LFG_GAMES = [
  ['cs2', 'CS2', 'Counter-Strike 2', '#f59e0b', [['premier', 'Premier'], ['competitivo', 'Competitivo'], ['wingman', 'Wingman'], ['gamersclub', 'Gamers Club'], ['faceit', 'FACEIT'], ['casual', 'Casual']]],
  ['lol', 'LoL', 'League of Legends', '#0ea5e9', [['lol_solo', 'Ranqueada Solo/Duo'], ['lol_flex', 'Ranqueada Flex'], ['lol_normal', 'Normal'], ['lol_aram', 'ARAM']]],
  ['dota2', 'Dota 2', 'Dota 2', '#dc2626', [['dota_rank', 'Ranqueada'], ['dota_normal', 'Normal'], ['dota_turbo', 'Turbo']]],
]
export const LFG_MODES = LFG_GAMES.flatMap((g) => g[4])
const PREMIER = [['Cinza', '#9ca3af'], ['Azul-claro', '#7dd3fc'], ['Azul', '#3b82f6'], ['Roxo', '#a855f7'], ['Rosa', '#ec4899'], ['Vermelho', '#ef4444'], ['Amarelo', '#facc15']]
const COMP = [['Prata', '#b8c2cc'], ['Ouro', '#f5c542'], ['AK', '#60a5fa'], ['Xerife', '#38bdf8'], ['Águia', '#a78bfa'], ['Supremo', '#f472b6'], ['Global', '#facc15']]
const lvl = (n, cor) => Array.from({ length: n }, (_, i) => [`Nível ${i + 1}`, cor(i / (n - 1))])
const ramp = (t) => (t < 0.2 ? '#22c55e' : t < 0.45 ? '#a3e635' : t < 0.65 ? '#facc15' : t < 0.85 ? '#f97316' : '#ef4444')
// FACEIT: as cores das insígnias de nível (1 cinza, 2–3 verde, 4–7 amarelo, 8–9 laranja, 10 vermelho)
const FACEIT = Array.from({ length: 10 }, (_, i) => [`Nível ${i + 1}`, i === 0 ? '#c8c8c8' : i < 3 ? '#1ce400' : i < 7 ? '#ffc800' : i < 9 ? '#ff6309' : '#fe1f00'])
// Gamers Club: níveis 1 a 21 (21 = os melhores do ranking)
const GC = lvl(21, ramp)
const LOL = [['Ferro', '#78716c'], ['Bronze', '#b45309'], ['Prata', '#94a3b8'], ['Ouro', '#eab308'], ['Platina', '#14b8a6'], ['Esmeralda', '#10b981'], ['Diamante', '#60a5fa'], ['Mestre', '#a855f7'], ['Grão-Mestre', '#ef4444'], ['Desafiante', '#facc15']]
const DOTA = [['Arauto', '#94a3b8'], ['Guardião', '#a3e635'], ['Cruzado', '#22c55e'], ['Arconte', '#38bdf8'], ['Lenda', '#6366f1'], ['Ancestral', '#a855f7'], ['Divino', '#f472b6'], ['Imortal', '#facc15']]
export const lfgRanks = (mode) => ({ premier: PREMIER, competitivo: COMP, wingman: COMP, faceit: FACEIT, gamersclub: GC, lol_solo: LOL, lol_flex: LOL, dota_rank: DOTA }[mode] || [])
export const lfgGame = (g) => LFG_GAMES.find((x) => x[0] === g) || LFG_GAMES[0]
export const lfgWhen = (p) => (!p.when_at ? 'Agora' : new Date(p.when_at).toDateString() === new Date().toDateString() ? 'Hoje ' + new Date(p.when_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : new Date(p.when_at).toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }))
export const lfgTitle = (p) => { const r = lfgRanks(p.mode); const m = LFG_MODES.find((x) => x[0] === p.mode)?.[1]; const g = lfgGame(p.game)[1]; return `${g} ${m}` + (r.length ? ` · ${r[p.rank_min]?.[0]}${p.rank_max !== p.rank_min ? ' a ' + r[p.rank_max]?.[0] : ''}` : '') }

// Atalhos de teclado
export const HOTKEY_ACTIONS = [
  ['mute', '🎙️ Ligar / desligar o microfone'],
  ['deafen', '🎧 Ligar / desligar fone e microfone'],
  ['leave', '📴 Sair da sala de voz'],
  ['show', '🪟 Mostrar / esconder o Vubby'],
  ['clip', '🎬 Salvar clipe (últimos ~30 segundos)'],
]
// loose = programa de PC novo, que escuta o teclado sem roubar a tecla: aceita qualquer tecla sozinha
export function keyToAccel(e, loose = false) {
  const mods = []
  if (e.ctrlKey) mods.push('Ctrl'); if (e.altKey) mods.push('Alt'); if (e.shiftKey) mods.push('Shift'); if (e.metaKey) mods.push('Super')
  const c = e.code || ''
  let k = null
  if (/^Key[A-Z]$/.test(c)) k = c.slice(3)
  else if (/^Digit\d$/.test(c)) k = c.slice(5)
  else if (/^F([1-9]|1\d|2[0-4])$/.test(c)) k = c
  else if (/^Numpad\d$/.test(c)) k = 'num' + c.slice(6)
  else k = { Space: 'Space', Tab: 'Tab', Enter: 'Enter', Backquote: '`', IntlBackslash: 'IntlBackslash', IntlRo: 'IntlRo', IntlYen: 'IntlYen', NumpadComma: 'numcomma', NumpadEnter: 'numenter', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
    Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    Pause: 'Pause', ScrollLock: 'Scrolllock', CapsLock: 'Capslock', NumLock: 'Numlock', PrintScreen: 'PrintScreen',
    NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv', NumpadDecimal: 'numdec',
    MediaPlayPause: 'MediaPlayPause', MediaTrackNext: 'MediaNextTrack', MediaTrackPrevious: 'MediaPreviousTrack', MediaStop: 'MediaStop',
    AudioVolumeMute: 'VolumeMute', AudioVolumeUp: 'VolumeUp', AudioVolumeDown: 'VolumeDown' }[c] || null
  if (!k) return null
  // sem modificador: no programa novo vale qualquer tecla; senão só F1–F24 e teclas que quase ninguém usa no jogo
  if (!mods.length && !loose && !/^(F\d+|Insert|Pause|Scrolllock|Capslock|Numlock|PrintScreen|Home|End|PageUp|PageDown|num.*|Media.*|Volume.*)$/.test(k)) return null
  return [...mods, k].join('+')
}
// botões do mouse (meio e laterais) — só no programa de PC novo
export function mouseToAccel(e) {
  const b = { 1: 'Mouse3', 3: 'Mouse4', 4: 'Mouse5' }[e.button]
  if (!b) return null
  const mods = []
  if (e.ctrlKey) mods.push('Ctrl'); if (e.altKey) mods.push('Alt'); if (e.shiftKey) mods.push('Shift'); if (e.metaKey) mods.push('Super')
  return [...mods, b].join('+')
}
const KEY_LABEL = { Mouse3: 'Botão do meio do mouse', Mouse4: 'Mouse lateral 1', Mouse5: 'Mouse lateral 2', Capslock: 'Caps Lock', Numlock: 'Num Lock', Scrolllock: 'Scroll Lock', PrintScreen: 'Print Screen',
  numadd: 'Num +', numsub: 'Num -', nummult: 'Num *', numdiv: 'Num /', numdec: 'Num ,', numcomma: 'Num .', numenter: 'Num Enter', IntlRo: '/ ?', IntlBackslash: '\\ |', MediaPlayPause: 'Play/Pause', MediaNextTrack: 'Próxima faixa', MediaPreviousTrack: 'Faixa anterior', MediaStop: 'Parar',
  VolumeMute: 'Mudo (teclado)', VolumeUp: 'Volume +', VolumeDown: 'Volume -', Space: 'Espaço', Up: '↑', Down: '↓', Left: '←', Right: '→', Super: 'Win' }
// label = a letra que aparece no teclado da pessoa (ex.: "Ç", "~", "]"), guardada ao gravar o atalho
export const accelLabel = (a, label) => (a || '').split('+').map((p, i, arr) => (i === arr.length - 1 && label && !/^Mouse|^F\d|^num|^Media|^Volume/.test(p) ? label : KEY_LABEL[p] || p.replace(/^num(\d)$/, 'Num $1'))).join(' + ')
export const keyLabelOf = (e) => (e.key && e.key.length === 1 && e.key !== ' ' ? e.key.toUpperCase() : e.key === 'Dead' ? ({ Quote: '~', BracketLeft: '´' }[e.code] || null) : null)

export const WINKS = [
  ['beijo', 'Beijo', '😘', ['💋', '❤️', '😘'], 'rise'],
  ['risada', 'Risada', '😂', ['😂', '🤣'], 'fall'],
  ['explosao', 'Explosão', '💥', ['💥', '✨', '🔥'], 'burst'],
  ['fogo', 'Fogo', '🔥', ['🔥'], 'rise'],
  ['dinheiro', 'Dinheiro', '🤑', ['💸', '💵', '💰'], 'fall'],
  ['festa', 'Festa', '🥳', ['🎉', '🎊', '✨'], 'fall'],
  ['coracao', 'Coração', '❤️', ['💖', '💕', '❤️'], 'rise'],
  ['raio', 'Raio', '⚡', ['⚡'], 'flash'],
  ['palmas', 'Palmas', '👏', ['👏', '🙌'], 'fall'],
  ['coco', 'Cocô', '💩', ['💩'], 'fall'],
  ['gg', 'GG', '🏆', ['🏆', '🥇', '⭐'], 'burst'],
  ['bomba', 'Bomba', '💣', ['💥', '💨'], 'burst'],
]
export function parseSpecial(content) {
  if (!content) return null
  const m = content.match(/^\[\[(sticker|nudge|call|wink|game|move|match)(?::(.+))?\]\]$/s)
  return m ? { kind: m[1], value: m[2] } : null
}

export function timeLabel(iso) {
  const d = new Date(iso), now = new Date()
  const hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === now.toDateString()) return 'Hoje às ' + hm
  const y = new Date(now); y.setDate(now.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return 'Ontem às ' + hm
  return d.toLocaleDateString('pt-BR') + ' ' + hm
}
export const isElectron = () => !!window.giem
