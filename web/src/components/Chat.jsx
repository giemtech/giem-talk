import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar, Icon, Badges, Emoji, emojify, playWink, askPremium, GameLine, MatchCard } from './ui'
import {
  sb, uploadFile, applyShortcuts, parseSpecial, timeLabel, displayName, EMOJIS, STICKER_PACK, SPECIAL,
  nameFx, uploadLimitMB, WINKS, isPremium, sounds,
} from '../lib/core'
import { useSettings, getSettings } from '../lib/settings'
import { MatchClips } from './Clips'

const URL_RE = /(https?:\/\/[^\s]+)/g
const QUICK = ['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '💜']
function RichText({ text }) {
  const onlyEmotes = /^(\s*\[\[e:[^\]]+\]\]\s*){1,3}$/.test(text)
  const emojiOnly = onlyEmotes || /^(\p{Extended_Pictographic}|️|‍|\s){1,12}$/u.test(text) && [...text.matchAll(/\p{Extended_Pictographic}/gu)].length <= 3
  return (
    <div className={'msg-text' + (emojiOnly ? ' jumbo' : '')}>
      {text.split(/(\[\[e:[^\]]+\]\]|https?:\/\/[^\s]+)/g).filter(Boolean).map((part, i) => /^https?:\/\//.test(part)
        ? <a key={i} href={part} target="_blank" rel="noreferrer">{part}</a>
        : <span key={i}>{part.split(/\[\[e:([^\]]+)\]\]/).map((x, j) => (j % 2 ? <img key={j} className="cemote" src={x} alt="emoticon" /> : emojify(x)))}</span>)}
    </div>
  )
}

function LazyImg({ src, onOpen }) {
  const { autoloadMedia } = useSettings()
  const [show, setShow] = useState(autoloadMedia)
  if (!show) return <button className="img-placeholder" onClick={() => setShow(true)}>🖼️ Toque para carregar a imagem</button>
  return <img className="msg-img" src={src} alt="" loading="lazy" onClick={onOpen} />
}

function Picker({ tab, setTab, onEmoji, onSticker, myStickers, onAddSticker, onClose, myEmotes = [], onAddEmote, onDelEmote, onEmote, prem }) {
  const fileRef = useRef()
  const emoteRef = useRef()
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
        <button className={tab === 'emotes' ? 'on' : ''} onClick={() => setTab('emotes')}>Meus emoticons</button>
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
      {tab === 'emotes' && (
        <div className="emote-tab">
          <p className="muted small">{prem ? 'Crie um atalho, como :furacao:, e escreva ele na mensagem para virar a sua imagem.' : 'Emoticons personalizados são do VUBBY+. Crie atalhos como :furacao: que viram a sua imagem.'}</p>
          <div className="emote-grid">
            <button className="st-add" onClick={() => (prem ? emoteRef.current.click() : askPremium())}>＋<span>Novo</span></button>
            {myEmotes.map((e) => (
              <div key={e.id} className="emote-item" title={':' + e.code + ':'}>
                <button onClick={() => onEmote(e.code)}><img src={e.url} alt="" /></button>
                <span>:{e.code}:</span>
                <i onClick={() => confirm(`Apagar o emoticon :${e.code}:?`) && onDelEmote(e)}>✕</i>
              </div>
            ))}
          </div>
          <input ref={emoteRef} type="file" accept="image/*" hidden onChange={(e) => {
            const f = e.target.files[0]; e.target.value = ''; if (!f) return
            const code = (prompt('Qual o atalho? (só letras, números e _, ex.: furacao)') || '').trim().replace(/^:|:$/g, '').toLowerCase()
            if (!/^[a-z0-9_]{2,20}$/.test(code)) return code && alert('Use de 2 a 20 letras, números ou _.')
            onAddEmote(f, code)
          }} />
        </div>
      )}
    </div>
  )
}

