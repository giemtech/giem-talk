import { useEffect, useState } from 'react'
import { Avatar, Modal, Badges, GameCard } from './ui'
import {
  sb, uploadFile, AVATAR_STYLES, avatarSrc, STATUS, displayName, encodeSetup, getConfig, clearConfig, isElectron,
} from '../lib/core'

const NAME_COLORS = ['', '#7C4DFF', '#5EEAD4', '#F9A8D4', '#c084fc', '#60a5fa', '#22d3ee', '#4ade80', '#facc15', '#fb923c', '#f87171']
const BANNERS = ['#7C4DFF', '#5EEAD4', '#F9A8D4', '#35006F', '#1e3a8a', '#065f46', '#7c2d12', '#111827', '#be185d', '#0e7490']

// ---------- Editar perfil ----------
export function ProfileEditor({ me, onClose, onSaved, demo }) {
  const [f, setF] = useState({
    display_name: me.display_name || '', status_message: me.status_message || '', bio: me.bio || '',
    name_color: me.name_color || '', banner_color: me.banner_color || '#7C4DFF', avatar_url: me.avatar_url || '',
  })
  const [style, setStyle] = useState(me.avatar_url?.startsWith('dice:') ? me.avatar_url.split(':')[1] : 'adventurer')
  const [seeds, setSeeds] = useState(() => Array.from({ length: 12 }, (_, i) => (i === 0 ? me.username : Math.random().toString(36).slice(2, 8))))
  const [busy, setBusy] = useState(false)
  const preview = { ...me, ...f }

  const upload = async (file) => {
    setBusy(true)
    try { const up = await uploadFile(me.id, file, 512); setF({ ...f, avatar_url: up.url }) }
    catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  const save = async () => {
    setBusy(true)
    const patch = { ...f, display_name: f.display_name.trim() || null, name_color: f.name_color || null }
    if (!demo) {
      const { error } = await sb().from('profiles').update(patch).eq('id', me.id)
      if (error) { setBusy(false); return alert(error.message) }
    }
    onSaved({ ...me, ...patch }); onClose()
  }

  return (
    <Modal title="Meu perfil" onClose={onClose} wide>
      <div className="profile-editor">
        <div className="pe-form">
          <label>Nome de exibição<input value={f.display_name} maxLength={32} placeholder={me.username} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></label>
          <label>Frase pessoal (aparece embaixo do seu nome)<input value={f.status_message} maxLength={80} placeholder="Ex.: jogando CS até tarde 🎮" onChange={(e) => setF({ ...f, status_message: e.target.value })} /></label>
          <label>Sobre mim<textarea rows={3} maxLength={300} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></label>
          <div className="field-label">Cor do nome</div>
          <div className="swatches">{NAME_COLORS.map((c) => <button key={c || 'none'} className={'sw' + (f.name_color === c ? ' on' : '')} style={{ background: c || '#dbdee1' }} onClick={() => setF({ ...f, name_color: c })} title={c ? c : 'Padrão'} />)}</div>
          <div className="field-label">Cor do banner</div>
          <div className="swatches">{BANNERS.map((c) => <button key={c} className={'sw' + (f.banner_color === c ? ' on' : '')} style={{ background: c }} onClick={() => setF({ ...f, banner_color: c })} />)}
            <input type="color" value={f.banner_color} onChange={(e) => setF({ ...f, banner_color: e.target.value })} /></div>
          <div className="field-label">Avatar</div>
          <div className="style-tabs">{AVATAR_STYLES.map(([k, n]) => <button key={k} className={style === k ? 'on' : ''} onClick={() => setStyle(k)}>{n}</button>)}</div>
          <div className="avatar-grid">
            {seeds.map((s) => {
              const v = `dice:${style}:${s}`
              return <button key={s} className={f.avatar_url === v ? 'on' : ''} onClick={() => setF({ ...f, avatar_url: v })}><img src={avatarSrc({ avatar_url: v })} alt="" /></button>
            })}
          </div>
          <div className="row">
            <button className="btn ghost" onClick={() => setSeeds(seeds.map(() => Math.random().toString(36).slice(2, 8)))}>🎲 Gerar outros</button>
            <label className="btn ghost">📷 Usar minha foto<input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && upload(e.target.files[0])} /></label>
          </div>
        </div>
        <div className="pe-preview"><div className="field-label">Prévia</div><ProfileCardBody p={preview} status={me.status} /></div>
      </div>
      <div className="modal-foot"><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar'}</button></div>
    </Modal>
  )
}

export function ProfileCardBody({ p, status, game }) {
  return (
    <div className="pcard">
      <div className="pcard-banner" style={{ background: p.banner_color || '#7C4DFF' }} />
      <div className="pcard-avatar"><Avatar p={p} size={88} status={status} /></div>
      <div className="pcard-info">
        <h3 style={{ color: p.name_color || undefined }}>{displayName(p)}<Badges p={p} /></h3>
        <div className="muted">@{p.username} <button className="copy-at" title="Copiar @" onClick={() => navigator.clipboard.writeText('@' + p.username)}>📋</button> · {STATUS[status]?.label || 'Offline'}</div>
        {p.status_message && <div className="pcard-msg">“{p.status_message}”</div>}
        <GameCard game={game} />
        {p.bio && <><div className="field-label">Sobre mim</div><p className="pcard-bio">{p.bio}</p></>}
      </div>
    </div>
  )
}

export function ProfileCard({ p, status, game, isMe, onClose, onMessage, onEdit }) {
  return (
    <Modal title="Perfil" onClose={onClose}>
      <ProfileCardBody p={p} status={status} game={game} />
      <div className="modal-foot">
        {isMe ? <button className="btn primary" onClick={onEdit}>Editar perfil</button>
          : <button className="btn primary" onClick={onMessage}>💬 Enviar mensagem</button>}
      </div>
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
          <button className="btn ghost" onClick={join}>Entrar</button></div>
      </div>
      {err && <div className="error">{err}</div>}
    </Modal>
  )
}

// ---------- Configurações do servidor ----------
export function ServerSettings({ server, channels, me, onClose, onChanged, onLeft }) {
  const owner = server.owner_id === me.id
  const [name, setName] = useState(server.name)
  const [code, setCode] = useState(server.invite_code)
  const [nc, setNc] = useState({ name: '', type: 'text' })
  const [copied, setCopied] = useState(false)
  const copy = () => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500) }
  const saveName = async () => { await sb().from('servers').update({ name }).eq('id', server.id); onChanged() }
  const icon = async (file) => {
    const up = await uploadFile(me.id, file, 256)
    await sb().from('servers').update({ icon_url: up.url }).eq('id', server.id); onChanged()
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
      <div className="invite-row"><code>{code}</code><button className="btn primary" onClick={copy}>{copied ? 'Copiado!' : 'Copiar convite'}</button>
        {owner && <button className="btn ghost" onClick={reset}>Gerar novo</button>}</div>
      <p className="muted small">Seus amigos colam esse código em “Adicionar servidor → Entrar com convite”.</p>
      {owner && (<>
        <div className="field-label">Nome e ícone</div>
        <div className="row"><input value={name} onChange={(e) => setName(e.target.value)} /><button className="btn ghost" onClick={saveName}>Salvar</button>
          <label className="btn ghost">🖼️ Trocar ícone<input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && icon(e.target.files[0])} /></label></div>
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
