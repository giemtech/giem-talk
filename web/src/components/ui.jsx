import { useEffect, useState } from 'react'
import { LOCAL_EMOJI_LIST } from '../lib/localEmoji'
import { avatarSrc, STATUS, isPremium, steamCover, since, frameOf, badgeOf, WINKS } from '../lib/core'

// Emoji em desenho vetorial (fica liso em qualquer tamanho). Sem internet, usa o do sistema.
const LOCAL_EMOJI = new Set(LOCAL_EMOJI_LIST)
export const emojiCode = (e) => {
  const cps = [...e].map((c) => c.codePointAt(0).toString(16))
  return (e.includes('\u200d') ? cps : cps.filter((c) => c !== 'fe0f')).join('-')
}
export const emojiUrl = (e) => {
  const c = emojiCode(e)
  return LOCAL_EMOJI.has(c) ? `./emoji/${c}.svg` : `https://cdn.jsdelivr.net/npm/@twemoji/svg@15.0.0/${c}.svg`
}
export function Emoji({ e, className = '' }) {
  const [bad, setBad] = useState(false)
  if (bad) return <span className={'emj-txt ' + className}>{e}</span>
  return <img className={'emj ' + className} src={emojiUrl(e)} alt={e} draggable={false} onError={() => setBad(true)} />
}
const EMOJI_RE = /(\p{Regional_Indicator}{2}|[#*0-9]\ufe0f?\u20e3|\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})*(?:\u200d\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})*)*)/u
export const emojify = (text) => text.split(new RegExp(EMOJI_RE.source, 'gu')).map((part, i) => (i % 2 ? <Emoji key={i} e={part} /> : part))

export function Avatar({ p, size = 40, status, onClick, frame }) {
  const st = status && STATUS[status]
  const fr = frame !== undefined ? frame : frameOf(p)
  return (
    <div className={'avatar' + (fr ? ' fr fr-' + fr : '')} style={{ width: size, height: size, '--fw': Math.max(2, Math.round(size * 0.07)) + 'px', '--fs': Math.round(size * 0.42) + 'px' }} onClick={onClick}>
      <img src={avatarSrc(p)} alt="" style={{ width: size, height: size }} />
      {st && <span className="status-dot" style={{ background: st.color, width: size * 0.32, height: size * 0.32 }} />}
    </div>
  )
}

// Vubby animado (vira imagem parada se as animações estiverem desligadas)
export function MascotVideo({ className = '', style }) {
  const still = document.querySelector('.app.no-anim')
  return still ? <img className={'mascot-video ' + className} src="./brand/vubby-anim.jpg" alt="" style={style} />
    : <video className={'mascot-video ' + className} src="./brand/vubby-anim.webm" poster="./brand/vubby-anim.jpg" autoPlay loop muted playsInline style={style} />
}

export function Badges({ p }) {
  return <>{p?.is_bot && <span className="bot-tag">BOT</span>}{isPremium(p) && <span className="plus-tag" title="Vubby+ (Premium)">VUBBY+</span>}{badgeOf(p) && <span className="badge-emj" title="Emblema"><Emoji e={badgeOf(p)} /></span>}</>
}

export function GameIcon({ game, size = 16 }) {
  if (game?.kind === 'music') return <span className="music-ico" style={{ fontSize: size * 0.9 }}>♫</span>
  if (game?.icon) return <img className="game-ico" src={game.icon} alt="" style={{ width: size, height: size }} />
  return <span style={{ fontSize: size * 0.9 }}>🎮</span>
}

export function GameLine({ game, short }) {
  if (!game) return null
  if (game.kind === 'music') return <span className="game-line music-line"><i className="music-ico">♫</i> {short ? '' : 'Ouvindo '}<b>{game.name}</b></span>
  const nm = game.detail ? game.name.replace(/^Counter-Strike 2$/i, 'CS2') : game.name
  // placar primeiro (nunca fica cortado), depois mapa/herói
  const sc = game.detail?.match(/(\d+)\s*x\s*(\d+)/)
  const rest = sc ? game.detail.replace(sc[0], '').replace(/^\s*·\s*|\s*·\s*$/g, '').replace(/\s*·\s*·\s*/g, ' · ') : game.detail
  return <span className="game-line"><GameIcon game={game} size={14} /> {short ? '' : 'Jogando '}<b>{nm}</b>{sc && <span className="game-score">{sc[1]} x {sc[2]}</span>}{rest && <span className="game-detail"> · {rest}</span>}</span>
}

export function GameCard({ game }) {
  if (!game) return null
  if (game.kind === 'music') return (
    <div className="game-card music">
      <div className="field-label">OUVINDO AGORA</div>
      <div className="gc-row"><div className="gc-ico music-disc">♫</div><div><b>{game.name}</b>{game.since && <span>{since(game.since)}</span>}</div></div>
    </div>
  )
  return (
    <div className="game-card">
      <div className="field-label">JOGANDO</div>
      <div className="gc-row">
        {game.steam ? <img src={steamCover(game.steam)} alt="" /> : game.icon ? <img className="gc-exe" src={game.icon} alt="" /> : <div className="gc-ico">🎮</div>}
        <div><b>{game.name}</b>{game.detail && <span className="gc-detail">{game.detail}</span>}{game.since && <span>{since(game.since)}</span>}</div>
      </div>
    </div>
  )
}

// Cartão de resumo da partida (CS2)
const MAP_COLORS = { mirage: ['#c58a3c', '#6b3f1d'], inferno: ['#d4552b', '#5a1a0c'], dust2: ['#d9b26b', '#7a5523'], nuke: ['#3aa3c9', '#123a52'], ancient: ['#3c9a6b', '#123d2a'], anubis: ['#d6a640', '#4a3410'], vertigo: ['#6aa0d8', '#1d3554'], overpass: ['#7fae56', '#2b4219'], train: ['#8a8f99', '#2e3138'], train2: ['#8a8f99', '#2e3138'] }
const GAME_LABEL = { cs2: 'CS2', dota2: 'DOTA 2', lol: 'LOL' }
export function MatchCard({ m, who, onShare }) {
  const g = m.game || 'cs2'
  const [c1, c2] = g === 'dota2' ? ['#b0291b', '#3a0a06'] : g === 'lol' ? ['#1d6fa5', '#0a1f33'] : MAP_COLORS[(m.mapId || '').replace(/^de_/, '')] || ['#7C4DFF', '#35006F']
  const kd = m.d ? (m.k / m.d).toFixed(2) : m.k.toFixed(2)
  const kda = m.d ? ((m.k + m.a) / m.d).toFixed(2) : (m.k + m.a).toFixed(2)
  const res = { win: ['VITÓRIA', 'win'], loss: ['DERROTA', 'loss'], draw: ['EMPATE', 'draw'] }[m.result] || ['FIM', 'draw']
  const stats = g === 'dota2'
    ? [[`${m.k}/${m.d}/${m.a}`, 'A / M / Assist.'], [kda, 'KDA'], [`${m.lh}/${m.dn}`, 'LH / Deny'], [m.gpm, 'GPM'], [m.xpm, 'XPM']]
    : g === 'lol'
      ? [[`${m.k}/${m.d}/${m.a}`, 'A / M / Assist.'], [kda, 'KDA'], [m.cs, 'Farm (CS)'], [m.csMin, 'CS/min'], [m.vision, 'Visão']]
      : [[`${m.k}/${m.d}/${m.a}`, 'A / M / Assist.'], [kd, 'K/D'], [m.hsPct + '%', 'Headshot'], [m.mvps, 'MVPs'], [m.score, 'Pontos']]
  const foot = g === 'cs2' ? `${m.rounds} rounds · ${m.min} min` : `Nível ${m.level} · ${m.dur}`
  return (
    <div className={'match-card mc-' + g}>
      <div className="mc-top" style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}>
        <div className="mc-map"><span>{GAME_LABEL[g]} · {m.mode}</span><b>{m.map}</b>{who && <em>{who}</em>}</div>
        <div className="mc-score"><span className={'mc-res ' + res[1]}>{res[0]}</span><b>{m.my} <i>:</i> {m.opp}</b>{g !== 'cs2' && <small>abates do time</small>}</div>
      </div>
      <div className="mc-stats">{stats.map(([v, l]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}</div>
      {m.best?.length > 0 && <div className="mc-best">{m.best.map((b) => <span key={b.r}>🔥 {b.k} abates no round {b.r}</span>)}</div>}
      <div className="mc-foot"><span>{foot}</span>{onShare && <button className="btn primary small" onClick={onShare}>↗ Compartilhar</button>}</div>
    </div>
  )
}

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')}>
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}>✕</button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

export const Icon = {
  addFriend: <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.6" /><path d="M2.5 20c.8-3.6 3.4-5.6 6.5-5.6s5.7 2 6.5 5.6" /><path d="M19 8v6M16 11h6" /></svg>,
  search: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>,
  server: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="3" y="4" width="18" height="7" rx="2.5" /><rect x="3" y="13" width="18" height="7" rx="2.5" /><circle cx="7.5" cy="7.5" r="1" fill="currentColor" /><circle cx="7.5" cy="16.5" r="1" fill="currentColor" /></svg>,
  more: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>,
  hash: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M10.9 3l-.7 4h4l.7-4h2l-.7 4H20v2h-3.2l-.7 4H19v2h-3.2l-.7 4h-2l.7-4h-4l-.7 4h-2l.7-4H5v-2h3.2l.7-4H6V7h3.2l.7-4h2zm-.4 6l-.7 4h4l.7-4h-4z"/></svg>,
  speaker: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M11 5L6 9H3v6h3l5 4V5zm4.5 3.5a5 5 0 010 7l-1.4-1.4a3 3 0 000-4.2l1.4-1.4zm2.8-2.8a9 9 0 010 12.6l-1.4-1.4a7 7 0 000-9.8l1.4-1.4z"/></svg>,
  plus: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>,
  chat: <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h16v12H7l-3 3V4zm4 5v2h8V9H8z"/></svg>,
  phone: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11 11 0 003.5.56 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.2.2 2.4.56 3.5a1 1 0 01-.25 1z"/></svg>,
  video: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 6h12a1 1 0 011 1v3.5l4-3v9l-4-3V17a1 1 0 01-1 1H3a1 1 0 01-1-1V7a1 1 0 011-1z"/></svg>,
  gear: <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19.4 13a7.6 7.6 0 000-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 00-1.7-1L15 3h-4l-.4 2.7a7.4 7.4 0 00-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 000 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 001.7 1L11 21h4l.4-2.7a7.4 7.4 0 001.7-1l2.5 1 2-3.5L19.4 13zM13 15.5a3.5 3.5 0 110-7 3.5 3.5 0 010 7z"/></svg>,
  attach: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z"/></svg>,
  smile: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 110 20 10 10 0 010-20zm-3.5 7a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm7 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM7 14a5 5 0 0010 0H7z"/></svg>,
  sticker: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h16v9l-7 7H4V4zm9 15v-4a2 2 0 012-2h4"/></svg>,
  bell: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 22a2 2 0 002-2h-4a2 2 0 002 2zm6-6V11a6 6 0 00-5-5.9V4a1 1 0 00-2 0v1.1A6 6 0 006 11v5l-2 2v1h16v-1l-2-2z"/></svg>,
  users: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M9 11a4 4 0 100-8 4 4 0 000 8zm7 0a3 3 0 100-6 3 3 0 000 6zM2 20a7 7 0 0114 0H2zm14 0a8.9 8.9 0 00-2.3-6A5 5 0 0122 19v1h-6z"/></svg>,
  clip: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 6.5v10a4.5 4.5 0 01-9 0V5a3 3 0 016 0v10.5a1.5 1.5 0 01-3 0V6.5H9v9a3 3 0 006 0V5a4.5 4.5 0 00-9 0v11.5a6 6 0 0012 0v-10h-1.5z"/></svg>,
  send: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4L21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>,
  zap: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>,
  leave: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M21 15.5c-1.6-1.2-4.6-2.5-9-2.5s-7.4 1.3-9 2.5l2 3 3.5-1.5V14a19 19 0 017 0v3l3.5 1.5 2-3z"/></svg>,
}

// ---------- Animações em tela cheia ----------
export const playWink = (id) => window.dispatchEvent(new CustomEvent('vubby-wink', { detail: id }))
export const askPremium = () => window.dispatchEvent(new Event('vubby-premium'))
export function WinkOverlay() {
  const [w, setW] = useState(null)
  useEffect(() => {
    let t
    const h = (e) => {
      const def = WINKS.find((x) => x[0] === e.detail); if (!def) return
      clearTimeout(t); setW({ def, key: Date.now() }); t = setTimeout(() => setW(null), 3600)
    }
    window.addEventListener('vubby-wink', h); return () => { window.removeEventListener('vubby-wink', h); clearTimeout(t) }
  }, [])
  if (!w) return null
  const [id, , emo, parts, style] = w.def
  const n = style === 'burst' ? 26 : 34
  const ps = Array.from({ length: n }, (_, i) => {
    const e = parts[i % parts.length]
    const ang = (i / n) * Math.PI * 2
    const st = style === 'burst'
      ? { '--dx': Math.cos(ang) * (35 + Math.random() * 25) + 'vw', '--dy': Math.sin(ang) * (30 + Math.random() * 25) + 'vh', animationDelay: Math.random() * 0.25 + 's' }
      : { left: Math.random() * 100 + '%', animationDelay: Math.random() * 1.4 + 's', animationDuration: 1.6 + Math.random() * 1.2 + 's', '--sz': 28 + Math.random() * 34 + 'px', '--rot': (Math.random() * 120 - 60) + 'deg' }
    return <span key={i} className={'wk-p ' + style} style={st}><Emoji e={e} /></span>
  })
  return (
    <div className={'wink-overlay wk-' + id + ' wk-' + style} key={w.key} onClick={() => setW(null)}>
      {style === 'flash' && <div className="wk-flash" />}
      {ps}
      <div className="wk-main"><Emoji e={emo} /></div>
    </div>
  )
}