// Jogo da velha: o tabuleiro é calculado a partir das jogadas (mensagens escondidas)
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
function TicTacToe({ gm, moves, me, profiles, onMove }) {
  const X = gm.author_id
  let O = null, board = Array(9).fill(null), turn = 'X', win = null
  for (const mv of moves) {
    const cell = +mv.content.slice(-3, -2)
    const who = mv.author_id
    if (win || board[cell] || isNaN(cell)) continue
    if (turn === 'X' && who !== X) continue
    if (turn === 'O') { if (who === X) continue; if (!O) O = who; else if (who !== O) continue }
    board[cell] = turn
    const line = LINES.find((l) => l.every((i) => board[i] === turn))
    if (line) win = { mark: turn, line }
    turn = turn === 'X' ? 'O' : 'X'
  }
  const full = board.every(Boolean)
  const name = (id) => (id === me.id ? 'Você' : displayName(profiles[id]))
  const myMark = me.id === X ? 'X' : (O ? (me.id === O ? 'O' : null) : 'O')
  const canPlay = !win && !full && myMark === turn && !(me.id === X && turn === 'O')
  const status = win ? `🏆 ${name(win.mark === 'X' ? X : O)} ${win.mark === 'X' ? (X === me.id ? 'ganhou' : 'ganhou') : 'ganhou'}!` : full ? '🤝 Deu velha! Empate.'
    : canPlay ? 'Sua vez!' : `Vez de ${turn === 'X' ? name(X) : O ? name(O) : 'quem aceitar o desafio'}`
  return (
    <div className="ttt">
      <div className="ttt-head"><b>❌⭕ Jogo da velha</b><span>{name(X)} (❌) vs {O ? name(O) : '…'} (⭕)</span></div>
      <div className="ttt-board">{board.map((v, i) => (
        <button key={i} className={(v ? 'v' + v : '') + (win?.line.includes(i) ? ' win' : '')} disabled={!canPlay || !!v} onClick={() => onMove(i)}>
          {v === 'X' ? '❌' : v === 'O' ? '⭕' : ''}</button>
      ))}</div>
      <div className={'ttt-status' + (canPlay ? ' my' : '')}>{status}</div>
    </div>
  )
}

