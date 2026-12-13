import { useEffect, useState } from 'react'
import { Avatar, Badges, GameLine, Icon, askPremium } from './ui'
import { sb, displayName, STATUS, isPremium } from '../lib/core'

// Tela de amigos: Online / Todos / Pendentes / Adicionar
export default function Friends({ me, friends, profiles, statusOf, gameOf, onMessage, onChanged, demo }) {
  const [tab, setTab] = useState('online')
  const [who, setWho] = useState('')
  const [msg, setMsg] = useState(null)
  const [copied, setCopied] = useState(false)
  const accepted = friends.filter((f) => f.status === 'accepted')
  const otherOf = (f) => profiles[f.requester === me.id ? f.addressee : f.requester]
  const incoming = friends.filter((f) => f.status === 'pending' && f.addressee === me.id)
  const outgoing = friends.filter((f) => f.status === 'pending' && f.requester === me.id)
  const online = accepted.filter((f) => otherOf(f) && statusOf(otherOf(f).id) !== 'offline')
  const list = tab === 'online' ? online : accepted

  // ---------- Grupos de amigos (VUBBY+) ----------
  const prem = isPremium(me)
  const [groups, setGroups] = useState(demo ? [{ id: 'g1', name: 'Galera do CS', members: ['u1', 'u3'], pos: 0 }, { id: 'g2', name: 'Família', members: ['u2'], pos: 1 }] : [])
  const [closed, setClosed] = useState(() => { try { return JSON.parse(localStorage.getItem('vubby.groupsClosed') || '{}') } catch { return {} } })
  const [moving, setMoving] = useState(null)
  useEffect(() => { if (!demo) sb().from('friend_groups').select('*').order('pos').then(({ data }) => setGroups(data || [])) }, [])
  const toggle = (id) => { const c = { ...closed, [id]: !closed[id] }; setClosed(c); try { localStorage.setItem('vubby.groupsClosed', JSON.stringify(c)) } catch { /* sem armazenamento */ } }
  const saveGroup = async (g, patch) => {
    const ng = { ...g, ...patch }
    setGroups((l) => l.map((x) => (x.id === g.id ? ng : x)))
    if (!demo) { const { error } = await sb().from('friend_groups').update(patch).eq('id', g.id); if (error) alert(error.message) }
  }
  const newGroup = async () => {
    if (!prem) return askPremium()
    const name = (prompt('Nome do grupo (ex.: Galera do CS, Família):') || '').trim().slice(0, 30)
    if (!name) return
    if (demo) return setGroups((l) => [...l, { id: Math.random() + '', name, members: [], pos: l.length }])
    const { data, error } = await sb().from('friend_groups').insert({ name, pos: groups.length }).select().single()
    if (error) return alert(error.message)
    setGroups((l) => [...l, data])
  }
  const renameGroup = (g) => { const name = (prompt('Novo nome do grupo:', g.name) || '').trim().slice(0, 30); if (name) saveGroup(g, { name }) }
  const delGroup = async (g) => {
    if (!confirm(`Apagar o grupo "${g.name}"? Os amigos continuam, só voltam para "Sem grupo".`)) return
    setGroups((l) => l.filter((x) => x.id !== g.id))
    if (!demo) await sb().from('friend_groups').delete().eq('id', g.id)
  }
  const moveTo = async (fid, gid) => {
    setMoving(null)
    for (const g of groups) {
      const has = g.members.includes(fid)
      if (g.id === gid && !has) await saveGroup(g, { members: [...g.members, fid] })
      if (g.id !== gid && has) await saveGroup(g, { members: g.members.filter((x) => x !== fid) })
    }
  }
  const groupOf = (fid) => groups.find((g) => g.members.includes(fid))

  const add = async (e) => {
    e.preventDefault(); setMsg(null)
    if (!who.trim() || demo) return
    const { data, error } = await sb().rpc('send_friend_request', { target: who.trim() })
    if (error) return setMsg({ err: true, text: error.message })
    const texts = { enviado: `Pedido enviado para ${who.trim()}! Assim que aceitarem, vocês viram amigos.`, aceito: 'Vocês agora são amigos! 🎉',
      ja_amigos: 'Vocês já são amigos 😉', ja_enviado: 'Você já mandou um pedido para essa pessoa.' }
    setMsg({ text: texts[data] || 'Pronto!' }); setWho(''); onChanged()
  }
  const accept = async (f) => { await sb().rpc('accept_friend', { fid: f.id }); onChanged() }
  const remove = async (f, text) => { if (confirm(text)) { await sb().from('friendships').delete().eq('id', f.id); onChanged() } }
  const share = `Me adiciona no Vubby! Meu @ é @${me.username}`

  const Row = ({ f, children }) => {
    const p = otherOf(f)
    if (!p) return null
    return (
      <div className="friend-row">
        <Avatar p={p} size={40} status={statusOf(p.id)} />
        <div className="fr-txt"><b>{displayName(p)}<Badges p={p} /> <span className="fr-at">@{p.username}</span></b>
          <span>{gameOf(p.id) ? <GameLine game={gameOf(p.id)} /> : (p.status_message || STATUS[statusOf(p.id)].label)}</span></div>
        <div className="fr-actions">
          {(tab === 'online' || tab === 'todos') && <div className="fr-move">
            <button className="icon-btn" title="Mover para um grupo" onClick={() => (prem ? setMoving(moving === p.id ? null : p.id) : askPremium())}>📁</button>
            {moving === p.id && <div className="fr-move-menu">
              {groups.map((g) => <button key={g.id} className={groupOf(p.id)?.id === g.id ? 'on' : ''} onClick={() => moveTo(p.id, g.id)}>📁 {g.name}</button>)}
              <button onClick={() => moveTo(p.id, null)}>Sem grupo</button>
              <button className="new" onClick={() => { setMoving(null); newGroup() }}>＋ Novo grupo</button>
            </div>}
          </div>}
          {children}</div>
      </div>
    )
  }

  return (
    <div className="friends">
      <div className="chat-head">
        <span className="ch-ico round">{Icon.users}</span>
        <div className="chat-title"><b>Amigos</b></div>
        <div className="fr-tabs">
          {[['online', 'Online'], ['todos', 'Todos'], ['pendentes', `Pendentes${incoming.length ? ` (${incoming.length})` : ''}`]].map(([k, t]) =>
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}
          <button className={'add' + (tab === 'adicionar' ? ' on' : '')} onClick={() => setTab('adicionar')}>Adicionar amigo</button>
        </div>
      </div>
      <div className="fr-body">
        <div className="my-id">
          <div><span>Seu @ no Vubby</span><b>@{me.username}</b></div>
          <button className="btn small primary" onClick={() => { navigator.clipboard.writeText(share); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Copiado!' : 'Copiar para compartilhar'}</button>
        </div>

        {tab === 'adicionar' && <>
          <h3>Adicionar amigo</h3>
          <p className="muted small">Digite o @ do seu amigo. Ele aparece em Amigos, logo acima de onde você está lendo.</p>
          <form className="add-friend" onSubmit={add}>
            <input placeholder="@usuario" value={who} onChange={(e) => setWho(e.target.value)} autoFocus />
            <button className="btn primary" disabled={!who.trim()}>Enviar pedido</button>
          </form>
          {msg && <div className={msg.err ? 'error' : 'ok'}>{msg.text}</div>}
        </>}

        {(tab === 'online' || tab === 'todos') && <>
          <div className="cat fr-cat">{tab === 'online' ? 'ONLINE' : 'TODOS OS AMIGOS'} — {list.length}
            <button className="fr-newgroup" onClick={newGroup}>＋ Novo grupo{!prem && <span className="prem-pill">VUBBY+</span>}</button></div>
          {[...(prem ? groups : []), null].map((g) => {
            const items = list.filter((f) => { const fid = otherOf(f)?.id; const gg = prem ? groupOf(fid) : null; return g ? gg?.id === g.id : !gg })
            if (!g && !items.length && groups.length && prem) return null
            const total = g ? accepted.filter((f) => g.members.includes(otherOf(f)?.id)).length : null
            return (
              <div key={g?.id || 'none'} className="fr-group">
                {(g || (prem && groups.length > 0)) && (
                  <div className="fr-ghead" onClick={() => g && toggle(g.id)}>
                    <span className={'fr-arrow' + (g && closed[g.id] ? ' closed' : '')}>▾</span>
                    <b>{g ? g.name : 'Sem grupo'}</b><span>({g ? `${items.length}/${total}` : items.length})</span>
                    {g && <span className="fr-gactions" onClick={(e) => e.stopPropagation()}><button title="Renomear" onClick={() => renameGroup(g)}>✏️</button><button title="Apagar grupo" onClick={() => delGroup(g)}>🗑️</button></span>}
                  </div>)}
                {!(g && closed[g.id]) && items.map((f) => <Row key={f.id} f={f}>
                  <button className="icon-btn" title="Mensagem" onClick={() => onMessage(otherOf(f).id)}>{Icon.chat}</button>
                  <button className="icon-btn danger" title="Desfazer amizade" onClick={() => remove(f, `Desfazer amizade com ${displayName(otherOf(f))}?`)}>✕</button>
                </Row>)}
              </div>
            )
          })}
          {!list.length && <div className="fr-empty"><video src="./brand/vubby-anim.webm" poster="./brand/vubby-anim.jpg" autoPlay loop muted playsInline /><p className="muted">{tab === 'online' ? 'Nenhum amigo online agora.' : 'Você ainda não adicionou ninguém.'}</p>
            <button className="btn primary" onClick={() => setTab('adicionar')}>Adicionar amigo</button></div>}
        </>}

        {tab === 'pendentes' && <>
          <div className="cat">RECEBIDOS — {incoming.length}</div>
          {incoming.map((f) => <Row key={f.id} f={f}>
            <button className="btn small primary" onClick={() => accept(f)}>Aceitar</button>
            <button className="btn small ghost" onClick={() => remove(f, 'Recusar o pedido?')}>Recusar</button>
          </Row>)}
          <div className="cat">ENVIADOS — {outgoing.length}</div>
          {outgoing.map((f) => <Row key={f.id} f={f}>
            <button className="btn small ghost" onClick={() => remove(f, 'Cancelar o pedido?')}>Cancelar</button>
          </Row>)}
          {!incoming.length && !outgoing.length && <p className="muted pad">Nenhum pedido pendente.</p>}
        </>}
      </div>
    </div>
  )
}
