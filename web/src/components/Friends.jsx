import { useState } from 'react'
import { Avatar, Badges, GameLine, Icon } from './ui'
import { sb, displayName, STATUS } from '../lib/core'

// Tela de amigos, igual ao Discord: Online / Todos / Pendentes / Adicionar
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
        <div className="fr-actions">{children}</div>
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
          <div className="cat">{tab === 'online' ? 'ONLINE' : 'TODOS OS AMIGOS'} — {list.length}</div>
          {list.map((f) => <Row key={f.id} f={f}>
            <button className="icon-btn" title="Mensagem" onClick={() => onMessage(otherOf(f).id)}>{Icon.chat}</button>
            <button className="icon-btn danger" title="Desfazer amizade" onClick={() => remove(f, `Desfazer amizade com ${displayName(otherOf(f))}?`)}>✕</button>
          </Row>)}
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
