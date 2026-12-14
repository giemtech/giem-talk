import { useEffect, useState } from 'react'
import { Avatar, Modal, Badges, GameCard, Emoji } from './ui'
import { PremiumInfo } from './Settings'
import {
  sb, uploadFile, AVATAR_STYLES, avatarSrc, STATUS, displayName, encodeSetup, getConfig, clearConfig, isElectron,
  nameFx, bannerOf, FRAMES, NAME_FX, isPremium, COVERS, BADGES, CARD_THEMES, coverStyle, cardThemeOf,
} from '../lib/core'

const NAME_COLORS = ['', '#7C4DFF', '#5EEAD4', '#F9A8D4', '#c084fc', '#60a5fa', '#22d3ee', '#4ade80', '#facc15', '#fb923c', '#f87171']
const BANNERS = ['#7C4DFF', '#5EEAD4', '#F9A8D4', '#35006F', '#1e3a8a', '#065f46', '#7c2d12', '#111827', '#be185d', '#0e7490']

// ---------- Editar perfil ----------
export function ProfileEditor({ me, onClose, onSaved, demo }) {
  const [f, setF] = useState({
    display_name: me.display_name || '', status_message: me.status_message || '', bio: me.bio || '',
    name_color: me.name_color || '', banner_color: me.banner_color || '#7C4DFF', avatar_url: me.avatar_url || '',
    avatar_frame: me.avatar_frame || '', banner_url: me.banner_url || '', name_effect: me.name_effect || '',
    profile_badge: me.profile_badge || '', card_theme: me.card_theme || '',
  })
  const prem = isPremium(me)
  const [tab, setTab] = useState('perfil')
  const [askPrem, setAskPrem] = useState(false)
  const ask = () => setAskPrem(true)
  const [style, setStyle] = useState(me.avatar_url?.startsWith('dice:') ? me.avatar_url.split(':')[1] : 'adventurer')
  const [seeds, setSeeds] = useState(() => Array.from({ length: 12 }, (_, i) => (i === 0 ? me.username : Math.random().toString(36).slice(2, 8))))
  const [busy, setBusy] = useState(false)
  const preview = { ...me, ...f }
  const set = (patch) => setF((x) => ({ ...x, ...patch }))

  const upload = async (file, field, max) => {
    setBusy(true)
    try {
      if (demo) set({ [field]: URL.createObjectURL(file) })
      else { const up = await uploadFile(me.id, file, max, { keepGif: prem, limitMB: prem ? 25 : 10 }); set({ [field]: up.url }) }
    } catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  const save = async () => {
    setBusy(true)
    const patch = { ...f, display_name: f.display_name.trim() || null, name_color: f.name_color || null,
      avatar_frame: f.avatar_frame || null, banner_url: f.banner_url || null, name_effect: f.name_effect || null,
      profile_badge: f.profile_badge || null, card_theme: f.card_theme || null }
    if (!demo) {
      const { error } = await sb().from('profiles').update(patch).eq('id', me.id)
      if (error) { setBusy(false); return alert(error.message) }
    }
    onSaved({ ...me, ...patch }); onClose()
  }
  const P = () => !prem && <span className="prem-pill">VUBBY+</span>

  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {askPrem && <PremiumInfo onClose={() => setAskPrem(false)} />}
      <div className="pe2">
        <div className="pe2-main">
          <div className="pe2-head">
            <h3>Editar perfil</h3>
            <div className="pe2-tabs">
              {[['perfil', '✏️ Perfil'], ['avatar', '🙂 Avatar'], ['capa', '🖼️ Capa'], ['visual', '✨ Visual']].map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}
            </div>
          </div>
          <div className="pe2-body">
            {tab === 'perfil' && <>
              <label className="pe2-field">Nome de exibição<input value={f.display_name} maxLength={32} placeholder={me.username} onChange={(e) => set({ display_name: e.target.value })} /></label>
              <label className="pe2-field">Frase pessoal <small>aparece embaixo do seu nome</small><input value={f.status_message} maxLength={80} placeholder="Ex.: jogando CS até tarde 🎮" onChange={(e) => set({ status_message: e.target.value })} /></label>
              <label className="pe2-field">Sobre mim<textarea rows={4} maxLength={300} value={f.bio} placeholder="Conte um pouco sobre você" onChange={(e) => set({ bio: e.target.value })} /><small className="pe2-count">{f.bio.length}/300</small></label>
            </>}

            {tab === 'avatar' && <>
              <div className="pe2-card pe2-photo">
                <Avatar p={preview} size={64} />
                <div><b>Sua foto</b><span>Use uma imagem do seu computador. {prem ? 'GIF animado liberado 💎' : 'GIF animado é só no Premium 💎'}</span></div>
                <label className="btn primary">📷 Enviar foto<input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && upload(e.target.files[0], 'avatar_url', 512)} /></label>
                {f.avatar_url && <button className="btn ghost" onClick={() => set({ avatar_url: '' })}>Padrão</button>}
              </div>
              <div className="pe2-sec">Galeria de avatares <P /></div>
              <div className={prem ? '' : 'prem-lock'} onClickCapture={prem ? undefined : (e) => { e.preventDefault(); e.stopPropagation(); ask() }}>
                <div className="pe2-chips">{AVATAR_STYLES.map(([k, n]) => <button key={k} className={style === k ? 'on' : ''} onClick={() => setStyle(k)}>{n}</button>)}</div>
                <div className="pe2-avgrid">
                  {seeds.map((sd) => {
                    const v = `dice:${style}:${sd}`
                    return <button key={sd} className={f.avatar_url === v ? 'on' : ''} onClick={() => set({ avatar_url: v })}><img src={avatarSrc({ avatar_url: v })} alt="" /></button>
                  })}
                </div>
                <button className="btn ghost small" onClick={() => setSeeds(seeds.map(() => Math.random().toString(36).slice(2, 8)))}>🎲 Gerar outros</button>
              </div>
            </>}

            {tab === 'capa' && <>
              <div className="pe2-cover-big" style={bannerOf(prem ? preview : { ...preview, banner_url: '' })} />
              <div className="pe2-sec">Cor da capa</div>
              <div className="swatches">{BANNERS.map((c) => <button key={c} className={'sw' + (f.banner_color === c && !f.banner_url ? ' on' : '')} style={{ background: c }} onClick={() => set({ banner_color: c, banner_url: '' })} />)}
                <input type="color" value={f.banner_color} onChange={(e) => set({ banner_color: e.target.value, banner_url: '' })} /></div>
              <div className="pe2-sec">Capas prontas <P /></div>
              <div className="pe2-covers">{COVERS.map(([k, n]) => (
                <button key={k} className={f.banner_url === 'preset:' + k ? 'on' : ''} onClick={() => (prem ? set({ banner_url: 'preset:' + k }) : ask())}>
                  <div style={coverStyle('preset:' + k)} /><span>{n}</span>
                </button>
              ))}</div>
              <div className="pe2-sec">Sua imagem <P /></div>
              <div className="pe2-card pe2-cover" onClick={prem ? undefined : ask}>
                <div className="pe2-cover-prev" style={f.banner_url && !f.banner_url.startsWith('preset:') ? coverStyle(f.banner_url, f.banner_color) : { background: 'var(--bg3)' }}>{(!f.banner_url || f.banner_url.startsWith('preset:')) && <span>Nenhuma imagem</span>}</div>
                {prem ? <label className="btn ghost">📁 Enviar imagem<input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && upload(e.target.files[0], 'banner_url', 1200)} /></label>
                  : <button className="btn ghost">📁 Enviar imagem</button>}
                {f.banner_url && <button className="btn ghost" onClick={() => set({ banner_url: '' })}>Tirar</button>}
              </div>
            </>}

            {tab === 'visual' && <>
              <div className="pe2-sec">Cor do nome</div>
              <div className="swatches">{NAME_COLORS.map((c) => <button key={c || 'none'} className={'sw' + (f.name_color === c ? ' on' : '')} style={{ background: c || '#dbdee1' }} onClick={() => set({ name_color: c })} title={c ? c : 'Padrão'} />)}</div>
              <div className="pe2-sec">Moldura do avatar <P /></div>
              <div className="pe2-frames">{FRAMES.map(([k, n]) => (
                <button key={k || 'none'} className={f.avatar_frame === k ? 'on' : ''} onClick={() => (prem ? set({ avatar_frame: k }) : ask())}>
                  <Avatar p={preview} size={46} frame={k} /><span>{n}</span>
                </button>
              ))}</div>

              <div className="pe2-sec">Efeito no nome <P /></div>
              <div className="pe2-fx">{NAME_FX.map(([k, n]) => (
                <button key={k || 'none'} className={f.name_effect === k ? 'on' : ''} onClick={() => (prem ? set({ name_effect: k }) : ask())}>
                  <b className={k ? 'nfx nfx-' + k : undefined} style={{ color: f.name_color || undefined }}>{displayName(preview)}</b><span>{n}</span>
                </button>
              ))}</div>

              <div className="pe2-sec">Emblema do lado do nome <P /></div>
              <div className="pe2-badges">
                <button className={!f.profile_badge ? 'on' : ''} onClick={() => (prem ? set({ profile_badge: '' }) : ask())}>✕</button>
                {BADGES.map((b) => <button key={b} className={f.profile_badge === b ? 'on' : ''} onClick={() => (prem ? set({ profile_badge: b }) : ask())}><Emoji e={b} /></button>)}
              </div>

              <div className="pe2-sec">Cor do cartão do perfil <P /></div>
              <div className="pe2-cards">{CARD_THEMES.map(([k, n, bg]) => (
                <button key={k || 'none'} className={f.card_theme === k ? 'on' : ''} onClick={() => (prem ? set({ card_theme: k }) : ask())}>
                  <div style={{ background: bg || 'var(--bg2)' }} /><span>{n}</span>
                </button>
              ))}</div>
            </>}
          </div>
          <div className="pe2-foot">
            <button className="btn ghost" onClick={onClose}>Cancelar</button>
            <button className="btn primary" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar alterações'}</button>
          </div>
        </div>
        <aside className="pe2-side">
          <div className="pe2-sec">Prévia</div>
          <ProfileCardBody p={prem ? preview : { ...preview, avatar_frame: '', banner_url: '', name_effect: '', profile_badge: '', card_theme: '' }} status={me.status || 'online'} />
          {!prem && <button className="pe2-upsell" onClick={ask}><b>Vubby+ <span className="plus-tag">VUBBY+</span></b><span>Molduras, capas, emblema, nome brilhante, cartão colorido, GIF no avatar e mais</span></button>}
        </aside>
      </div>
    </div>
  )
}

