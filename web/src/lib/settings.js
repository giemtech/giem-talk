import { useEffect, useState } from 'react'

// Configurações do usuário (ficam salvas neste computador)
export const DEFAULTS = {
  // Aparência
  compact: false,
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
  cameraQuality: '720p',
  screenQuality: '1080p30',
  // Notificações
  sounds: true,
  desktopNotif: true,
  nudgeShake: true,
  // Privacidade
  readReceipts: true,
  sendTyping: true,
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

export const getSettings = () => current
export function setSettings(patch) {
  current = { ...current, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* sem armazenamento */ }
  subs.forEach((fn) => fn(current))
}
export function resetSettings() { setSettings({ ...DEFAULTS }) }
export function useSettings() {
  const [s, set] = useState(current)
  useEffect(() => { subs.add(set); return () => subs.delete(set) }, [])
  return s
}
export const isLightMode = (s) => Object.entries(LIGHT_MODE).every(([k, v]) => s[k] === v)
