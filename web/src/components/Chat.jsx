import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar, Icon, Badges, Emoji, emojify } from './ui'
import {
  sb, uploadFile, applyShortcuts, parseSpecial, timeLabel, displayName, EMOJIS, STICKER_PACK, SPECIAL,
  nameFx, uploadLimitMB,
} from '../lib/core'
import { useSettings, getSettings } from '../lib/settings'

const URL_RE = /(https?:\/\/[^\s]+)/g
const QUICK = ['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '💜']
function RichText({ text }) {
  const emojiOnly = /^(\p{Extended_Pictographic}|️|‍|\s){1,12}$/u.test(text) && [...text.matchAll(/\p{Extended_Pictographic}/gu)].length <= 3
  return (
    <div className={'msg-text' + (emojiOnly ? ' jumbo' : '')}>
      {text.split(URL_RE).map((part, i) => /^https?:\/\//.test(part)
        ? <a key={i} href={part} target="_blank" rel="noreferrer">{part}</a>
        : <span key={i}>{emojify(part)}</span>)}
    </div>
  )
}

function LazyImg({ src, onOpen }) {
  const { autoloadMedia } = useSettings()
  const [show, setShow] = useState(autoloadMedia)
  if (!show) return <button className="img-placeholder" onClick={() => setShow(true)}>🖼️ Toque para carregar a imagem</button>
  return <img className="msg-img" src={src} alt="" loading="lazy" onClick={onOpen} />
}

function Picker({ tab, setTab, onEmoji, onSticker, myStickers, onAddSticker, onClose }) {
  const fileRef = useRef()
  useEffect(() => {
    const h = (e) => !e.target.closest('.picker, .picker-toggle') && onClose()
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h)
  }, [onClose])
  return (
    <div className="picker">
      <div className="picker-tabs">
        <button className={tab === 'emoji' ? 'on' : ''} onClick={() => setTab('emoji')}>Emoticons</button>
        <button className={tab === 'pack' ? 'on' : ''} onClick={() => setTab('pack')}>Figurinhas</button>
        <button className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>Minhas</button>
      </div>
      {tab === 'emoji' && <div className="emoji-grid">{EMOJIS.map((e) => <button key={e} title={e} onClick={() => onEmoji(e)}><Emoji e={e} /></button>)}</div>}
      {tab === 'pack' && <div className="sticker-grid">{STICKER_PACK.map((e) => <button key={e} className="st-emoji" onClick={() => onSticker('emoji:' + e)}><Emoji e={e} /></button>)}</div>}
      {tab === 'mine' && (
        <div className="sticker-grid">
          <button className="st-add" onClick={() => fileRef.current.click()}>＋<span>Nova figurinha</span></button>
          {myStickers.map((s) => <button key={s.id} onClick={() => onSticker(s.url)}><img src={s.url} alt="" /></button>)}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { e.target.files[0] && onAddSticker(e.target.files[0]); e.target.value = '' }} />
        </div>
      )}
    </div>
  )
}