export function ProfileCardBody({ p, status, game }) {
  return (
    <div className="pcard" style={cardThemeOf(p) ? { background: cardThemeOf(p) } : undefined}>
      <div className="pcard-banner" style={bannerOf(p)} />
      <div className="pcard-avatar"><Avatar p={p} size={88} status={status} /></div>
      <div className="pcard-info">
        <h3 className={nameFx(p)} style={{ color: p.name_color || undefined }}>{displayName(p)}<Badges p={p} /></h3>
        <div className="muted">@{p.username} <button className="copy-at" title="Copiar @" onClick={() => navigator.clipboard.writeText('@' + p.username)}>📋</button> · {STATUS[status]?.label || 'Offline'}</div>
        {p.status_message && <div className="pcard-msg">“{p.status_message}”</div>}
        <GameCard game={game} />
        {p.bio && <><div className="field-label">Sobre mim</div><p className="pcard-bio">{p.bio}</p></>}
      </div>
    </div>
  )
}

export function ProfileCard({ p, status, game, isMe, onClose, onMessage, onEdit, blocked, onBlock, onReport, mod, onModerate }) {
  const [more, setMore] = useState(false)
  return (
    <Modal title="Perfil" onClose={onClose}>
      <ProfileCardBody p={p} status={status} game={game} />
      {!isMe && !p.is_bot && more && (
        <div className="pc-more">
          <button className="btn ghost" onClick={onBlock}>{blocked ? '✅ Desbloquear' : '🚫 Bloquear'}</button>
          <button className="btn ghost" onClick={onReport}>🚩 Denunciar</button>
          {mod && <>
            <div className="field-label">Moderação em {mod.serverName}{mod.role === 'mod' && <span className="mod-tag">MOD</span>}</div>
            <div className="pc-mod">
              {mod.muted ? <button className="btn ghost" onClick={() => onModerate('dessilenciar')}>🔊 Tirar silêncio</button> : <>
                <button className="btn ghost" onClick={() => onModerate('silenciar', 10)}>🔇 10 min</button>
                <button className="btn ghost" onClick={() => onModerate('silenciar', 60)}>🔇 1 hora</button>
                <button className="btn ghost" onClick={() => onModerate('silenciar', 1440)}>🔇 1 dia</button></>}
              <button className="btn ghost" onClick={() => onModerate('expulsar')}>👢 Expulsar</button>
              <button className="btn danger" onClick={() => onModerate('banir')}>⛔ Banir</button>
              {mod.isOwner && (mod.role === 'mod'
                ? <button className="btn ghost" onClick={() => onModerate('rebaixar')}>Tirar moderador</button>
                : <button className="btn ghost" onClick={() => onModerate('promover')}>🛡️ Tornar moderador</button>)}
            </div>
          </>}
        </div>
      )}
      <div className="modal-foot">
        {!isMe && !p.is_bot && <button className="btn ghost" onClick={() => setMore(!more)}>{more ? 'Menos' : '⋯ Mais'}</button>}
        {isMe ? <button className="btn primary" onClick={onEdit}>Editar perfil</button>
          : blocked ? <span className="muted small">Você bloqueou esta pessoa.</span>
          : <button className="btn primary" onClick={onMessage}>💬 Enviar mensagem</button>}
      </div>
    </Modal>
  )
}

