import { useEffect, useState } from 'react'
import { Modal } from './ui'
import { sb, uploadFile, uploadLimitMB, isPremium } from '../lib/core'

// Clipes de jogadas: os vídeos ficam no computador da pessoa (pasta Vídeos/Vubby Clipes).
// Dentro do Vubby eles tocam pelo endereço vubbyclip://c/<id>, que o programa de PC entrega.
export const clipsAvailable = () => !!window.giem?.clipsList
export const clipSrc = (id) => `vubbyclip://c/${id}`
const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB')
const when = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

// Envia o clipe para uma conversa ou canal (sobe o vídeo e manda como anexo)
export async function shareClip(clip, target, me) {
  const r = await window.giem.clipRead(clip.id)
  if (!r) throw new Error('O clipe não está mais no computador.')
  const limit = isPremium(me) ? 50 : uploadLimitMB(me) // clipes do VUBBY+ podem ter até 50 MB
  if (r.bytes.length > limit * 1048576) throw new Error(`O clipe tem ${fmtSize(r.bytes.length)} e o limite de envio é ${limit} MB.`)
  const file = new File([r.bytes], r.name, { type: r.mime })
  const up = await uploadFile(me.id, file, 0, { limitMB: limit })
  const { error } = await sb().from('messages').insert({ [target.kind]: target.id, author_id: me.id, content: `🎬 ${clip.label}`, attachment_url: up.url, attachment_type: r.mime, attachment_name: r.name })
  if (error) throw error
}

function ShareMenu({ clip, me, targets, onClose }) {
  const [busy, setBusy] = useState(null), [err, setErr] = useState(''), [ok, setOk] = useState(null)
  const go = async (t) => {
    setBusy(t.id); setErr('')
    try { await shareClip(clip, t, me); setOk(t.label); setTimeout(onClose, 1200) } catch (e) { setErr(e.message) } finally { setBusy(null) }
  }
  return (
    <Modal title={`Compartilhar “${clip.label}”`} onClose={onClose}>
      {ok ? <div className="ok">✅ Enviado para {ok}!</div> : <>
        <div className="share-list">{targets.map((t) => (
          <button key={t.kind + t.id} disabled={!!busy} onClick={() => go(t)}><b>{t.label}</b>{t.sub && <span>{t.sub}</span>}{busy === t.id && <em>Enviando…</em>}</button>
        ))}</div>
        {err && <div className="error">{err}</div>}
      </>}
    </Modal>
  )
}

// Um clipe com o vídeo e os botões (guardar, apagar, compartilhar)
export function ClipCard({ clip, me, targets, onChange, onAdd, compact }) {
  const [share, setShare] = useState(false), [fx, setFx] = useState(null), [fxErr, setFxErr] = useState('')
  useEffect(() => {
    if (fx === null) return
    const h = (e) => setFx(e.detail)
    window.addEventListener('vubby-fx-' + clip.id, h); return () => window.removeEventListener('vubby-fx-' + clip.id, h)
  }, [fx === null])
  if (clip.gone) return <div className={'clip-card gone' + (compact ? ' compact' : '')}><span>🗑️ {clip.label} — apagado</span></div>
  const keep = async () => { await window.giem.clipKeep(clip.id); onChange?.({ ...clip, kept: true }) }
  const del = async () => { if (!confirm(`Apagar o clipe “${clip.label}”?`)) return; await window.giem.clipDelete(clip.id); onChange?.({ ...clip, gone: true }) }
  const epic = async () => {
    if (!window.giem.clipFx) return setFxErr('Baixe o programa novo do Vubby para usar os efeitos.')
    setFxErr(''); setFx(0)
    const part = clip.label.split('·').slice(1).join('·').trim()
    const r = await (window.__vubbyFx || window.giem.clipFx)(clip.id, { sub: [part, clip.gameName, '@' + me.username].filter(Boolean).join(' · '), user: me.username })
    setFx(null)
    if (r?.error) setFxErr(r.error); else if (r?.clip) { onAdd?.(r.clip); if (!clip.kept) keep() }
  }
  return (
    <div className={'clip-card' + (compact ? ' compact' : '') + (clip.kept ? ' kept' : '') + (clip.fx ? ' fx' : '')}>
      <video src={clipSrc(clip.id)} controls preload="metadata" />
      <div className="clip-info"><b>🎬 {clip.label}</b><span>{[clip.gameName, clip.dur ? clip.dur + 's' : null, clip.size ? fmtSize(clip.size) : null, clip.at ? when(clip.at) : null].filter(Boolean).join(' · ')}</span></div>
      {fx !== null && <div className="fx-progress"><div style={{ width: Math.round((fx || 0) * 100) + '%' }} /><span>✨ Aplicando efeitos… {Math.round((fx || 0) * 100)}% (leva o tempo do vídeo)</span></div>}
      {fxErr && <div className="error small">{fxErr}</div>}
      <div className="clip-actions">
        {clip.kept ? <span className="clip-kept">⭐ Guardado</span> : <button className="btn small primary" onClick={keep}>⭐ Guardar</button>}
        {!clip.fx && <button className="btn small fx-btn" disabled={fx !== null} onClick={epic}>✨ Deixar épico</button>}
        <button className="btn small ghost" onClick={() => setShare(true)}>📤 Compartilhar</button>
        <button className="btn small ghost" title="Mostrar na pasta" onClick={() => window.giem.clipsFolder(clip.id)}>📁</button>
        <button className="btn small ghost" title="Apagar" onClick={del}>🗑️</button>
      </div>
      {share && <ShareMenu clip={clip} me={me} targets={targets} onClose={() => setShare(false)} />}
    </div>
  )
}