// ---------- Batalha naval (VUBBY+) — mar 8x8, navios 4, 3, 3 e 2; os navios ficam escondidos no servidor ----------
const NAVAL_SHIPS = [4, 3, 3, 2]
function randomFleet() {
  for (let t = 0; t < 200; t++) {
    const used = new Set(), fleet = []
    let ok = true
    for (const l of NAVAL_SHIPS) {
      let placed = false
      for (let k = 0; k < 100 && !placed; k++) {
        const d = Math.random() < 0.5 ? 'h' : 'v', r = Math.floor(Math.random() * 8), c = Math.floor(Math.random() * 8)
        if ((d === 'h' && c + l > 8) || (d === 'v' && r + l > 8)) continue
        const cells = Array.from({ length: l }, (_, i) => r * 8 + c + (d === 'h' ? i : i * 8))
        if (cells.some((x) => used.has(x))) continue
        cells.forEach((x) => used.add(x)); fleet.push({ s: r * 8 + c, d, l }); placed = true
      }
      if (!placed) { ok = false; break }
    }
    if (ok) return fleet
  }
  return null
}
const fleetGroups = (f) => f.map(({ s, d, l }) => Array.from({ length: l }, (_, i) => s + (d === 'h' ? i : i * 8)))
function demoNaval(meId) {
  const ships = [[9, 10, 11, 12], [33, 41, 49], [38, 39, 40].map((x) => x - 2), [60, 61]]
  return { a: meId, b: 'u1', me: 'a', turn: meId, winner: null, ready_a: true, ready_b: true, my_ships: ships,
    shots_a: [[3, false], [18, true], [19, true], [20, false], [44, false], [52, true]], shots_b: [[10, true], [0, false], [27, false], [61, true], [60, true]],
    sunk_a: [[60, 61]], sunk_b: [] }
}
function NavalGame({ gm, moves, me, profiles, demo }) {
  const [st, setSt] = useState(null), [err, setErr] = useState(''), [fleet, setFleet] = useState(() => randomFleet()), [busy, setBusy] = useState(false)
  const load = async () => {
    if (demo) return setSt((x) => x || demoNaval(me.id))
    const { data, error } = await sb().rpc('naval_state', { mid: gm.id })
    if (error) setErr(error.message); else { setSt(data); setErr('') }
  }
  useEffect(() => { load() }, [moves.length])
  const call = async (fn, args) => {
    if (!isPremium(me)) return askPremium()
    setBusy(true); setErr('')
    const { error } = await sb().rpc(fn, { mid: gm.id, ...args }); setBusy(false)
    if (error) setErr(error.message); else { sounds.message?.(); load() }
  }
  const name = (id) => (id === me.id ? 'Você' : id ? displayName(profiles[id]) : '…')
  if (!st) return <div className="naval"><div className="naval-head"><b>🚢 Batalha naval</b></div>{err ? <div className="naval-status">{err}</div> : <div className="loader small" />}</div>
  const role = st.me
  const myShots = role === 'b' ? st.shots_b : st.shots_a, theirShots = role === 'b' ? st.shots_a : st.shots_b
  const mySunk = (role === 'b' ? st.sunk_b : st.sunk_a) || [], enemySunk = (role === 'b' ? st.sunk_a : st.sunk_b) || []
  const meReady = role === 'a' ? st.ready_a : role === 'b' ? st.ready_b : false
  const bothReady = st.ready_a && st.ready_b
  const myTurn = bothReady && !st.winner && st.turn === me.id
  const setupShips = !meReady && role && fleet ? fleetGroups(fleet) : null
  const shipCells = new Set((setupShips || st.my_ships || []).flat())
  const hitMap = (shots) => Object.fromEntries((shots || []).map(([c, h]) => [c, h]))
  const sunkSet = (groups) => new Set(groups.flat())
  const Grid = ({ ships, shots, sunk, onShoot, label }) => {
    const hm = hitMap(shots), sk = sunkSet(sunk)
    return (
      <div className="naval-sea"><span>{label}</span>
        <div className="naval-grid">{Array.from({ length: 64 }, (_, i) => {
          const shot = i in hm, hit = hm[i]
          return <button key={i} disabled={!onShoot || shot || busy} onClick={() => onShoot?.(i)}
            className={(ships?.has(i) ? 'ship ' : '') + (shot ? (hit ? 'hit ' : 'miss ') : '') + (sk.has(i) ? 'sunk ' : '') + (onShoot && !shot ? 'aim' : '')}>
            {shot ? (hit ? '💥' : '•') : ''}</button>
        })}</div>
      </div>
    )
  }
  const lastHit = myShots?.length && myShots.at(-1)[1] && st.turn === me.id
  const status = st.winner ? (st.winner === me.id ? '🏆 Você afundou todos os navios! Vitória!' : `🏆 ${name(st.winner)} venceu!`)
    : !st.b ? (role === 'a' ? 'Esperando alguém aceitar o desafio…' : 'Aceite o desafio para jogar')
    : !bothReady ? (role && !meReady ? 'Posicione seus navios e toque em Pronto' : `Esperando ${name(!st.ready_a ? st.a : st.b)} posicionar os navios…`)
    : myTurn ? (lastHit ? '💥 Acertou! Atire de novo no mar inimigo' : 'Sua vez! Atire no mar inimigo') : `Vez de ${name(st.turn)}`
  return (
    <div className="naval">
      <div className="naval-head"><b>🚢 Batalha naval</b><span>{name(st.a)} vs {st.b ? name(st.b) : '…'}</span></div>
      {!role && !st.b && st.a !== me.id && <button className="btn primary small" disabled={busy} onClick={() => call('naval_join')}>⚓ Aceitar desafio</button>}
      {role && !meReady && st.b !== null && (
        <div className="naval-setup">
          <Grid ships={shipCells} shots={[]} sunk={[]} label="Seus navios (4, 3, 3 e 2)" />
          <div className="row"><button className="btn ghost small" onClick={() => setFleet(randomFleet())}>🔀 Sortear de novo</button>
            <button className="btn primary small" disabled={busy} onClick={() => demo ? setSt({ ...st, ready_a: true }) : call('naval_place', { ships: fleet })}>✅ Pronto</button></div>
        </div>)}
      {role && !meReady && st.b === null && <Grid ships={shipCells} shots={[]} sunk={[]} label="Seus navios" />}
      {(meReady || !role) && st.b && (
        <div className="naval-boards">
          {role ? <>
            <Grid ships={shipCells} shots={theirShots} sunk={mySunk} label="Seu mar" />
            <Grid shots={myShots} sunk={enemySunk} label="Mar inimigo" onShoot={myTurn ? (c) => demo ? setSt({ ...st, shots_a: [...st.shots_a, [c, Math.random() < 0.3]] }) : call('naval_shoot', { cell: c }) : null} />
          </> : <>
            <Grid shots={st.shots_b} sunk={st.sunk_a} label={'Mar de ' + name(st.a)} />
            <Grid shots={st.shots_a} sunk={st.sunk_b} label={'Mar de ' + name(st.b)} />
          </>}
        </div>)}
      <div className={'naval-status' + (myTurn || (role && !meReady && st.b) ? ' my' : '')}>{status}</div>
      {err && <div className="error small">{err}</div>}
    </div>
  )
}