export const REPORT_REASONS = ['Spam ou propaganda', 'Assédio ou ofensa', 'Discurso de ódio', 'Ameaça ou violência', 'Conteúdo sexual', 'Golpe ou phishing', 'Envolve menor de idade', 'Outro']
export function ReportModal({ target, msg, profiles, onClose, demo }) {
  const [reason, setReason] = useState(''), [details, setDetails] = useState(''), [done, setDone] = useState(false), [err, setErr] = useState('')
  const who = profiles[msg ? msg.author_id : target]
  const send = async () => {
    if (!reason) return setErr('Escolha um motivo')
    if (demo) return setDone(true)
    const { error } = await sb().rpc('report_content', { target: msg ? null : target, msg: msg?.id || null, reason, details: details.trim() || null })
    error ? setErr(error.message) : setDone(true)
  }
  return (
    <Modal title={msg ? 'Denunciar mensagem' : 'Denunciar usuário'} onClose={onClose}>
      {done ? <div className="report-done"><div className="big">✅</div><b>Denúncia enviada</b>
        <p className="muted">Obrigado! A equipe do Vubby vai analisar. {who && 'Se quiser, você também pode bloquear ' + displayName(who) + ' no perfil dele.'}</p>
        <button className="btn primary" onClick={onClose}>Fechar</button></div> : <>
        <p className="muted">{msg ? <>Mensagem de <b>{displayName(who)}</b>: “{(msg.content || 'anexo').slice(0, 120)}”</> : <>Usuário: <b>{who ? displayName(who) : ''}</b></>}</p>
        <div className="field-label">Motivo</div>
        <div className="report-reasons">{REPORT_REASONS.map((r) => <button key={r} className={reason === r ? 'on' : ''} onClick={() => setReason(r)}>{r}</button>)}</div>
        <div className="field-label">Detalhes (opcional)</div>
        <textarea rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Conte o que aconteceu" />
        {err && <div className="error">{err}</div>}
        <p className="muted small">A denúncia é anônima: a pessoa denunciada não fica sabendo quem denunciou.</p>
        <div className="modal-foot"><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn danger" onClick={send}>Enviar denúncia</button></div>
      </>}
    </Modal>
  )
}