// progresso dos efeitos (vem do programa) → avisa o cartão do clipe certo
if (typeof window !== 'undefined' && window.giem?.onClipFx) {
  let cur = null
  window.giem.onClipFx((d) => { if (cur) window.dispatchEvent(new CustomEvent('vubby-fx-' + cur, { detail: d.p })) })
  const orig = window.giem.clipFx
  window.__vubbyFx = (id, opts) => { cur = id; return orig(id, opts).finally(() => { cur = null }) }
}

// Clipes que vieram junto com o resumo da partida (mensagem do bot)
export function MatchClips({ clips, me, targets }) {
  const [state, setState] = useState(null)
  useEffect(() => {
    if (!clipsAvailable()) return
    window.giem.clipsList().then((all) => {
      const by = Object.fromEntries(all.map((c) => [c.id, c]))
      setState(clips.map((c) => by[c.id] || { ...c, gone: true }))
    })
  }, [clips.map((c) => c.id).join()])
  if (!clipsAvailable()) return <div className="match-clips"><p className="muted small">🎬 {clips.length} {clips.length === 1 ? 'jogada gravada' : 'jogadas gravadas'} no seu computador. Abra pelo programa de PC para assistir.</p></div>
  if (!state) return null
  const pending = state.filter((c) => !c.kept && !c.gone).length
  return (
    <div className="match-clips">
      <div className="mclips-head"><b>🎬 Suas melhores jogadas</b><span>{pending ? 'Escolha quais quer guardar. As que não guardar somem em 7 dias.' : 'Tudo escolhido!'}</span></div>
      {state.map((c, i) => <ClipCard key={c.id} clip={c} me={me} targets={targets} compact onChange={(n) => setState((l) => l.map((x, j) => (j === i ? n : x)))}
        onAdd={(n) => setState((l) => [...l.slice(0, i + 1), n, ...l.slice(i + 1)])} />)}
    </div>
  )
}

// Galeria "Meus clipes"
export function ClipsGallery({ me, targets, onClose }) {
  const [list, setList] = useState(null), [tab, setTab] = useState('todos'), [msg, setMsg] = useState('')
  const load = () => window.giem.clipsList().then(setList)
  useEffect(() => { load(); window.addEventListener('vubby-clip', load); return () => window.removeEventListener('vubby-clip', load) }, [])
  const saveNow = async () => { setMsg(''); const c = await window.giem.clipSave(); if (!c) setMsg('A gravação começa sozinha quando um jogo estiver aberto.'); else load() }
  const shown = (list || []).filter((c) => tab === 'todos' || (tab === 'guardados' ? c.kept : !c.kept))
  return (
    <Modal title="🎬 Meus clipes" onClose={onClose} wide>
      {!isPremium(me) ? <p className="muted">Os clipes de jogadas são do VUBBY+.</p> : <>
        <div className="clips-top">
          <div className="seg"><button className={tab === 'todos' ? 'on' : ''} onClick={() => setTab('todos')}>Todos</button>
            <button className={tab === 'novos' ? 'on' : ''} onClick={() => setTab('novos')}>Para escolher</button>
            <button className={tab === 'guardados' ? 'on' : ''} onClick={() => setTab('guardados')}>Guardados</button></div>
          <button className="btn small ghost" onClick={saveNow}>⏺️ Salvar agora</button>
          <button className="btn small ghost" onClick={() => window.giem.clipsFolder()}>📁 Abrir pasta</button>
        </div>
        {msg && <p className="muted small">{msg}</p>}
        {list === null ? <div className="loader small" /> : !shown.length
          ? <p className="muted">Nenhum clipe ainda. Jogue com o Vubby aberto: as jogadas boas (3 ou mais abates) são gravadas sozinhas, ou use o atalho “Salvar clipe”.</p>
          : <div className="clips-grid">{shown.map((c) => <ClipCard key={c.id} clip={c} me={me} targets={targets} onChange={(n) => setList((l) => (n.gone ? l.filter((x) => x.id !== n.id) : l.map((x) => (x.id === n.id ? n : x))))} onAdd={(n) => setList((l) => [n, ...l])} />)}</div>}
        <p className="muted small">Os vídeos ficam no seu computador, na pasta Vídeos → Vubby Clipes. Jogadas não guardadas são apagadas depois de 7 dias.</p>
      </>}
    </Modal>
  )
}
