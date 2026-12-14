import { useEffect, useState } from 'react'

// Configurações do usuário (ficam salvas neste computador)
export const DEFAULTS = {
  // Aparência
  theme: 'lavanda',
  layout: 'novo',      // novo | classico
  accent: '',          // vazio = cor do tema
  bubbleOut: '',       // vazio = cor do tema
  wallpaperStyle: 'textura', // textura | liso | degrade | estrelas | imagem
  wallpaperImage: '',
  compact: false,
  msgStyle: 'auto',
  showMembers: true,
  lfgAlerts: true,
  hotkeys: {}, hotkeyLabels: {}, clips: true, clipsAuto: true, clipsQuality: 'media',          // { mute: 'Ctrl+Shift+M', deafen: ..., leave: ..., show: ... }    // auto (lista nos servidores, balões nas conversas) | lista | balao
  fontSize: 15,
  wallpaper: true,
  animations: true,
  // Desempenho
  autoloadMedia: true,
  animatedStickers: true,
  // Voz e vídeo
  noiseSuppression: true,
  echoCancellation: true,
  autoGain: true,
  voiceQuality: 'alta', // normal (32k) · alta (64k) · maxima (128k)
  cameraQuality: '720p',
  screenQuality: '1080p30',
  // Notificações
  sounds: true,
  soundsOff: {},     // sons desligados um por um: { join: true, leave: true … }
  desktopNotif: true,
  nudgeShake: true,
  soundPack: 'vubby',
  customSounds: {},   // { message: url, nudge: url } (Premium)
  // Privacidade
  readReceipts: true,
  sendTyping: true,
  // Atividade
  showGame: true,
  showMusic: true,
  matchSummary: true,  // resumo das partidas de CS2 (VUBBY+)
  matchChannel: '',    // também postar neste canal
  musicText: '',
  customGames: {},
}