// ---------- Adicionar amigos direto num servidor ----------
export function AddFriendsToServer({ server, friends, memberIds, demo, onClose, onAdded }) {
  const [q, setQ] = useState(''), [done, setDone] = useState({}), [busy, setBusy] = useState(null), [err, setErr] = useState('')
  const list = friends.filter((p) => displayName(p).toLowerCase().includes(q.toLowerCase()) || (p.username || '').includes(q.toLowerCase()))
  const add = async (p) => {
    setBusy(p.id); setErr('')
    const { error } = demo ? { error: null } : await sb().rpc('server_add_friend', { sid: server.id, uid: p.id })
    setBusy(null)
    if (error) return setErr(error.message)
    setDone((d) => ({ ...d, [p.id]: true })); onAdded?.()
  }
  return (
    <Modal title={`Adicionar amigos em ${server.name}`} onClose={onClose}>
      <input placeholder="Buscar amigo…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <div className="addf-list">
        {!friends.length && <p className="muted">Você ainda não tem amigos no Vubby. Adicione na aba Amigos ou mande o código de convite do servidor.</p>}
        {list.map((p) => {
          const inside = memberIds.has(p.id) || done[p.id]
          return (
            <div key={p.id} className="addf-row"><Avatar p={p} size={36} /><div className="addf-info"><b>{displayName(p)}</b><span>@{p.username}</span></div>
              {inside ? <span className="addf-in">{done[p.id] ? '✅ Adicionado' : 'Já está'}</span>
                : <button className="btn small primary" disabled={busy === p.id} onClick={() => add(p)}>{busy === p.id ? '…' : 'Adicionar'}</button>}
            </div>)
        })}
      </div>
      {err && <div className="error">{err}</div>}
      <p className="muted small">O amigo entra direto no servidor e recebe um aviso na conversa com você.</p>
    </Modal>
  )
}