export default function Chat({ target, me, profiles, subscribe, demoMessages, onOpenProfile, onJoinCall, headerExtra, myStickers, onAddSticker, onSaveSticker, onNudge, children }) {
  const [msgs, setMsgs] = useState(demoMessages || [])
  const [text, setText] = useState('')
  const [picker, setPicker] = useState(null)
  const [busy, setBusy] = useState(false)
  const [typing, setTyping] = useState({})
  const [lightbox, setLightbox] = useState(null)
  const [drag, setDrag] = useState(false)
  const [otherRead, setOtherRead] = useState(null)
  const [reacts, setReacts] = useState(demoMessages ? { [demoMessages[0]?.id]: [{ emoji: '😂', user_id: 'u1' }, { emoji: '😂', user_id: 'u2' }, { emoji: '🔥', user_id: me.id }] } : {})
  const [replyTo, setReplyTo] = useState(null)
  const [editing, setEditing] = useState(null) // { id, text }
  const [reactFor, setReactFor] = useState(null)
  const lastMark = useRef(0)
  const settings = useSettings()
  const isDm = target.kind === 'dm'
  const markRead = () => {
    if (demoMessages || !document.hasFocus()) return
    if (Date.now() - lastMark.current < 1500) return
    lastMark.current = Date.now()
    sb().from('read_state').upsert({ user_id: me.id, target_id: target.id, last_read_at: new Date().toISOString(), private: !getSettings().readReceipts }).then(() => {})
  }
  const listRef = useRef(), fileRef = useRef(), typingCh = useRef(), lastTyping = useRef(0), inputRef = useRef()
  const col = target.kind === 'channel' ? 'channel_id' : 'dm_id'

  // Carrega mensagens e escuta novas
  useEffect(() => {
    if (demoMessages) return
    setMsgs([])
    sb().from('messages').select('*').eq(col, target.id).order('created_at', { ascending: false }).limit(100)
      .then(({ data }) => {
        const list = (data || []).reverse()
        setMsgs(list); markRead()
        if (list.length) sb().from('reactions').select('message_id,user_id,emoji').in('message_id', list.map((m) => m.id)).then(({ data: rs }) => {
          const map = {}; (rs || []).forEach((r) => (map[r.message_id] ||= []).push(r)); setReacts(map)
        })
      })
    setReacts({}); setReplyTo(null); setEditing(null)
    setOtherRead(null)
    if (isDm && target.other) {
      sb().from('read_state').select('last_read_at').eq('target_id', target.id).eq('user_id', target.other.id).maybeSingle()
        .then(({ data }) => data && setOtherRead(data.last_read_at))
    }
    const off = subscribe((m) => {
      if (m.__read) {
        if (m.target_id === target.id && m.user_id !== me.id) setOtherRead((r) => (!r || new Date(m.last_read_at) > new Date(r) ? m.last_read_at : r))
        return
      }
      if (m.__reaction) {
        setReacts((all) => {
          const cur = (all[m.message_id] || []).filter((r) => !(r.user_id === m.user_id && r.emoji === m.emoji))
          return { ...all, [m.message_id]: m.__reaction === 'add' ? [...cur, { emoji: m.emoji, user_id: m.user_id }] : cur }
        })
        return
      }
      if (m.__updated) return setMsgs((l) => l.map((x) => (x.id === m.id ? { ...x, content: m.content, edited_at: m.edited_at } : x)))
      if (m.__deleted) return setMsgs((l) => l.filter((x) => x.id !== m.id))
      if (m[col] === target.id) {
        setMsgs((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]))
        if (m.author_id !== me.id) { lastMark.current = 0; markRead() }
      }
    })
    const onFocus = () => { lastMark.current = 0; markRead() }
    window.addEventListener('focus', onFocus)
    // "fulano está digitando…"
    const ch = sb().channel('typing:' + target.id)
    ch.on('broadcast', { event: 'typing' }, ({ payload }) => {
      if (payload.id === me.id) return
      setTyping((t) => ({ ...t, [payload.id]: Date.now() }))
    }).subscribe()
    typingCh.current = ch
    const iv = setInterval(() => setTyping((t) => Object.fromEntries(Object.entries(t).filter(([, v]) => Date.now() - v < 4000))), 1500)
    inputRef.current?.focus()
    return () => { off(); window.removeEventListener('focus', onFocus); sb().removeChannel(ch); clearInterval(iv); setTyping({}) }
  }, [target.id])

  useEffect(() => { listRef.current && (listRef.current.scrollTop = listRef.current.scrollHeight) }, [msgs.length])

  const send = async (fields) => {
    if (replyTo) { fields = { ...fields, reply_to: replyTo.id }; setReplyTo(null) }
    if (demoMessages) { setMsgs((l) => [...l, { id: Math.random() + '', author_id: me.id, created_at: new Date().toISOString(), ...fields }]); return }
    const { data, error } = await sb().from('messages').insert({ [col]: target.id, author_id: me.id, ...fields }).select().single()
    if (error) return alert('Erro ao enviar: ' + error.message)
    setMsgs((l) => (l.some((x) => x.id === data.id) ? l : [...l, data]))
  }
  const sendText = () => {
    const t = applyShortcuts(text.trim())
    if (!t) return
    setText(''); send({ content: t })
  }
  const sendFiles = async (files) => {
    setBusy(true)
    try {
      for (const f of files) {
        const up = await uploadFile(me.id, f, undefined, { limitMB: uploadLimitMB(me) })
        await send({ attachment_url: up.url, attachment_type: up.type, attachment_name: up.name, content: null })
      }
    } catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  const onKey = (e) => {
    if (e.key === 'Escape' && replyTo) { setReplyTo(null); return }
    if (e.key === 'ArrowUp' && !text) {
      const last = [...msgs].reverse().find((x) => x.author_id === me.id && x.content && !parseSpecial(x.content))
      if (last) { e.preventDefault(); setEditing({ id: last.id, text: last.content }); return }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendText(); return }
    if (getSettings().sendTyping && Date.now() - lastTyping.current > 2500 && typingCh.current) {
      lastTyping.current = Date.now()
      typingCh.current.send({ type: 'broadcast', event: 'typing', payload: { id: me.id } })
    }
  }
  const toggleReact = async (m, emoji) => {
    setReactFor(null)
    const mineR = (reacts[m.id] || []).some((r) => r.user_id === me.id && r.emoji === emoji)
    setReacts((all) => {
      const cur = (all[m.id] || []).filter((r) => !(r.user_id === me.id && r.emoji === emoji))
      return { ...all, [m.id]: mineR ? cur : [...cur, { emoji, user_id: me.id }] }
    })
    if (demoMessages) return
    if (mineR) await sb().from('reactions').delete().match({ message_id: m.id, user_id: me.id, emoji })
    else await sb().from('reactions').insert({ message_id: m.id, user_id: me.id, emoji })
  }
  const saveEdit = async () => {
    const t = applyShortcuts(editing.text.trim())
    if (!t) return
    const id = editing.id
    setEditing(null)
    setMsgs((l) => l.map((x) => (x.id === id ? { ...x, content: t, edited_at: new Date().toISOString() } : x)))
    if (!demoMessages) await sb().from('messages').update({ content: t, edited_at: new Date().toISOString() }).eq('id', id)
  }
  const jumpTo = (id) => {
    const el = listRef.current?.querySelector(`[data-mid="${id}"]`)
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200) }
  }
  const snippet = (m) => {
    if (!m) return 'Mensagem apagada'
    const sp = parseSpecial(m.content)
    if (sp?.kind === 'sticker') return 'Figurinha'
    if (m.attachment_url && !m.content) return m.attachment_type?.startsWith('image/') ? '📷 Foto' : '📎 Arquivo'
    return (m.content || '').slice(0, 90)
  }
  const del = async (m) => {
    if (!confirm('Apagar esta mensagem?')) return
    setMsgs((l) => l.filter((x) => x.id !== m.id))
    if (!demoMessages) await sb().from('messages').delete().eq('id', m.id)
  }

  const rows = useMemo(() => msgs.map((m, i) => {
    const prev = msgs[i - 1]
    const special = parseSpecial(m.content)
    const grouped = prev && prev.author_id === m.author_id && !parseSpecial(prev.content)?.kind?.match(/nudge|call/) &&
      !special?.kind?.match(/nudge|call/) && new Date(m.created_at) - new Date(prev.created_at) < 5 * 60 * 1000
    return { m, special, grouped }
  }), [msgs])

  const typers = Object.keys(typing).map((id) => displayName(profiles[id]))
  const placeholder = 'Mensagem'
  const isGroup = target.kind === 'channel'
  useEffect(() => {
    if (!reactFor) return
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest?.('.msg-actions')) setReactFor(null) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [reactFor])
  const list = settings.msgStyle === 'lista' || (settings.msgStyle !== 'balao' && isGroup) // lista = avatar + nome em cada mensagem
  const hm = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const dayLabel = (iso) => {
    const d = new Date(iso), now = new Date(), y = new Date(); y.setDate(now.getDate() - 1)
    if (d.toDateString() === now.toDateString()) return 'Hoje'
    if (d.toDateString() === y.toDateString()) return 'Ontem'
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' })
  }

  return (
    <div className="chat" onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); e.dataTransfer.files.length && sendFiles([...e.dataTransfer.files]) }}>
      <div className="chat-head">
        {isGroup ? <span className="ch-ico round">{Icon.hash}</span> : <Avatar p={target.other} size={40} status={target.otherStatus} onClick={() => onOpenProfile(target.other.id)} />}
        <div className="chat-title">
          <b>{target.title}<Badges p={target.other} /></b>
          <span>{typers.length ? <em className="typing-inline">{isGroup ? typers.join(', ') + ' digitando…' : 'digitando…'}</em> : target.game ? <span className="game-line">🎮 Jogando <b>{target.game.name}</b></span> : (target.subtitle || (isGroup ? 'canal de texto' : ''))}</span>
        </div>
        <div className="head-actions">{headerExtra}</div>
      </div>
      {children}
      <div className={"messages wallpaper" + (list ? " list-mode" : "")} ref={listRef}>
        <div className="day-pill intro">{isGroup ? `🔒 Começo do canal #${target.title}` : '🔒 Começo da sua conversa privada'}</div>
        {rows.map(({ m, special }, i) => {
          const prev = rows[i - 1]?.m
          const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString()
          const a = profiles[m.author_id] || { username: '…' }
          const mine = m.author_id === me.id
          const sys = special?.kind === 'nudge' || special?.kind === 'call'
          const prevSys = prev && ['nudge', 'call'].includes(parseSpecial(prev.content)?.kind)
          const cont = !newDay && prev && !prevSys && !sys && prev.author_id === m.author_id && new Date(m.created_at) - new Date(prev.created_at) < 5 * 60 * 1000
          const sticker = special?.kind === 'sticker'
          const img = m.attachment_url && m.attachment_type?.startsWith('image/')
          return (
            <div key={m.id}>
              {newDay && <div className="day-pill">{dayLabel(m.created_at)}</div>}
              {special?.kind === 'nudge' ? (
                <div className="sys-pill nudge">⚡ <b>{mine ? 'Você' : displayName(a)}</b> {mine ? 'chamou a atenção' : 'chamou sua atenção!'} · {hm(m.created_at)}</div>
              ) : special?.kind === 'call' ? (
                <div className="sys-pill call">📞 <b>{mine ? 'Você' : displayName(a)}</b> iniciou uma chamada · {hm(m.created_at)}
                  <button className="btn small primary" onClick={onJoinCall}>Entrar</button></div>
              ) : (
                <div className={'row ' + (list ? 'in lm' : mine ? 'out' : 'in') + (cont && !m.reply_to ? ' cont' : '')} data-mid={m.id}>
                  {(list || (isGroup && !mine)) && (cont && !m.reply_to ? <span className="av-space">{list && <span className="lm-time">{hm(m.created_at)}</span>}</span> : <Avatar p={a} size={list ? 40 : 32} onClick={() => onOpenProfile(m.author_id)} />)}
                  <div className={'bubble' + (sticker ? ' sticker' : '') + (img && !m.content ? ' media' : '') + (cont ? '' : ' tail')}>
                    {list ? (!cont || m.reply_to) && (
                      <div className="lm-head"><b className={"sender " + (nameFx(a) || "")} style={{ color: a.name_color || undefined }} onClick={() => onOpenProfile(m.author_id)}>{displayName(a)}<Badges p={a} /></b><span>{dayLabel(m.created_at) === 'Hoje' ? '' : dayLabel(m.created_at) + ' '}{hm(m.created_at)}</span></div>
                    ) : isGroup && !mine && !cont && !sticker && (
                      <b className={"sender " + (nameFx(a) || "")} style={{ color: a.name_color || undefined }} onClick={() => onOpenProfile(m.author_id)}>{displayName(a)}<Badges p={a} /></b>
                    )}
                    {m.reply_to && (() => { const q = msgs.find((x) => x.id === m.reply_to); const qa = q && profiles[q.author_id]; return (
                      <button className="quote" onClick={() => jumpTo(m.reply_to)}>
                        <b style={{ color: qa?.name_color || undefined }}>{q ? (q.author_id === me.id ? 'Você' : displayName(qa)) : '…'}</b>
                        <span>{q ? snippet(q) : 'Mensagem antiga'}</span>
                      </button>) })()}
                    {img && <LazyImg src={m.attachment_url} onOpen={() => setLightbox(m.attachment_url)} />}
                    {m.attachment_url && m.attachment_type?.startsWith('video/') && <video className="msg-img" src={m.attachment_url} controls />}
                    {m.attachment_url && !img && !m.attachment_type?.startsWith('video/') && <a className="msg-file" href={m.attachment_url} target="_blank" rel="noreferrer">📎 {m.attachment_name || 'arquivo'}</a>}
                    {sticker ? (special.value.startsWith('emoji:') ? <div className="sticker-emoji"><Emoji e={special.value.slice(6)} /></div> : <img className="sticker-img" src={special.value} alt="figurinha" />)
                      : editing?.id === m.id ? (
                        <div className="edit-box">
                          <textarea autoFocus value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit() } if (e.key === 'Escape') setEditing(null) }} />
                          <span>Enter para salvar · Esc para cancelar</span>
                        </div>
                      ) : m.content && <RichText text={m.content} />}
                    <span className="meta">{m.edited_at && <em className="edited">editada</em>}{hm(m.created_at)}{mine && (isGroup ? <i className="ticks single">✓</i>
                      : <i className={'ticks' + (settings.readReceipts && otherRead && new Date(otherRead) >= new Date(m.created_at) ? ' read' : '')} title={settings.readReceipts && otherRead && new Date(otherRead) >= new Date(m.created_at) ? 'Lida' : 'Entregue'}>✓✓</i>)}</span>
                  </div>
                  <div className={"msg-actions" + (reactFor === m.id ? " open" : "")}>
                    <button title="Reagir" onClick={() => setReactFor(reactFor === m.id ? null : m.id)}>😊</button>
                    <button title="Responder" onClick={() => { setReplyTo(m); inputRef.current?.focus() }}>↩️</button>
                    {mine && m.content && !special && <button title="Editar" onClick={() => setEditing({ id: m.id, text: m.content })}>✏️</button>}
                    {img && <button title="Salvar como figurinha" onClick={() => onSaveSticker(m.attachment_url)}>⭐</button>}
                    {mine && <button title="Apagar" onClick={() => del(m)}>🗑️</button>}
                    {reactFor === m.id && <div className="quick-react">{QUICK.map((e) => <button key={e} onClick={() => { toggleReact(m, e); setReactFor(null) }}><Emoji e={e} /></button>)}</div>}
                  </div>
                </div>
              )}
              {(reacts[m.id] || []).length > 0 && (
                <div className={'reacts ' + (list ? 'in lm-indent' : (mine ? 'out' : 'in') + (isGroup && !mine ? ' indent' : ''))}>
                  {Object.entries((reacts[m.id] || []).reduce((acc, r) => { (acc[r.emoji] ||= []).push(r.user_id); return acc }, {})).map(([e, users]) => (
                    <button key={e} className={'react-chip' + (users.includes(me.id) ? ' mine' : '')} onClick={() => toggleReact(m, e)}
                      title={users.map((u) => (u === me.id ? 'Você' : displayName(profiles[u]))).join(', ')}><Emoji e={e} /> <b>{users.length}</b></button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="composer-wrap">
        {picker && <Picker tab={picker} setTab={setPicker} onClose={() => setPicker(null)} myStickers={myStickers} onAddSticker={onAddSticker}
          onEmoji={(e) => { setText((t) => t + e); inputRef.current?.focus() }}
          onSticker={(s) => { setPicker(null); send({ content: SPECIAL.sticker(s) }) }} />}
        {replyTo && <div className="reply-bar"><div><b>Respondendo a {replyTo.author_id === me.id ? 'você mesmo' : displayName(profiles[replyTo.author_id])}</b><span>{snippet(replyTo)}</span></div>
          <button className="icon-btn" onClick={() => setReplyTo(null)}>✕</button></div>}
        <div className="composer">
          <div className="composer-box">
            <button className="icon-btn picker-toggle" title="Emoticons" onClick={() => setPicker(picker === 'emoji' ? null : 'emoji')}>{Icon.smile}</button>
            <button className="icon-btn picker-toggle" title="Figurinhas" onClick={() => setPicker(picker === 'pack' || picker === 'mine' ? null : 'pack')}>{Icon.sticker}</button>
            <textarea ref={inputRef} rows={1} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
              onPaste={(e) => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); sendFiles(fs) } }} />
            {onNudge && <button className="icon-btn nudge-btn" title="Chamar atenção (treme a tela do amigo)" onClick={onNudge}>{Icon.zap}</button>}
            <button className="icon-btn" title="Enviar imagem ou arquivo" onClick={() => fileRef.current.click()} disabled={busy}>{busy ? '⏳' : Icon.clip}</button>
            <input ref={fileRef} type="file" multiple hidden onChange={(e) => { sendFiles([...e.target.files]); e.target.value = '' }} />
          </div>
          <button className={'send-btn' + (text.trim() ? ' on' : '')} title="Enviar" onClick={sendText}>{Icon.send}</button>
        </div>
      </div>
      {drag && <div className="drop-hint">Solte para enviar</div>}
      {lightbox && <div className="lightbox" onClick={() => setLightbox(null)}><img src={lightbox} alt="" /></div>}
    </div>
  )
}