// ---------- Temas ----------
export const THEMES = {
  lavanda: { name: 'Lavanda', dark: false, v: { bg0: '#e9e1ff', bg1: '#f6f2ff', bg2: '#ffffff', bg3: '#efe8ff', bg4: '#e0d4ff', line: '#e6dcff', text: '#2a1f4d', muted: '#6b5fa0', faint: '#9d93c7', accent: '#7C4DFF', mint: '#0d9488', 'bubble-in': '#ffffff', 'bubble-out': '#e4d7ff', 'out-text': '#2a1f4d', wall: '#f7f3ff' } },
  vubby: { name: 'Vubby Noite', dark: true, v: { bg0: '#070b1c', bg1: '#0B1026', bg2: '#111735', bg3: '#1b2248', bg4: '#262e5c', line: '#1f2750', text: '#eef0ff', muted: '#a3a9d1', faint: '#6b7299', accent: '#7C4DFF', mint: '#5EEAD4', 'bubble-in': '#1b2248', 'bubble-out': '#7C4DFF', 'out-text': '#ffffff', wall: '#0a0f24' } },
  meia: { name: 'Meia-noite', dark: true, v: { bg0: '#000000', bg1: '#050505', bg2: '#0b0b0b', bg3: '#171717', bg4: '#242424', line: '#1d1d1d', text: '#f2f2f2', muted: '#9c9c9c', faint: '#666666', accent: '#7C4DFF', mint: '#5EEAD4', 'bubble-in': '#1a1a1a', 'bubble-out': '#5b3bd6', 'out-text': '#ffffff', wall: '#000000' } },
  cinza: { name: 'Cinza clássico', dark: true, v: { bg0: '#1e1f22', bg1: '#2b2d31', bg2: '#313338', bg3: '#383a40', bg4: '#45474e', line: '#26282c', text: '#dbdee1', muted: '#b5bac1', faint: '#80848e', accent: '#5865F2', mint: '#23a55a', 'bubble-in': '#383a40', 'bubble-out': '#5865F2', 'out-text': '#ffffff', wall: '#313338' } },
  msn: { name: 'Retrô 2009', dark: false, v: { bg0: '#d6e4f5', bg1: '#e8f0fa', bg2: '#ffffff', bg3: '#e1ebf7', bg4: '#c9d9ee', line: '#c3d4ea', text: '#1b2a41', muted: '#4d6280', faint: '#7d8fa8', accent: '#2f7fd8', mint: '#3cb043', 'bubble-in': '#ffffff', 'bubble-out': '#cfe5ff', 'out-text': '#13304f', wall: '#eef4fb' } },
  claro: { name: 'Claro', dark: false, v: { bg0: '#e6e8f0', bg1: '#f3f4f9', bg2: '#ffffff', bg3: '#eceef6', bg4: '#dcdfec', line: '#dde0ea', text: '#1c1f2e', muted: '#5b6178', faint: '#8b90a5', accent: '#7C4DFF', mint: '#0f9f8a', 'bubble-in': '#eef0f7', 'bubble-out': '#7C4DFF', 'out-text': '#ffffff', wall: '#f6f7fb' } },
  neon: { name: 'Neon', dark: true, v: { bg0: '#07010f', bg1: '#0e0320', bg2: '#140629', bg3: '#220c40', bg4: '#311456', line: '#26104a', text: '#f5ecff', muted: '#b9a4dd', faint: '#7a64a3', accent: '#ff2fd8', mint: '#00f0ff', 'bubble-in': '#220c40', 'bubble-out': '#c21aa8', 'out-text': '#ffffff', wall: '#0b0219' } },
  menta: { name: 'Menta', dark: true, v: { bg0: '#03100f', bg1: '#061a19', bg2: '#0a2523', bg3: '#113532', bg4: '#184541', line: '#123230', text: '#e8fffb', muted: '#9ccfc7', faint: '#5f8f88', accent: '#2dd4bf', mint: '#5EEAD4', 'bubble-in': '#113532', 'bubble-out': '#0f766e', 'out-text': '#ffffff', wall: '#041513' } },
  rosa: { name: 'Rosa', dark: true, v: { bg0: '#12060d', bg1: '#1c0a15', bg2: '#25101d', bg3: '#36182b', bg4: '#47213a', line: '#331627', text: '#ffeef7', muted: '#d8a9c3', faint: '#946a83', accent: '#F9A8D4', mint: '#5EEAD4', 'bubble-in': '#36182b', 'bubble-out': '#be3a82', 'out-text': '#ffffff', wall: '#170811' } },
  floresta: { name: 'Floresta', dark: true, v: { bg0: '#070d07', bg1: '#0d160c', bg2: '#132012', bg3: '#1d2e1b', bg4: '#283d25', line: '#1a2a18', text: '#ecf7e8', muted: '#a7c2a0', faint: '#6c8566', accent: '#84cc16', mint: '#5EEAD4', 'bubble-in': '#1d2e1b', 'bubble-out': '#4d7c0f', 'out-text': '#ffffff', wall: '#0a120a' } },
  furacao: { name: 'Rubro-negro', dark: true, v: { bg0: '#080808', bg1: '#111111', bg2: '#171717', bg3: '#242424', bg4: '#333333', line: '#222222', text: '#f5f5f5', muted: '#b3b3b3', faint: '#777777', accent: '#e11d2a', mint: '#f87171', 'bubble-in': '#242424', 'bubble-out': '#b5121b', 'out-text': '#ffffff', wall: '#0c0c0c' } },
}
function hexToRgb(h) { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
function shade(h, f) { const [r, g, b] = hexToRgb(h).map((c) => Math.round(f > 0 ? c + (255 - c) * f : c * (1 + f))); return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('') }
export function applyTheme(s = view) {
  const t = THEMES[s.theme] || THEMES.vubby
  const v = { ...t.v }
  if (s.accent) v.accent = s.accent
  if (s.bubbleOut) { v['bubble-out'] = s.bubbleOut; const [r, g, b] = hexToRgb(s.bubbleOut); v['out-text'] = (r * 0.299 + g * 0.587 + b * 0.114) > 170 ? '#111827' : '#ffffff' }
  v.accent2 = shade(v.accent, 0.25)
  v.grad = `linear-gradient(135deg, ${v.accent} 0%, ${v.accent2} 100%)`
  v['accent-soft'] = v.accent + '44'
  v['out-meta'] = v['out-text'] === '#ffffff' ? '#ffffffa6' : '#00000080'
  v['in-meta'] = t.dark ? '#ffffff80' : '#00000066'
  v['wall-img'] = s.wallpaperImage ? `url("${s.wallpaperImage}")` : 'none'
  const root = document.documentElement
  Object.entries(v).forEach(([k, val]) => root.style.setProperty('--' + k, val))
  root.dataset.theme = t.dark ? 'dark' : 'light'
  root.style.colorScheme = t.dark ? 'dark' : 'light'
}

export const LIGHT_MODE = {
  wallpaper: false, animations: false, animatedStickers: false, autoloadMedia: false,
  cameraQuality: '360p', screenQuality: '720p30',
}

const KEY = 'giemtalk.settings'
let current = (() => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { ...DEFAULTS } }
})()
const subs = new Set()

// ---------- Premium ----------
// Sem Premium: visual padrão do Vubby, sem tremer a janela, sem mostrar o jogo e compartilhamento até 30 fps.
// As escolhas ficam guardadas e voltam sozinhas quando o Premium é ativado.
export const PREMIUM_KEYS = ['theme', 'accent', 'bubbleOut', 'wallpaperStyle', 'wallpaperImage', 'nudgeShake', 'showGame', 'showMusic', 'musicText', 'matchSummary', 'soundPack', 'customSounds']
let premium = false
export const hasPremium = () => premium
function effective(s) {
  if (premium) return s
  const e = { ...s }
  PREMIUM_KEYS.forEach((k) => { e[k] = DEFAULTS[k] })
  e.nudgeShake = false; e.showGame = false; e.showMusic = false; e.matchSummary = false; e.clips = false
  e.screenQuality = '720p30' // sem VUBBY+: tela em 720p 30fps
  return e
}
let view = effective(current)
const publish = () => { view = effective(current); subs.forEach((fn) => fn(view)); applyTheme(view) }
export function setPremium(on) { if (premium === !!on) return; premium = !!on; publish() }

export const getSettings = () => view
export const getRawSettings = () => current
export function setSettings(patch) {
  current = { ...current, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* sem armazenamento */ }
  publish()
}
export function resetSettings() { setSettings({ ...DEFAULTS }) }
export function useSettings() {
  const [s, set] = useState(view)
  useEffect(() => { subs.add(set); return () => subs.delete(set) }, [])
  return s
}
export const isLightMode = (s) => Object.entries(LIGHT_MODE).every(([k, v]) => s[k] === v)

try { applyTheme(view) } catch { /* fora do navegador */ }