// ---------- Criar / entrar em servidor ----------
export function AddServer({ onClose, onDone }) {
  const [name, setName] = useState(''), [code, setCode] = useState(''), [err, setErr] = useState('')
  const create = async () => {
    if (!name.trim()) return
    const { data, error } = await sb().rpc('create_server', { server_name: name.trim() })
    error ? setErr(error.message) : onDone(data)
  }
  const [prev, setPrev] = useState(null)
  useEffect(() => {
    const c = code.trim().split('/').pop(); setPrev(null)
    if (c.length < 6) return
    const t = setTimeout(() => sb().rpc('server_preview', { code: c }).then(({ data }) => setPrev(data || false)), 350)
    return () => clearTimeout(t)
  }, [code])
  const join = async () => {
    const { data, error } = await sb().rpc('join_server', { code: code.trim().split('/').pop() })
    error ? setErr(error.message.includes('inválido') ? 'Convite inválido' : error.message) : onDone(data)
  }
  return (
    <Modal title="Adicionar um servidor" onClose={onClose}>
      <div className="add-server">
        <div className="box"><h4>Criar meu servidor</h4><p className="muted">Um lugar para você e seus amigos conversarem e jogarem.</p>
          <input placeholder="Nome do servidor" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn primary" onClick={create}>Criar</button></div>
        <div className="box"><h4>Entrar com convite</h4><p className="muted">Cole o código que seu amigo te mandou.</p>
          <input placeholder="Ex.: a1b2c3d4" value={code} onChange={(e) => setCode(e.target.value)} />
          {prev && <div className="sv-preview">
            {prev.banner_url && <div className="sv-banner" style={{ backgroundImage: `url("${prev.banner_url}")` }} />}
            <div className="sv-row">{prev.icon_url ? <img className="sv-ico" src={prev.icon_url} alt="" /> : <span className="sv-ico txt">{prev.name.slice(0, 2).toUpperCase()}</span>}
              <div><b>{prev.name}</b><span>{prev.members} {prev.members === 1 ? 'membro' : 'membros'}</span></div></div>
            {prev.description && <p className="sv-desc">{prev.description}</p>}
          </div>}
          {prev === false && <p className="muted small">Nenhum servidor com esse convite.</p>}
          <button className="btn ghost" onClick={join}>Entrar{prev ? ' em ' + prev.name : ''}</button></div>
      </div>
      {err && <div className="error">{err}</div>}
    </Modal>
  )
}

