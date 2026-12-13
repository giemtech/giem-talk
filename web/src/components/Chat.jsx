import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar, Icon } from './ui'
import {
  sb, uploadFile, applyShortcuts, parseSpecial, timeLabel, displayName, EMOJIS, STICKER_PACK, SPECIAL,
} from '../lib/core'

const URL_RE = /(https?:\/\/[^\s]+)/g
function RichText({ text }) {
  const emojiOnly = /^(\p{Extended_Pictographic}|️|‍|\s){1,12}$/u.test(text) && [...text.matchAll(/\p{Extended_Pictographic}/gu)].length <= 3
  return (
    <div className={'msg-text' + (emojiOnly ? ' jumbo' : '')}>
      {text.split(URL_RE).map((part, i) => /^https?:\/\//.test(part)
        ? <a key={i} href={part} target="_blank" rel="noreferrer">{part}</a>
        : <span key={i}>{part}</span>)}
    </div>
  )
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
      {tab === 'emoji' && <div className="emoji-grid">{EMOJIS.map((e) => <button key={e} onClick={() => onEmoji(e)}>{e}</button>)}</div>}
      {tab === 'pack' && <div className="sticker-grid">{STICKER_PACK.map((e) => <button key={e} className="st-emoji" onClick={() => onSticker('emoji:' + e)}>{e}</button>)}</div>}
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

export default function Chat({ target, me, profiles, subscribe, demoMessages, onOpenProfile, onJoinCall, headerExtra, myStickers, onAddSticker, onSaveSticker, children }) {
  const [msgs, setMsgs] = useState(demoMessages || [])
  const [text, setText] = useState('')
  const [picker, setPicker] = useState(null)
  const [busy, setBusy] = useState(false)
  const [typing, setTyping] = useState({})
  const [lightbox, setLightbox] = useState(null)
  const [drag, setDrag] = useState(false)
  const listRef = useRef(), fileRef = useRef(), typingCh = useRef(), lastTyping = useRef(0), inputRef = useRef()
  const col = target.kind === 'channel' ? 'channel_id' : 'dm_id'

  // Carrega mensagens e escuta novas
  useEffect(() => {
    if (demoMessages) return
    setMsgs([])
    sb().from('messages').select('*').eq(col, target.id).order('created_at', { ascending: false }).limit(100)
      .then(({ data }) => setMsgs((data || []).reverse()))
    const off = subscribe((m) => {
      if (m.__deleted) return setMsgs((l) => l.filter((x) => x.id !== m.id))
      if (m[col] === target.id) setMsgs((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]))
    })
    // "fulano está digitando…"
    const ch = sb().channel('typing:' + target.id)
    ch.on('broadcast', { event: 'typing' }, ({ payload }) => {
      if (payload.id === me.id) return
      setTyping((t) => ({ ...t, [payload.id]: Date.now() }))
    }).subscribe()
    typingCh.current = ch
    const iv = setInterval(() => setTyping((t) => Object.fromEntries(Object.entries(t).filter(([, v]) => Date.now() - v < 4000))), 1500)
    inputRef.current?.focus()
    return () => { off(); sb().removeChannel(ch); clearInterval(iv); setTyping({}) }
  }, [target.id])

  useEffect(() => { listRef.current && (listRef.current.scrollTop = listRef.current.scrollHeight) }, [msgs.length])

  const send = async (fields) => {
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
        const up = await uploadFile(me.id, f)
        await send({ attachment_url: up.url, attachment_type: up.type, attachment_name: up.name, content: null })
      }
    } catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendText(); return }
    if (Date.now() - lastTyping.current > 2500 && typingCh.current) {
      lastTyping.current = Date.now()
      typingCh.current.send({ type: 'broadcast', event: 'typing', payload: { id: me.id } })
    }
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
  const placeholder = target.kind === 'channel' ? `Conversar em #${target.title}` : `Conversar com ${target.title}`

  return (
    <div className="chat" onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); e.dataTransfer.files.length && sendFiles([...e.dataTransfer.files]) }}>
      <div className="chat-head">
        {target.kind === 'channel' ? <span className="ch-ico">{Icon.hash}</span> : <Avatar p={target.other} size={28} status={target.otherStatus} />}
        <div className="chat-title"><b>{target.title}</b>{target.subtitle && <span>{target.subtitle}</span>}</div>
        <div className="head-actions">{headerExtra}</div>
      </div>
      {children}
      <div className="messages" ref={listRef}>
        <div className="chat-welcome">
          <div className="welcome-ico">{target.kind === 'channel' ? '#' : <Avatar p={target.other} size={72} />}</div>
          <h2>{target.kind === 'channel' ? `Bem-vindo(a) a #${target.title}!` : target.title}</h2>
          <p>{target.kind === 'channel' ? 'Este é o começo do canal.' : 'Este é o começo da sua conversa privada.'}</p>
        </div>
        {rows.map(({ m, special, grouped }) => {
          const a = profiles[m.author_id] || { username: '…' }
          const mine = m.author_id === me.id
          if (special?.kind === 'nudge') return (
            <div key={m.id} className="sys-line nudge-line">⚡ <b>{displayName(a)}</b> {mine ? 'chamou a atenção.' : 'chamou sua atenção!'}<span>{timeLabel(m.created_at)}</span></div>
          )
          if (special?.kind === 'call') return (
            <div key={m.id} className="sys-line call-line">📞 <b>{displayName(a)}</b> iniciou uma chamada.
              <button className="btn small primary" onClick={onJoinCall}>Entrar na chamada</button><span>{timeLabel(m.created_at)}</span></div>
          )
          return (
            <div key={m.id} className={'msg' + (grouped ? ' grouped' : '')}>
              {grouped ? <span className="msg-time-side">{new Date(m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                : <Avatar p={a} size={40} onClick={() => onOpenProfile(m.author_id)} />}
              <div className="msg-body">
                {!grouped && <div className="msg-head"><b style={{ color: a.name_color || undefined }} onClick={() => onOpenProfile(m.author_id)}>{displayName(a)}</b>{a.is_bot && <span className="bot-tag">BOT</span>}<span>{timeLabel(m.created_at)}</span></div>}
                {special?.kind === 'sticker' ? (
                  special.value.startsWith('emoji:') ? <div className="sticker-emoji">{special.value.slice(6)}</div> : <img className="sticker-img" src={special.value} alt="figurinha" />
                ) : m.content && <RichText text={m.content} />}
                {m.attachment_url && (m.attachment_type?.startsWith('image/')
                  ? <img className="msg-img" src={m.attachment_url} alt="" onClick={() => setLightbox(m.attachment_url)} />
                  : m.attachment_type?.startsWith('video/') ? <video className="msg-img" src={m.attachment_url} controls />
                  : <a className="msg-file" href={m.attachment_url} target="_blank" rel="noreferrer">📎 {m.attachment_name || 'arquivo'}</a>)}
              </div>
              <div className="msg-actions">
                {m.attachment_type?.startsWith('image/') && <button title="Salvar como figurinha" onClick={() => onSaveSticker(m.attachment_url)}>⭐</button>}
                {mine && <button title="Apagar" onClick={() => del(m)}>🗑️</button>}
              </div>
            </div>
          )
        })}
      </div>
      <div className="composer-wrap">
        {picker && <Picker tab={picker} setTab={setPicker} onClose={() => setPicker(null)} myStickers={myStickers} onAddSticker={onAddSticker}
          onEmoji={(e) => { setText((t) => t + e); inputRef.current?.focus() }}
          onSticker={(s) => { setPicker(null); send({ content: SPECIAL.sticker(s) }) }} />}
        <div className="composer">
          <button className="icon-btn" title="Enviar imagem ou arquivo" onClick={() => fileRef.current.click()} disabled={busy}>{busy ? '⏳' : Icon.attach}</button>
          <input ref={fileRef} type="file" multiple hidden onChange={(e) => { sendFiles([...e.target.files]); e.target.value = '' }} />
          <textarea ref={inputRef} rows={1} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
            onPaste={(e) => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); sendFiles(fs) } }} />
          <button className="icon-btn picker-toggle" title="Figurinhas" onClick={() => setPicker(picker === 'pack' || picker === 'mine' ? null : 'pack')}>{Icon.sticker}</button>
          <button className="icon-btn picker-toggle" title="Emoticons" onClick={() => setPicker(picker === 'emoji' ? null : 'emoji')}>{Icon.smile}</button>
        </div>
        <div className="typing">{typers.length > 0 && <><span className="dots"><i /><i /><i /></span> <b>{typers.join(', ')}</b> {typers.length > 1 ? 'estão' : 'está'} digitando…</>}</div>
      </div>
      {drag && <div className="drop-hint">Solte para enviar</div>}
      {lightbox && <div className="lightbox" onClick={() => setLightbox(null)}><img src={lightbox} alt="" /></div>}
    </div>
  )
}