export default function Chat({ target, me, profiles, subscribe, demoMessages, onOpenProfile, onJoinCall, headerExtra, titleExtra, myStickers, onAddSticker, onSaveSticker, onNudge, myEmotes, onAddEmote, onDelEmote, shareTargets = [], onShareTo, blocked, canModerate, onReport, children }) {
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
  const [extras, setExtras] = useState(false)
  const [shareMatch, setShareMatch] = useState(null)
  const [shared, setShared] = useState(null)
  const [side, setSide] = useState(null) // 'pins' | 'topics' | 'search' | { thread: id }
  const [q, setQ] = useState('')
  const [found, setFound] = useState(null)
  const [threadText, setThreadText] = useState('')
  useEffect(() => { setSide(null); setQ(''); setFound(null) }, [target.id])
  const pinned = msgs.filter((m) => m.pinned_at).sort((a, b) => new Date(b.pinned_at) - new Date(a.pinned_at))
  const threadsOf = useMemo(() => { const t = {}; msgs.forEach((m) => { if (m.thread_id) (t[m.thread_id] ||= []).push(m) }); return t }, [msgs])
  const topics = msgs.filter((m) => threadsOf[m.id]).sort((a, b) => new Date(threadsOf[b.id].at(-1).created_at) - new Date(threadsOf[a.id].at(-1).created_at))
  const togglePin = async (m) => {
    if (demoMessages) return setMsgs((l) => l.map((x) => (x.id === m.id ? { ...x, pinned_at: x.pinned_at ? null : new Date().toISOString() } : x)))
    const { data, error } = await sb().rpc('toggle_pin', { mid: m.id })
    if (error) return alert(error.message)
    setMsgs((l) => l.map((x) => (x.id === m.id ? { ...x, pinned_at: data } : x)))
  }
  const doSearch = async (e) => {
    e?.preventDefault()
    const term = q.trim(); if (term.length < 2) return setFound(null)
    const local = msgs.filter((m) => m.content && !parseSpecial(m.content) && m.content.toLowerCase().includes(term.toLowerCase()))
    if (demoMessages) return setFound(local.reverse())
    const { data } = await sb().from('messages').select('*').eq(col, target.id).ilike('content', `%${term.replace(/[%_]/g, '')}%`).not('content', 'like', '[[%').order('created_at', { ascending: false }).limit(50)
    setFound(data || local.reverse())
  }
  const openAt = (m) => { if (m.thread_id) setSide({ thread: m.thread_id }); else jumpTo(m.id) }
  const sendThread = () => {
    const t = applyShortcuts(threadText.trim()); if (!t || !side?.thread) return
    setThreadText(''); send({ content: t, thread_id: side.thread })
  }
  useEffect(() => {
    if (!extras) return
    const h = (e) => !e.target.closest?.('.extras, .extras-toggle') && setExtras(false)
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h)
  }, [extras])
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
      if (m.__updated) return setMsgs((l) => l.map((x) => (x.id === m.id ? { ...x, content: m.content, edited_at: m.edited_at, pinned_at: m.pinned_at, pinned_by: m.pinned_by } : x)))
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
    if (replyTo && !fields.thread_id) { fields = { ...fields, reply_to: replyTo.id }; setReplyTo(null) }
    if (demoMessages) { setMsgs((l) => [...l, { id: Math.random() + '', author_id: me.id, created_at: new Date().toISOString(), ...fields }]); return }
    const { data, error } = await sb().from('messages').insert({ [col]: target.id, author_id: me.id, ...fields }).select().single()
    if (error) return alert('Erro ao enviar: ' + error.message)
    setMsgs((l) => (l.some((x) => x.id === data.id) ? l : [...l, data]))
  }
  const sendText = () => {
    let t = applyShortcuts(text.trim())
    // emoticons personalizados: :nome: vira a imagem
    if (myEmotes?.length && isPremium(me)) t = t.replace(/:([a-z0-9_]{2,20}):/gi, (all, c) => { const e = myEmotes.find((x) => x.code.toLowerCase() === c.toLowerCase()); return e ? `[[e:${e.url}]]` : all })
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
    if (!demoMessages) { const { error } = await sb().from('messages').delete().eq('id', m.id); if (error) alert(error.message) }
  }

  const rows = useMemo(() => msgs.filter((m) => parseSpecial(m.content)?.kind !== 'move' && !m.thread_id && !blocked?.has(m.author_id)).map((m, i, arr) => {
    const prev = arr[i - 1]
    const special = parseSpecial(m.content)
    const grouped = prev && prev.author_id === m.author_id && !parseSpecial(prev.content)?.kind?.match(/nudge|call/) &&
      !special?.kind?.match(/nudge|call/) && new Date(m.created_at) - new Date(prev.created_at) < 5 * 60 * 1000
    return { m, special, grouped }
  }), [msgs, blocked])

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
          <span>{typers.length ? <em className="typing-inline">{isGroup ? typers.join(', ') + ' digitando…' : 'digitando…'}</em> : target.game ? <GameLine game={target.game} /> : (target.subtitle || (isGroup ? 'canal de texto' : ''))}</span>
        </div>
        {titleExtra}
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
          const sys = ['nudge', 'call', 'wink', 'game', 'match'].includes(special?.kind)
          const prevSys = prev && ['nudge', 'call', 'wink', 'game', 'match'].includes(parseSpecial(prev.content)?.kind)
          const cont = !newDay && prev && !prevSys && !sys && prev.author_id === m.author_id && new Date(m.created_at) - new Date(prev.created_at) < 5 * 60 * 1000
          const sticker = special?.kind === 'sticker'
          const img = m.attachment_url && m.attachment_type?.startsWith('image/')
          return (
            <div key={m.id}>
              {newDay && <div className="day-pill">{dayLabel(m.created_at)}</div>}
              {special?.kind === 'match' ? (() => {
                let mm = null; try { mm = JSON.parse(special.value) } catch { /* inválido */ }
                return mm ? <><div className={'match-row ' + (list ? 'lm' : mine ? 'out' : 'in')}>{(list || (isGroup && !mine)) && <Avatar p={a} size={list ? 40 : 32} onClick={() => onOpenProfile(m.author_id)} />}<MatchCard m={mm} onShare={a.is_bot && onShareTo ? () => setShareMatch(SPECIAL.match({ ...mm, clips: undefined })) : undefined} />{isGroup && <span className="mc-by">{displayName(a)} · {hm(m.created_at)}</span>}</div>
                  {a.is_bot && mm.clips?.length > 0 && <MatchClips clips={mm.clips} me={me} targets={shareTargets} />}</> : null
              })() : special?.kind === 'wink' ? (
                <div className="sys-pill wink">✨ <b>{mine ? 'Você' : displayName(a)}</b> {mine ? 'mandou' : 'te mandou'} uma animação: <b>{WINKS.find((w) => w[0] === special.value)?.[1] || 'Animação'}</b> · {hm(m.created_at)}
                  <button className="btn small ghost" onClick={() => playWink(special.value)}>▶ Ver</button></div>
              ) : special?.kind === 'game' ? (
                special.value === 'naval'
                  ? <NavalGame gm={m} moves={msgs.filter((x) => x.content?.startsWith('[[move:' + m.id + ':'))} me={me} profiles={profiles} demo={!!demoMessages} />
                  : <TicTacToe gm={m} moves={msgs.filter((x) => x.content?.startsWith('[[move:' + m.id + ':'))} me={me} profiles={profiles}
                  onMove={(cell) => { if (!isPremium(me)) return askPremium(); send({ content: SPECIAL.move(m.id, cell) }) }} />
              ) : special?.kind === 'nudge' ? (
                <div className="sys-pill nudge">⚡ <b>{mine ? 'Você' : displayName(a)}</b> {mine ? (isGroup ? 'chamou a atenção do canal' : 'chamou a atenção') : (isGroup ? 'chamou a atenção de todo mundo!' : 'chamou sua atenção!')} · {hm(m.created_at)}</div>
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
                    <button title="Abrir tópico (conversa paralela sobre esta mensagem)" onClick={() => setSide({ thread: m.id })}>🧵</button>
                    <button title={m.pinned_at ? 'Desafixar' : 'Fixar mensagem'} onClick={() => togglePin(m)}>{m.pinned_at ? '📍' : '📌'}</button>
                    {mine && m.content && !special && <button title="Editar" onClick={() => setEditing({ id: m.id, text: m.content })}>✏️</button>}
                    {img && <button title="Salvar como figurinha" onClick={() => onSaveSticker(m.attachment_url)}>⭐</button>}
                    {(mine || canModerate) && <button title={mine ? 'Apagar' : 'Apagar (moderação)'} onClick={() => del(m)}>🗑️</button>}
                    {!mine && onReport && !a.is_bot && <button title="Denunciar" onClick={() => onReport(m)}>🚩</button>}
                    {reactFor === m.id && <div className="quick-react">{QUICK.map((e) => <button key={e} onClick={() => { toggleReact(m, e); setReactFor(null) }}><Emoji e={e} /></button>)}</div>}
                  </div>
                </div>
              )}
              {(threadsOf[m.id] || m.pinned_at) && (
                <div className={'msg-extra ' + (list ? 'lm-indent' : mine ? 'out' : 'in' + (isGroup ? ' indent' : ''))}>
                  {m.pinned_at && <span className="pin-tag">📌 fixada</span>}
                  {threadsOf[m.id] && <button className="thread-link" onClick={() => setSide({ thread: m.id })}>
                    <span className="tl-avs">{[...new Set(threadsOf[m.id].map((x) => x.author_id))].slice(0, 3).map((id) => <Avatar key={id} p={profiles[id] || {}} size={18} />)}</span>
                    <b>{threadsOf[m.id].length} {threadsOf[m.id].length === 1 ? 'resposta' : 'respostas'}</b><span>última {hm(threadsOf[m.id].at(-1).created_at)}</span></button>}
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
          myEmotes={myEmotes} onAddEmote={onAddEmote} onDelEmote={onDelEmote} prem={isPremium(me)}
          onEmote={(code) => { setText((t) => (t && !t.endsWith(' ') ? t + ' ' : t) + ':' + code + ': '); inputRef.current?.focus() }}
          onEmoji={(e) => { setText((t) => t + e); inputRef.current?.focus() }}
          onSticker={(s) => { setPicker(null); send({ content: SPECIAL.sticker(s) }) }} />}
        {extras && <div className="extras" onMouseDown={(e) => e.stopPropagation()}>
          <div className="ex-head"><b>✨ Animações</b>{!isPremium(me) && <span className="prem-pill">VUBBY+</span>}</div>
          <div className="ex-winks">{WINKS.map(([id, name, emo]) => (
            <button key={id} title={name} onClick={() => { if (!isPremium(me)) return askPremium(); setExtras(false); send({ content: SPECIAL.wink(id) }); playWink(id) }}>
              <Emoji e={emo} /><span>{name}</span></button>
          ))}</div>
          <div className="ex-head"><b>🎮 Jogos</b>{!isPremium(me) && <span className="prem-pill">VUBBY+</span>}</div>
          <button className="ex-game" onClick={() => { if (!isPremium(me)) return askPremium(); setExtras(false); send({ content: SPECIAL.game('velha') }) }}>
            <span className="ex-ttt">❌⭕</span><div><b>Jogo da velha</b><span>{isGroup ? 'Quem jogar primeiro vira seu adversário' : 'Desafie seu amigo'}</span></div></button>
          <button className="ex-game" onClick={() => { if (!isPremium(me)) return askPremium(); setExtras(false); send({ content: SPECIAL.game('naval') }) }}>
            <span className="ex-ttt">🚢💥</span><div><b>Batalha naval</b><span>{isGroup ? 'Quem aceitar primeiro joga com você' : 'Afunde os navios do seu amigo'}</span></div></button>
        </div>}
        {replyTo && <div className="reply-bar"><div><b>Respondendo a {replyTo.author_id === me.id ? 'você mesmo' : displayName(profiles[replyTo.author_id])}</b><span>{snippet(replyTo)}</span></div>
          <button className="icon-btn" onClick={() => setReplyTo(null)}>✕</button></div>}
        <div className="chat-tools">
          <button className={side === 'pins' ? 'on' : ''} onClick={() => setSide(side === 'pins' ? null : 'pins')}>📌 Fixadas{pinned.length ? <b>{pinned.length}</b> : null}</button>
          <button className={side === 'topics' || side?.thread ? 'on' : ''} onClick={() => setSide(side === 'topics' ? null : 'topics')}>🧵 Tópicos{topics.length ? <b>{topics.length}</b> : null}</button>
          <button className={side === 'search' ? 'on' : ''} onClick={() => setSide(side === 'search' ? null : 'search')}>🔍 Buscar</button>
        </div>
        <div className="composer">
          <div className="composer-box">
            <button className="icon-btn picker-toggle" title="Emoticons" onClick={() => setPicker(picker === 'emoji' ? null : 'emoji')}>{Icon.smile}</button>
            <button className="icon-btn picker-toggle" title="Figurinhas" onClick={() => setPicker(picker === 'pack' || picker === 'mine' ? null : 'pack')}>{Icon.sticker}</button>
            <textarea ref={inputRef} rows={1} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
              onPaste={(e) => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); sendFiles(fs) } }} />
            {onNudge && <button className="icon-btn nudge-btn" title={isGroup ? "Chamar atenção do canal (treme a tela de todos)" : "Chamar atenção (treme a tela do amigo)"} onClick={onNudge}>{Icon.zap}</button>}
            <button className="icon-btn extras-toggle" title="Animações e jogos" onClick={() => setExtras(!extras)}>✨</button>
            <button className="icon-btn" title="Enviar imagem ou arquivo" onClick={() => fileRef.current.click()} disabled={busy}>{busy ? '⏳' : Icon.clip}</button>
            <input ref={fileRef} type="file" multiple hidden onChange={(e) => { sendFiles([...e.target.files]); e.target.value = '' }} />
          </div>
          <button className={'send-btn' + (text.trim() ? ' on' : '')} title="Enviar" onClick={sendText}>{Icon.send}</button>
        </div>
      </div>
      {side && (
        <div className="side-panel">
          <div className="sp2-head">
            <b>{side === 'pins' ? '📌 Mensagens fixadas' : side === 'topics' ? '🧵 Tópicos' : side === 'search' ? '🔍 Buscar nesta conversa' : '🧵 Tópico'}</b>
            {side?.thread && <button className="link" onClick={() => setSide('topics')}>todos</button>}
            <button className="icon-btn" onClick={() => setSide(null)}>✕</button>
          </div>
          {side === 'search' && <form className="sp2-search" onSubmit={doSearch}><input autoFocus value={q} placeholder="Digite e aperte Enter" onChange={(e) => setQ(e.target.value)} /></form>}
          <div className="sp2-body">
            {(side === 'pins' ? pinned : side === 'topics' ? topics : side === 'search' ? (found || []) : []).map((m) => (
              <button key={m.id} className="sp2-item" onClick={() => (side === 'topics' ? setSide({ thread: m.id }) : openAt(m))}>
                <Avatar p={profiles[m.author_id] || {}} size={28} />
                <div><b>{displayName(profiles[m.author_id])} <span>{dayLabel(m.created_at)} {hm(m.created_at)}</span></b>
                  <p>{snippet(m)}</p>
                  {side === 'topics' && <em>{threadsOf[m.id].length} respostas · última {hm(threadsOf[m.id].at(-1).created_at)}</em>}</div>
              </button>
            ))}
            {side === 'pins' && !pinned.length && <p className="sp2-empty">Nenhuma mensagem fixada. Passe o mouse numa mensagem e clique em 📌 para fixar.</p>}
            {side === 'topics' && !topics.length && <p className="sp2-empty">Nenhum tópico ainda. Passe o mouse numa mensagem e clique em 🧵 para abrir uma conversa paralela sobre ela.</p>}
            {side === 'search' && found && !found.length && <p className="sp2-empty">Nada encontrado.</p>}
            {side?.thread && (() => {
              const root = msgs.find((x) => x.id === side.thread)
              const reps = threadsOf[side.thread] || []
              return <>
                {root && <div className="th-root"><Avatar p={profiles[root.author_id] || {}} size={32} /><div><b>{displayName(profiles[root.author_id])} <span>{hm(root.created_at)}</span></b>{root.content && !parseSpecial(root.content) ? <RichText text={root.content} /> : <p>{snippet(root)}</p>}</div></div>}
                <div className="th-count">{reps.length} {reps.length === 1 ? 'resposta' : 'respostas'}</div>
                {reps.map((x) => <div key={x.id} className="th-msg"><Avatar p={profiles[x.author_id] || {}} size={28} /><div><b>{x.author_id === me.id ? 'Você' : displayName(profiles[x.author_id])} <span>{hm(x.created_at)}</span></b>{x.content && <RichText text={x.content} />}</div></div>)}
              </>
            })()}
          </div>
          {side?.thread && <div className="th-composer">
            <textarea rows={2} value={threadText} placeholder="Responder no tópico…" onChange={(e) => setThreadText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendThread() } }} />
            <button className="btn primary small" onClick={sendThread}>Enviar</button>
          </div>}
        </div>
      )}
      {shareMatch && (
        <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && setShareMatch(null)}>
          <div className="share-modal">
            <h3>Compartilhar resumo</h3>
            <p className="muted small">Escolha onde mandar o resumo da partida.</p>
            <div className="share-list">
              {shareTargets.map((t) => (
                <button key={t.id} onClick={async () => { await onShareTo(t, shareMatch); setShareMatch(null); setShared(t.label); setTimeout(() => setShared(null), 2500) }}>
                  {t.p ? <Avatar p={t.p} size={30} /> : <span className="share-hash">#</span>}<div><b>{t.label.replace(/^#/, '')}</b><span>{t.sub}</span></div>
                </button>
              ))}
              {!shareTargets.length && <p className="muted small">Entre num servidor ou converse com um amigo primeiro.</p>}
            </div>
            <button className="btn ghost" onClick={() => setShareMatch(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {shared && <div className="toast">✅ Enviado para {shared}</div>}
      {drag && <div className="drop-hint">Solte para enviar</div>}
      {lightbox && <div className="lightbox" onClick={() => setLightbox(null)}><img src={lightbox} alt="" /></div>}
    </div>
  )
}