// ---------- Configurações do servidor ----------
export function ServerSettings({ server, channels, me, canMod, onClose, onChanged, onLeft, onAddFriends }) {
  const owner = server.owner_id === me.id
  const [bans, setBans] = useState(null)
  const loadBans = async () => { const { data } = await sb().rpc('server_banned_list', { sid: server.id }); setBans(data || []) }
  const unban = async (b) => { if (!confirm(`Desbanir ${b.name}? Ele poderá entrar de novo com um convite.`)) return
    const { error } = await sb().rpc('server_moderate', { sid: server.id, uid: b.user_id, act: 'desbanir' }); error ? alert(error.message) : loadBans() }
  const [name, setName] = useState(server.name)
  const [code, setCode] = useState(server.invite_code)
  const [nc, setNc] = useState({ name: '', type: 'text' })
  const [copied, setCopied] = useState(false)
  const copy = () => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500) }
  const [desc, setDesc] = useState(server.description || ''), [saved, setSaved] = useState(false), [upBusy, setUpBusy] = useState('')
  const saveName = async () => {
    const { error } = await sb().from('servers').update({ name: name.trim() || server.name, description: desc.trim() || null }).eq('id', server.id)
    if (error) return alert(error.message)
    setSaved(true); setTimeout(() => setSaved(false), 1500); onChanged()
  }
  const banner = async (file) => {
    setUpBusy('capa')
    try { const up = await uploadFile(me.id, file, 1200); await sb().from('servers').update({ banner_url: up.url }).eq('id', server.id); onChanged() }
    catch (e) { alert(e.message) } finally { setUpBusy('') }
  }
  const noBanner = async () => { await sb().from('servers').update({ banner_url: null }).eq('id', server.id); onChanged() }
  const icon = async (file) => {
    setUpBusy('icone')
    try { const up = await uploadFile(me.id, file, 256); await sb().from('servers').update({ icon_url: up.url }).eq('id', server.id); onChanged() }
    catch (e) { alert(e.message) } finally { setUpBusy('') }
  }
  const addCh = async () => {
    if (!nc.name.trim()) return
    const n = nc.type === 'text' ? nc.name.trim().toLowerCase().replace(/\s+/g, '-') : nc.name.trim()
    const { error } = await sb().rpc('create_channel', { sid: server.id, channel_name: n, channel_type: nc.type })
    if (error) alert(error.message); else { setNc({ name: '', type: nc.type }); onChanged() }
  }
  const delCh = async (c) => { if (confirm(`Apagar o canal ${c.name}? As mensagens serão perdidas.`)) { await sb().rpc('delete_channel', { cid: c.id }); onChanged() } }
  const reset = async () => { const { data } = await sb().rpc('reset_invite', { sid: server.id }); setCode(data) }
  const leave = async () => { if (confirm('Sair deste servidor?')) { await sb().from('server_members').delete().match({ server_id: server.id, user_id: me.id }); onLeft() } }
  const destroy = async () => { if (prompt(`Digite o nome do servidor para apagar: ${server.name}`) === server.name) { await sb().from('servers').delete().eq('id', server.id); onLeft() } }

  return (
    <Modal title={server.name} onClose={onClose} wide>
      <div className="field-label">Convidar amigos</div>
      {onAddFriends && <button className="btn primary addf-btn" onClick={onAddFriends}>➕ Adicionar amigos direto</button>}
      <div className="invite-row"><code>{code}</code><button className="btn primary" onClick={copy}>{copied ? 'Copiado!' : 'Copiar convite'}</button>
        {owner && <button className="btn ghost" onClick={reset}>Gerar novo</button>}</div>
      <p className="muted small">Seus amigos colam esse código em “Adicionar servidor → Entrar com convite”.</p>
      {owner && (<>
        <div className="field-label">Aparência do servidor</div>
        <div className="sv-edit">
          <div className="sv-edit-banner" style={server.banner_url ? { backgroundImage: `url("${server.banner_url}")` } : undefined}>
            <label className="btn small ghost">{upBusy === 'capa' ? 'Enviando…' : server.banner_url ? '🖼️ Trocar capa' : '🖼️ Colocar capa'}<input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && banner(e.target.files[0])} /></label>
            {server.banner_url && <button className="btn small ghost" onClick={noBanner}>Tirar</button>}
          </div>
          <label className="sv-edit-ico" title="Trocar foto do servidor">{server.icon_url ? <img src={server.icon_url} alt="" /> : <span>{(server.name || '?').slice(0, 2).toUpperCase()}</span>}
            <i>{upBusy === 'icone' ? '…' : '📷'}</i><input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && icon(e.target.files[0])} /></label>
        </div>
        <div className="field-label">Nome</div>
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <div className="field-label">Descrição <span className="muted">({desc.length}/300)</span></div>
        <textarea rows={3} maxLength={300} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: Servidor da galera do CS. Mix toda sexta às 21h!" />
        <div className="row"><button className="btn primary" onClick={saveName}>{saved ? 'Salvo ✓' : 'Salvar'}</button></div>
        <div className="field-label">Canais</div>
        <div className="ch-admin">{channels.map((c) => (
          <div key={c.id} className="ch-admin-row"><span>{c.type === 'text' ? '#' : '🔊'} {c.name}</span><button className="link danger" onClick={() => delCh(c)}>Apagar</button></div>
        ))}</div>
        <div className="row">
          <select value={nc.type} onChange={(e) => setNc({ ...nc, type: e.target.value })}><option value="text">Texto</option><option value="voice">Voz</option></select>
          <input placeholder="Nome do novo canal" value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addCh()} />
          <button className="btn primary" onClick={addCh}>Criar canal</button>
        </div>
      </>)}
      {canMod && <>
        <div className="field-label">Moderação</div>
        <p className="muted small">Para silenciar, expulsar, banir ou tornar alguém moderador, clique na pessoa na lista de membros e depois em “⋯ Mais”.</p>
        {bans === null ? <button className="btn ghost" onClick={loadBans}>⛔ Ver banidos</button>
          : bans.length === 0 ? <p className="muted small">Ninguém banido.</p>
          : <div className="ch-admin">{bans.map((b) => (
            <div key={b.user_id} className="ch-admin-row"><span>⛔ {b.name}{b.reason && <em className="muted"> · {b.reason}</em>}</span><button className="link" onClick={() => unban(b)}>Desbanir</button></div>))}</div>}
      </>}
      <div className="modal-foot">
        {owner ? <button className="btn danger" onClick={destroy}>Apagar servidor</button> : <button className="btn danger" onClick={leave}>Sair do servidor</button>}
      </div>
    </Modal>
  )
}

// ---------- Nova conversa privada ----------
export function NewDM({ profiles, me, onClose, onPick }) {
  const [q, setQ] = useState('')
  const list = Object.values(profiles).filter((p) => p.id !== me.id && !p.is_bot &&
    (displayName(p) + ' ' + p.username).toLowerCase().includes(q.toLowerCase())).slice(0, 30)
  return (
    <Modal title="Nova conversa" onClose={onClose}>
      <p className="muted small">Mostra seus amigos e quem está nos seus servidores. Para falar com alguém novo, adicione pelo @ em Amigos.</p>
      <input autoFocus placeholder="Procurar pelo nome ou @" value={q} onChange={(e) => setQ(e.target.value.replace(/^@/, ''))} />
      <div className="user-list">{list.map((p) => (
        <button key={p.id} className="user-row" onClick={() => onPick(p.id)}><Avatar p={p} size={32} /><div><b>{displayName(p)}</b><span>@{p.username}</span></div></button>
      ))}{!list.length && <p className="muted">Ninguém encontrado.</p>}</div>
    </Modal>
  )
}

// ---------- Configurações do app ----------
export function AppSettings({ onClose, onLogout }) {
  const [copied, setCopied] = useState(false)
  const [info, setInfo] = useState(null)
  useEffect(() => { if (isElectron()) window.giem.appInfo?.().then(setInfo) }, [])
  const code = encodeSetup(getConfig() || {})
  return (
    <Modal title="Configurações" onClose={onClose}>
      <div className="field-label">Código de configuração</div>
      <p className="muted small">Mande este código para os amigos que forem instalar o programa. Ele só aponta para o servidor, não dá acesso à sua conta.</p>
      <textarea readOnly rows={3} value={code} />
      <div className="row"><button className="btn primary" onClick={() => { navigator.clipboard.writeText(code); setCopied(true) }}>{copied ? 'Copiado!' : 'Copiar código'}</button></div>
      <p className="muted small">Versão {__APP_VERSION__}{info ? ` · programa ${info.shell}` : ''} — o Vubby se atualiza sozinho.</p>
      <div className="modal-foot">
        <button className="btn ghost" onClick={() => { if (confirm('Trocar o servidor configurado?')) { clearConfig(); location.reload() } }}>Trocar servidor</button>
        <button className="btn danger" onClick={onLogout}>Sair da conta</button>
      </div>
    </Modal>
  )
}

// ---------- Escolher tela (programa de PC) ----------
export function ScreenPicker() {
  const [sources, setSources] = useState(null)
  const [tab, setTab] = useState('screen')
  const [sel, setSel] = useState(null)
  useEffect(() => { if (isElectron()) window.giem.onPickScreen((list) => { setSources(list); setTab('screen'); setSel(list.find((s) => s.id.startsWith('screen'))?.id || null) }) }, [])
  useEffect(() => {
    if (!sources) return
    const k = (e) => { if (e.key === 'Escape') pick(null); if (e.key === 'Enter' && sel) pick(sel) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  })
  if (!sources) return null
  const pick = (id) => { window.giem.pickScreen(id); setSources(null); setSel(null) }
  const screens = sources.filter((s) => s.id.startsWith('screen'))
  const windows = sources.filter((s) => !s.id.startsWith('screen') && !/^(\(\d+\) )?vubby$/i.test(s.name))
  const list = tab === 'screen' ? screens : windows
  const chosen = sources.find((s) => s.id === sel)
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && pick(null)}>
      <div className="sp">
        <div className="sp-head">
          <div><h3>Compartilhar tela</h3><p>Escolha o que seus amigos vão ver</p></div>
          <button className="icon-btn" onClick={() => pick(null)}>✕</button>
        </div>
        <div className="sp-tabs">
          <button className={tab === 'screen' ? 'on' : ''} onClick={() => setTab('screen')}>🖥️ Telas <b>{screens.length}</b></button>
          <button className={tab === 'window' ? 'on' : ''} onClick={() => setTab('window')}>🪟 Janelas <b>{windows.length}</b></button>
        </div>
        <div className="sp-grid">
          {list.length === 0 && <div className="sp-empty">Nenhuma janela aberta para compartilhar.</div>}
          {list.map((s) => (
            <button key={s.id} className={'sp-item' + (sel === s.id ? ' on' : '')} onClick={() => setSel(s.id)} onDoubleClick={() => pick(s.id)} title={s.name}>
              <div className="sp-thumb"><img src={s.thumbnail} alt="" />{sel === s.id && <span className="sp-check">✓</span>}</div>
              <span className="sp-name">{s.icon && <img className="sp-ico" src={s.icon} alt="" />}<span>{s.name}</span></span>
            </button>
          ))}
        </div>
        <div className="sp-foot">
          <span className="sp-hint">{chosen?.id.startsWith('screen') ? '🔊 O som do computador vai junto' : chosen ? '🔇 Janela compartilha só a imagem (sem som)' : 'Clique em uma opção'}</span>
          <button className="btn" onClick={() => pick(null)}>Cancelar</button>
          <button className="btn primary sp-go" disabled={!sel} onClick={() => pick(sel)}>📡 Compartilhar</button>
        </div>
      </div>
    </div>
  )
}

// ---------- Aviso de atualização ----------
export function UpdateBanner() {
  const [u, setU] = useState(null)
  useEffect(() => {
    if (isElectron()) window.giem.onUpdate?.((info) => setU(info))
    const h = (e) => setU(e.detail)
    window.addEventListener('giem-update', h); return () => window.removeEventListener('giem-update', h)
  }, [])
  if (!u) return null
  return (
    <div className="update-banner">
      {u.kind === 'ready' ? <>
        <span>✨ Nova versão {u.version} do Vubby pronta!{u.notes ? ' ' + u.notes : ''}</span>
        <button className="btn small primary" onClick={() => window.giem.applyUpdate()}>Atualizar agora</button>
      </> : u.kind === 'shell-ready' ? <>
        <span>🔄 O programa {u.version} já foi baixado e vai se instalar sozinho na próxima vez que você abrir o Vubby.</span>
        {window.giem?.applyShellUpdate && <button className="btn small primary" onClick={() => window.giem.applyShellUpdate()}>Reiniciar agora</button>}
      </> : u.kind === 'restart' ? <>
        <span>✨ Saiu a versão {u.version}! Feche e abra o programa para atualizar.</span>
      </> : <>
        <span>Há uma versão nova do programa ({u.version}) que precisa ser baixada.</span>
        <button className="btn small primary" onClick={() => window.giem.openDownload()}>Baixar</button>
      </>}
      <button className="icon-btn" onClick={() => setU(null)}>✕</button>
    </div>
  )
}
