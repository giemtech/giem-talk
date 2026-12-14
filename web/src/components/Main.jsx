import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Avatar, Icon, Badges, GameLine, GameIcon, MascotVideo, WinkOverlay, playWink } from './ui'
import Chat from './Chat'
import { VoiceShell, Stage, VoicePanel, LiveVoiceMembers, FakeStage } from './Voice'
import { TermsGate } from './Account'
import { ClipsGallery } from './Clips'
import { TERMS_VERSION } from '../lib/legal'
import { AddFriendsToServer } from './Modals'
import { ProfileEditor, ProfileCard, ReportModal, AddServer, ServerSettings, NewDM, ScreenPicker, UpdateBanner } from './Modals'
import SettingsScreen, { PremiumInfo } from './Settings'
import LfgBoard from './Lfg'
import MixBoard from './Mix'
import Friends from './Friends'
import { useSettings, getSettings, setPremium, setSettings } from '../lib/settings'
import { sb, getConfig, STATUS, displayName, sounds, SPECIAL, parseSpecial, uploadFile, isElectron, APP_NAME, isPremium, nameFx, FREE_STICKERS, keyToAccel, lfgTitle, lfgWhen } from '../lib/core'

export default function Main({ session, demo }) {
  const uid = demo ? demo.me.id : session.user.id
  const [profiles, setProfiles] = useState(demo?.profiles || {})
  const [servers, setServers] = useState(demo?.servers || [])
  const [channels, setChannels] = useState(demo?.channels || {})
  const [members, setMembers] = useState(demo?.members || {})
  const [blocked, setBlocked] = useState(() => new Set())
  const [mutes, setMutes] = useState({})
  const [dms, setDms] = useState(demo?.dms || [])
  const [view, setView] = useState(demo?.view || { server: 'home', friends: true })
  const [friends, setFriends] = useState(demo?.friends || []) // {server, channel} ou {server:'home', dm}
  const [presence, setPresence] = useState(demo?.presence || {})
  const [unread, setUnread] = useState(demo?.unread || {})
  const [voice, setVoice] = useState(demo?.voice || null)
  const [deafened, setDeafened] = useState(false)
  const [modal, setModal] = useState(demo?.openProfile ? { type: 'editProfile' } : demo?.openSettings ? { type: 'settings' } : null)
  const [statusMenu, setStatusMenu] = useState(false)
  const [sideTab, setSideTab] = useState(demo?.view?.server && demo.view.server !== 'home' ? 'servidores' : 'conversas')
  const [find, setFind] = useState('')
  const [lastMsg, setLastMsg] = useState(() => (demo ? Object.fromEntries((demo.dms || []).map((d) => [d.id, (demo.messages?.[d.id] || []).filter((m) => !m.thread_id).at(-1)]).filter(([, m]) => m)) : {}))
  const [myStickers, setMyStickers] = useState(demo?.stickers || [])
  const [myEmotes, setMyEmotes] = useState([])
  const [premAsk, setPremAsk] = useState(false)
  const [toasts, setToasts] = useState([])
  const pushToast = (t) => { const id = Math.random(); setToasts((l) => [...l.slice(-2), { ...t, id }]); setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), 9000) }
  const profilesRef = useRef({})
  // ---------- Atalhos de teclado ----------
  const hk = useRef({})
  const runHotkey = (action) => {
    const { voice: v, deafened: d } = hk.current
    if (action === 'mute') { if (v) window.dispatchEvent(new CustomEvent('vubby-voice', { detail: 'mute' })) }
    else if (action === 'deafen') {
      if (!v) return
      const nd = !d; setDeafened(nd)
      window.dispatchEvent(new CustomEvent('vubby-voice', { detail: nd ? 'mute-off' : 'mute-on' }))
    } else if (action === 'leave') { if (v) hk.current.leave?.() }
  }
  useEffect(() => { const h = () => setPremAsk(true); window.addEventListener('vubby-premium', h); return () => window.removeEventListener('vubby-premium', h) }, [])
  const [shake, setShake] = useState(false)
  const settings = useSettings()
  const [myGame, setMyGame] = useState(demo?.myGame || null)
  const [autoMusic, setAutoMusic] = useState(demo?.myMusic || null)
  const [csLive, setCsLive] = useState(demo?.csLive || null)
  const [gameLive, setGameLive] = useState({})
  const listeners = useRef(new Set())
  const presenceCh = useRef()
  const viewRef = useRef(view); viewRef.current = view
  const me = profiles[uid] || { id: uid, username: '…' }
  const mePrem = isPremium(me)
  useEffect(() => { setPremium(mePrem) }, [mePrem])
  const myStatus = me.status || 'online'

  const subscribe = useCallback((fn) => { listeners.current.add(fn); return () => listeners.current.delete(fn) }, [])

  // ---------- Carregar dados ----------
  const loadProfiles = async () => {
    const { data } = await sb().from('profiles').select('*')
    setProfiles(Object.fromEntries((data || []).map((p) => [p.id, p])))
  }
  const loadServers = async () => {
    const { data } = await sb().from('servers').select('*').order('created_at')
    setServers(data || [])
    const ids = (data || []).map((s) => s.id)
    if (!ids.length) return
    const [{ data: chs }, { data: mem }] = await Promise.all([
      sb().from('channels').select('*').in('server_id', ids).order('position'),
      sb().from('server_members').select('*').in('server_id', ids),
    ])
    const byS = {}, byM = {}
    ;(chs || []).forEach((c) => (byS[c.server_id] ||= []).push(c))
    ;(mem || []).forEach((m) => (byM[m.server_id] ||= []).push(m))
    setChannels(byS); setMembers(byM)
    const { data: mu } = await sb().from('server_mutes').select('*').in('server_id', ids).gt('until', new Date().toISOString())
    const byMu = {}; (mu || []).forEach((m) => { byMu[m.server_id + ':' + m.user_id] = m.until }); setMutes(byMu)
  }
  const loadBlocks = async () => {
    const { data } = await sb().from('user_blocks').select('blocked')
    setBlocked(new Set((data || []).map((b) => b.blocked)))
  }
  const loadDms = async () => {
    const { data } = await sb().from('dms').select('*').order('created_at', { ascending: false })
    setDms(data || [])
    const { data: last } = await sb().rpc('my_dm_last')
    if (last) setLastMsg(Object.fromEntries(last.map((m) => [m.dm_id, m])))
  }
  const loadFriends = async () => {
    const { data } = await sb().from('friendships').select('*')
    setFriends(data || [])
  }
  const loadStickers = async () => {
    const { data } = await sb().from('user_stickers').select('*').order('created_at', { ascending: false })
    setMyStickers(data || [])
    const { data: em } = await sb().from('custom_emotes').select('*').order('created_at')
    setMyEmotes(em || [])
  }
  const addEmote = async (file, code) => {
    if (demo) return setMyEmotes((l) => [...l, { id: Math.random() + '', code, url: URL.createObjectURL(file) }])
    try {
      const up = await uploadFile(uid, file, 128)
      const { data, error } = await sb().from('custom_emotes').insert({ code, url: up.url }).select().single()
      if (error) throw new Error(error.code === '23505' ? `Você já tem o atalho :${code}:` : error.message)
      setMyEmotes((l) => [...l, data])
    } catch (e) { alert(e.message) }
  }
  const delEmote = async (e) => {
    setMyEmotes((l) => l.filter((x) => x.id !== e.id))
    if (!demo) await sb().from('custom_emotes').delete().eq('id', e.id)
  }

  useEffect(() => {
    if (demo) return
    loadProfiles(); loadServers(); loadDms(); loadStickers(); loadFriends(); loadBlocks()
    sb().rpc('log_access', { ver: __APP_VERSION__ }).then(() => {}, () => {})
    sb().rpc('my_unread').then(({ data }) => data && setUnread(Object.fromEntries(data.map((r) => [r.target_id, Number(r.total)]))))

    // Tempo real: mensagens, perfis e canais
    const rt = sb().channel('global')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, ({ new: m }) => {
        listeners.current.forEach((fn) => fn(m))
        if (m.dm_id && !m.thread_id && !m.content?.startsWith('[[move:')) setLastMsg((l) => ({ ...l, [m.dm_id]: m }))
        if (m.author_id === uid) return
        const kind = parseSpecial(m.content)?.kind
        if (kind === 'move') return // jogada do jogo da velha: sem aviso
        if (kind === 'wink') { sounds.wink(); playWink(parseSpecial(m.content).value) }
        if (kind === 'nudge' && m.channel_id) { sounds.nudge(); doShake() }
        const key = m.channel_id || m.dm_id
        const v = viewRef.current
        const open = (v.channel === key || v.dm === key) && document.hasFocus()
        if (!open) setUnread((u) => ({ ...u, [key]: (u[key] || 0) + 1 }))
        if (m.dm_id) {
          if (parseSpecial(m.content)?.kind === 'nudge') { sounds.nudge(); doShake() } else if (!open) sounds.message()
          if (!document.hasFocus()) window.giem?.flash?.()
          setDms((l) => (l.some((d) => d.id === m.dm_id) ? l : (loadDms(), l)))
          if (getSettings().desktopNotif && !document.hasFocus() && 'Notification' in window && Notification.permission === 'granted') {
            new Notification('Nova mensagem', { body: parseSpecial(m.content) ? 'Enviou algo para você' : (m.content || 'Enviou um arquivo') })
          }
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, ({ new: m }) => listeners.current.forEach((fn) => fn({ ...m, __updated: true })))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reactions' }, ({ eventType, new: n, old: o }) =>
        listeners.current.forEach((fn) => fn({ ...(eventType === 'DELETE' ? o : n), __reaction: eventType === 'DELETE' ? 'del' : 'add' })))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, () => { loadFriends(); loadProfiles() })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, ({ old }) => listeners.current.forEach((fn) => fn({ ...old, __deleted: true })))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, ({ new: p }) => p?.id && setProfiles((m) => ({ ...m, [p.id]: p })))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'channels' }, () => loadServers())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'server_members' }, ({ eventType, old: o }) => {
        loadServers()
        if (eventType === 'DELETE' && o?.user_id === uid && viewRef.current.server === o.server_id) { setView({ server: 'home' }); pushToast({ text: 'Você foi removido de um servidor.' }) }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'server_mutes' }, () => loadServers())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'app_releases' }, ({ new: r }) => handleRelease(r))
      // mural "Procurando time": aviso de time novo e de gente entrando no seu time
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lfg_posts' }, ({ new: p }) => {
        if (p.author_id === uid || getSettings().lfgAlerts === false) return
        sounds.join()
        pushToast({ text: `🎯 ${displayName(profilesRef.current[p.author_id])} está montando time: ${lfgTitle(p)} · ${lfgWhen(p)}`, action: 'Ver', go: { server: p.server_id, lfg: true } })
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lfg_joins' }, async ({ new: j }) => {
        if (j.user_id === uid) return
        const { data: p } = await sb().from('lfg_posts').select('author_id, server_id, slots').eq('id', j.post_id).maybeSingle()
        if (p?.author_id !== uid) return
        sounds.message()
        pushToast({ text: `✅ ${displayName(profilesRef.current[j.user_id])} entrou no seu time!`, action: 'Ver', go: { server: p.server_id, lfg: true } })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'read_state' }, ({ new: r }) => r?.user_id && listeners.current.forEach((fn) => fn({ ...r, __read: true })))
      .subscribe()

    // Quem está online e em qual sala de voz
    const pc = sb().channel('online', { config: { presence: { key: uid } } })
    pc.on('presence', { event: 'sync' }, () => {
      const st = pc.presenceState(), out = {}
      Object.entries(st).forEach(([k, arr]) => { out[k] = arr[arr.length - 1] })
      setPresence(out)
    }).subscribe((s) => { if (s === 'SUBSCRIBED') pc.track({ status: myStatus, voice: null, game: null }) })
    presenceCh.current = pc

    sb().from('app_releases').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle().then(({ data }) => data && handleRelease(data))
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission()
    return () => { sb().removeChannel(rt); sb().removeChannel(pc) }
  }, [])

  // Jogo aberto no PC (detectado pelo programa)
  useEffect(() => {
    if (demo || !isElectron() || !window.giem.onGame) return
    window.giem.onGame(setMyGame)
    window.giem.getGame().then(setMyGame)
    window.giem.onMusic?.(setAutoMusic)
    window.giem.onCsLive?.(setCsLive)
    window.giem.onGameLive?.(({ game, text }) => setGameLive((g) => ({ ...g, [game]: text })))
    // fim de partida do CS2: o bot manda o resumo (VUBBY+)
    window.giem.onMatch?.(async (sum) => {
      const st = getSettings()
      if (!st.matchSummary) return
      const { error } = await sb().rpc('post_match_summary', { summary: sum, channel: null })
      if (error) console.warn('resumo', error.message)
    })
    window.giem.getMusic?.().then(setAutoMusic)
  }, [])
  useEffect(() => { if (!demo && window.giem?.setCustomGames) window.giem.setCustomGames(settings.customGames || {}) }, [JSON.stringify(settings.customGames)])
  const csDetail = csLive && myGame && /counter-strike/i.test(myGame.name) && csLive.phase !== 'warmup' ? `${csLive.map} · ${csLive.my} x ${csLive.opp}` : csLive && myGame && /counter-strike/i.test(myGame.name) ? `${csLive.map} · aquecimento` : null
  const liveDetail = csDetail || (myGame && /dota 2/i.test(myGame.name) && gameLive.dota2) || (myGame && /league of legends/i.test(myGame.name) && gameLive.lol) || null
  const gameShared = settings.showGame && myGame ? { name: myGame.name, steam: myGame.steam || null, since: myGame.since, icon: myGame.icon || null, detail: liveDetail } : null
  const musicName = settings.showMusic ? (settings.musicText.trim() || autoMusic?.name || '') : ''
  const musicSince = useMemo(() => Date.now(), [musicName])
  // atividade mostrada para os outros: o jogo tem prioridade, senão a música
  const sharedGame = gameShared || (musicName ? { kind: 'music', name: musicName, since: autoMusic?.name === musicName ? autoMusic.since : musicSince } : null)

  // Atualiza presença quando muda status, sala de voz ou jogo
  useEffect(() => {
    if (demo || !presenceCh.current) return
    presenceCh.current.track({ status: myStatus, voice: voice ? { room: voice.room } : null, game: sharedGame })
  }, [myStatus, voice?.room, sharedGame?.name, sharedGame?.icon, sharedGame?.kind, sharedGame?.detail])

  // Zera não lidas ao abrir
  useEffect(() => {
    const key = view.channel || view.dm
    if (key && unread[key]) setUnread((u) => ({ ...u, [key]: 0 }))
  }, [view, unread])

  // Versão nova publicada: o servidor avisa na hora
  const handleRelease = async (r) => {
    // a lista de arquivos pode vir no aviso ou num manifest.json dentro da pasta da versão
    if (!r.files?.length) {
      try { const m = await (await fetch(`https://raw.githubusercontent.com/giemtech/giem-talk/main/updates/${r.dir}/manifest.json`)).json(); r = { ...r, files: m.files } } catch { return }
    }
    const v = (x) => x.split('.').map(Number)
    const [a, b] = [v(r.version), v(__APP_VERSION__)]
    const isNewer = a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] > b[2]
    if (!isNewer) return
    if (window.giem?.installUpdate) window.giem.installUpdate({ version: r.version, dir: r.dir, minShell: r.min_shell, notes: r.notes, files: r.files })
    else window.dispatchEvent(new CustomEvent('giem-update', { detail: { kind: 'restart', version: r.version, notes: r.notes } }))
  }
  const doShake = () => {
    if (!getSettings().nudgeShake) return
    setShake(true); setTimeout(() => setShake(false), 700)
    if (isElectron()) window.giem.shake()
  }
  const gameOf = (id) => {
    if (id === uid) return sharedGame
    const p = presence[id]
    return p && p.status !== 'invisivel' ? p.game || null : null
  }
  const statusOf = (id) => {
    if (id === uid) return myStatus
    if (profiles[id]?.is_bot) return 'online'
    const p = presence[id]
    if (!p || p.status === 'invisivel') return 'offline'
    return p.status || 'online'
  }

  // ---------- Voz ----------
  const joinVoice = async (room, title, back) => {
    if (voice?.room === room) return
    if (demo) return setVoice({ room, title, back })
    try {
      const { data, error } = await sb().functions.invoke('livekit-token', { body: { room } })
      if (error || !data?.token) throw new Error(data?.error || error?.message || 'sem token')
      // trocando de sala: sai da antiga primeiro, senão fica conectado nas duas
      if (voice) { setVoice(null); await new Promise((r) => setTimeout(r, 600)) }
      setVoice({ room, title, token: data.token, back })
    } catch (e) {
      alert('Não foi possível entrar na sala de voz.\n' + e.message + '\n\nConfira se a função livekit-token foi publicada no Supabase.')
    }
  }
  const leaveVoice = () => setVoice(null)

  // ---------- Ações ----------
  // ---------- Moderação ----------
  const myRoleIn = (sid) => (members[sid] || []).find((m) => m.user_id === uid)?.role
  const canModerate = (sid) => !!sid && (me.is_admin || servers.find((x) => x.id === sid)?.owner_id === uid || myRoleIn(sid) === 'mod')
  const toggleBlock = async (id) => {
    const isB = blocked.has(id)
    if (!isB && !confirm(`Bloquear ${displayName(profiles[id])}? Vocês deixam de ser amigos, ele não poderá te mandar mensagem e as mensagens dele ficam escondidas para você.`)) return
    if (!demo) {
      const { error } = isB ? await sb().from('user_blocks').delete().match({ blocker: uid, blocked: id }) : await sb().rpc('block_user', { uid: id })
      if (error) return alert(error.message)
    }
    setBlocked((b) => { const n = new Set(b); isB ? n.delete(id) : n.add(id); return n })
    if (!demo) loadFriends()
  }
  const moderate = async (sid, id, act, minutes) => {
    const name = displayName(profiles[id])
    const ask = { expulsar: `Expulsar ${name} do servidor? Ele poderá voltar com um convite.`, banir: `Banir ${name}? Ele sai e não consegue mais entrar com convite.` }[act]
    if (ask && !confirm(ask)) return
    const why = act === 'banir' ? (prompt('Motivo do banimento (opcional):') || null) : null
    if (!demo) {
      const { error } = await sb().rpc('server_moderate', { sid, uid: id, act, minutes: minutes || 10, why })
      if (error) return alert(error.message)
      await loadServers()
    }
    pushToast({ text: { silenciar: `🔇 ${name} foi silenciado.`, dessilenciar: `🔊 ${name} pode falar de novo.`, expulsar: `👢 ${name} foi expulso.`, banir: `⛔ ${name} foi banido.`, promover: `🛡️ ${name} agora é moderador.`, rebaixar: `${name} não é mais moderador.` }[act] })
    if (act === 'expulsar' || act === 'banir') setModal(null)
  }

  const openDmWith = async (otherId) => {
    setModal(null)
    let d = dms.find((x) => [x.user_a, x.user_b].includes(otherId))
    if (!d && !demo) {
      const { data, error } = await sb().rpc('open_dm', { other: otherId })
      if (error) return alert(error.message)
      await loadDms(); d = { id: data }
    }
    if (d) setView({ server: 'home', dm: d.id })
  }
  const setStatus = async (s) => {
    setStatusMenu(false)
    setProfiles((m) => ({ ...m, [uid]: { ...m[uid], status: s } }))
    if (!demo) await sb().from('profiles').update({ status: s }).eq('id', uid)
  }
  const stickerRoom = () => {
    if (isPremium(me) || myStickers.length < FREE_STICKERS) return true
    alert(`Você chegou ao limite de ${FREE_STICKERS} figurinhas salvas. Com o 💎 Premium é ilimitado!`); return false
  }
  const addSticker = async (file) => {
    if (!stickerRoom()) return
    try {
      const up = await uploadFile(uid, file, 512)
      const { data } = await sb().from('user_stickers').insert({ user_id: uid, url: up.url }).select().single()
      setMyStickers((l) => [data, ...l])
    } catch (e) { alert(e.message) }
  }
  const saveSticker = async (url) => {
    if (demo || !stickerRoom()) return
    const { data } = await sb().from('user_stickers').insert({ user_id: uid, url }).select().single()
    if (data) { setMyStickers((l) => [data, ...l]); alert('Figurinha salva em "Minhas"! ⭐') }
  }
  const sendSpecial = async (dmId, content, field = 'dm_id') => {
    if (!demo) await sb().from('messages').insert({ [field]: dmId, author_id: uid, content })
  }
  // Chamar atenção: em grupo tem um intervalo para ninguém ficar tremendo a tela de todo mundo
  const lastNudge = useRef(0)
  const nudge = (id, field) => {
    const wait = field === 'channel_id' ? 30000 : 5000
    const left = Math.ceil((lastNudge.current + wait - Date.now()) / 1000)
    if (left > 0) return alert(`Espere ${left}s para chamar atenção de novo.`)
    lastNudge.current = Date.now()
    sendSpecial(id, SPECIAL.nudge, field); sounds.nudge(); doShake()
  }

  // ---------- Dados da tela atual ----------
  const server = servers.find((s) => s.id === view.server)
  const sChannels = channels[view.server] || []
  const channel = sChannels.find((c) => c.id === view.channel)
  const dm = dms.find((d) => d.id === view.dm)
  const dmOther = dm && profiles[dm.user_a === uid ? dm.user_b : dm.user_a]

  useEffect(() => { // abre o primeiro canal ao entrar num servidor
    if (server && !channel && sChannels.length) {
      const first = sChannels.find((c) => c.type === 'text')
      if (first) setView((v) => ({ ...v, channel: first.id }))
    }
  }, [view.server, sChannels.length])

  const pendingIn = friends.filter((f) => f.status === 'pending' && f.addressee === uid).length
  // Contador no título e no ícone da barra de tarefas
  const totalUnread = Object.values(unread).reduce((a, b) => a + (b || 0), 0) + pendingIn
  useEffect(() => {
    document.title = totalUnread ? `(${totalUnread}) ${APP_NAME}` : APP_NAME
    if (!window.giem?.setBadge) return
    let img = null
    if (totalUnread) {
      const c = document.createElement('canvas'); c.width = c.height = 32
      const g = c.getContext('2d')
      g.fillStyle = '#ef4444'; g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill()
      g.lineWidth = 2; g.strokeStyle = '#ffffff'; g.stroke()
      g.fillStyle = '#ffffff'; g.font = `bold ${totalUnread > 9 ? 15 : 19}px Segoe UI, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.fillText(totalUnread > 99 ? '99+' : String(totalUnread), 16, 17)
      img = c.toDataURL()
    }
    window.giem.setBadge(totalUnread, img)
  }, [totalUnread])
  const serverUnread = (sid) => (channels[sid] || []).reduce((n, c) => n + (unread[c.id] || 0), 0)
  const dmUnread = dms.reduce((n, d) => n + (unread[d.id] || 0), 0)
  const voiceInRoom = (room) => {
    // eu: vale a sala em que estou de verdade agora (a presença pode demorar a atualizar)
    const others = Object.entries(presence).filter(([id, p]) => id !== uid && p.voice?.room === room).map(([id]) => profiles[id]).filter(Boolean)
    return voice?.room === room && profiles[uid] ? [profiles[uid], ...others] : others
  }

  const memberList = useMemo(() => {
    const ids = server ? (members[server.id] || []).map((m) => m.user_id) : []
    const ps = ids.map((id) => profiles[id]).filter(Boolean)
    const on = ps.filter((p) => statusOf(p.id) !== 'offline'), off = ps.filter((p) => statusOf(p.id) === 'offline')
    return { on, off }
  }, [server, members, profiles, presence, myStatus])

  // para onde dá para compartilhar (resumo da partida): canais de texto e conversas
  const shareTargets = [
    ...servers.flatMap((sv) => (channels[sv.id] || []).filter((c) => c.type === 'text').map((c) => ({ kind: 'channel_id', id: c.id, label: '#' + c.name, sub: sv.name }))),
    ...dms.map((d) => { const o = profiles[d.user_a === uid ? d.user_b : d.user_a]; return o && !o.is_bot ? { kind: 'dm_id', id: d.id, label: displayName(o), sub: 'Conversa', p: o } : null }).filter(Boolean),
  ]
  const shareTo = async (t, content) => { if (!demo) { const { error } = await sb().from('messages').insert({ [t.kind]: t.id, author_id: uid, content }); if (error) return alert(error.message) } }
  const lfgOpen = view.lfg && server
  const channelBlocks = (<>
              <button className={'ch lfg-ch' + (view.lfg ? ' active' : '')} onClick={() => setView({ server: server.id, lfg: true })}>🎯<span>Procurando time</span></button>
              <button className={'ch lfg-ch' + (view.mix ? ' active' : '')} onClick={() => setView({ server: server.id, mix: true })}>⚔️<span>Mix 5x5</span></button>
              <div className="cat">CANAIS DE TEXTO</div>
              {sChannels.filter((c) => c.type === 'text').map((c) => (
                <button key={c.id} className={'ch' + (view.channel === c.id ? ' active' : '') + (unread[c.id] ? ' unread' : '')} onClick={() => setView({ server: server.id, channel: c.id })}>
                  {Icon.hash}<span>{c.name}</span>{unread[c.id] > 0 && <span className="badge small">{unread[c.id]}</span>}
                </button>
              ))}
              <div className="cat">CANAIS DE VOZ</div>
              {sChannels.filter((c) => c.type === 'voice').map((c) => {
                const room = 'ch_' + c.id
                const live = voice?.room === room
                const people = voiceInRoom(room)
                return (
                  <div key={c.id}>
                    <button className={'ch' + (view.channel === c.id ? ' active' : '') + (live ? ' live' : '')}
                      onClick={() => { setView({ server: server.id, channel: c.id }); joinVoice(room, `${c.name} / ${server.name}`, { server: server.id, channel: c.id }) }}>
                      {Icon.speaker}<span>{c.name}</span>
                    </button>
                    <div className="voice-members">
                      {live && !demo ? <LiveVoiceMembers profiles={profiles} />
                        : people.map((p) => <div key={p.id} className={'voice-member' + (demo && p.id === demo.speaking ? ' speaking' : '')}><Avatar p={p} size={22} /><span>{displayName(p)}</span></div>)}
                    </div>
                  </div>
                )
              })}
  </>)
  const nv = settings.layout !== 'classico'
  profilesRef.current = profiles
  hk.current = { voice, deafened, leave: leaveVoice }
  useEffect(() => { window.giem?.setClips?.({ on: !!settings.clips, auto: settings.clipsAuto !== false, quality: settings.clipsQuality || 'alta' }) }, [settings.clips, settings.clipsAuto, settings.clipsQuality])
  useEffect(() => {
    if (!window.giem?.onClip) return
    window.giem.onClip((c) => {
      window.dispatchEvent(new CustomEvent('vubby-clip'))
      if (c.error) pushToast({ text: '🎬 ' + c.error })
      else { sounds.wink?.(); pushToast({ text: `🎬 Clipe salvo: ${c.label}${c.auto ? ' — o bot te manda no fim da partida' : ''}`, action: 'Ver', clips: true }) }
    })
    const open = () => setModal({ type: 'clips' }); window.addEventListener('vubby-open-clips', open)
    return () => window.removeEventListener('vubby-open-clips', open)
  }, [])
  useEffect(() => {
    window.giem?.setHotkeys?.(settings.hotkeys || {})
    window.giem?.onHotkey?.((a) => runHotkey(a))
    if (isElectron()) return // no programa de PC quem cuida dos atalhos é o próprio programa (funciona até no jogo)
    const h = (e) => {
      if (window.__vubbyRecording) return
      const a = keyToAccel(e, true); if (!a) return
      if (!a.includes('+') && e.target?.closest?.('input, textarea, [contenteditable]')) return // digitando: tecla sozinha não dispara
      const act = Object.entries(settings.hotkeys || {}).find(([, v]) => v === a)?.[0]
      if (act && act !== 'show') { e.preventDefault(); runHotkey(act) }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [JSON.stringify(settings.hotkeys)])
  const inThisVoice = voice && ((channel && voice.room === 'ch_' + channel.id) || (dm && voice.room === 'dm_' + dm.id))

  const layout = (
    <div className={'app' + (nv ? ' nv' : '') + (shake ? ' shake' : '') + (settings.compact ? ' compact' : '') + (settings.animations ? '' : ' no-anim')
      + (settings.wallpaper ? '' : ' no-wallpaper') + (settings.animatedStickers ? '' : ' still-gifs') + ' wp-' + (settings.wallpaperStyle || 'textura')} style={{ '--fs': settings.fontSize + 'px', '--mascot': `url(${new URL('./brand/vubby-cut.png', location.href).href})` }}>
      {nv ? (
        <aside className="sidebar nv-side" style={{ width: Math.max(settings.nvSideW || 310, 260) }}>
          <Resizer side="right" k="nvSideW" min={260} max={640} />
          {/* Eu: avatar grande, nome, status e frase */}
          <div className="nv-me">
            <Avatar p={me} size={62} status={myStatus} onClick={() => setModal({ type: 'editProfile' })} />
            <div className="nv-me-txt">
              <b className={nameFx(me)} style={{ color: me.name_color || undefined }}>{displayName(me)}<Badges p={me} /></b>
              <button className="nv-status" onClick={() => setStatusMenu(!statusMenu)}><span className="dot" style={{ background: STATUS[myStatus].color }} />{STATUS[myStatus].label} ▾</button>
              <span className="nv-phrase">{sharedGame ? <GameLine game={sharedGame} /> : me.status_message}</span>
            </div>
            <button className="icon-btn nv-gear" title="Configurações" onClick={() => setModal({ type: 'settings' })}>{Icon.gear}</button>
            {statusMenu && (
              <div className="status-menu nv-menu">
                {['online', 'ausente', 'ocupado', 'invisivel'].map((st) => (
                  <button key={st} onClick={() => setStatus(st)}><span className="dot" style={{ background: STATUS[st].color }} />{STATUS[st].label}</button>
                ))}
                <hr /><button onClick={() => { setStatusMenu(false); setModal({ type: 'editProfile' }) }}>✏️ Editar perfil</button>
              </div>
            )}
          </div>
          <div className="nv-search">{Icon.search}<input value={find} onChange={(e) => setFind(e.target.value)} placeholder={sideTab === 'servidores' ? 'Buscar servidores e canais…' : sideTab === 'amigos' ? 'Buscar amigos…' : 'Buscar conversas…'} />{find && <button onClick={() => setFind('')}>✕</button>}</div>
          <div className="nv-tabs">
            {[['conversas', Icon.chat, 'Conversas', dmUnread], ['servidores', Icon.server, 'Servidores', servers.reduce((n, sv) => n + serverUnread(sv.id), 0)], ['amigos', Icon.users, 'Amigos', pendingIn], ['mais', Icon.more, 'Mais', 0]].map(([k, ic, t, n]) => (
              <button key={k} className={sideTab === k ? 'on' : ''} onClick={() => { setSideTab(k); setFind(''); if (k === 'amigos') setView({ server: 'home', friends: true }) }}>
                {ic}<span>{t}</span>{n > 0 && <i className="nv-badge">{n}</i>}</button>
            ))}
          </div>
          <div className="side-scroll nv-scroll">
            {sideTab === 'conversas' && <>
              {[...dms].sort((x, y) => new Date(lastMsg[y.id]?.created_at || y.created_at) - new Date(lastMsg[x.id]?.created_at || x.created_at)).map((d) => {
                const o = profiles[d.user_a === uid ? d.user_b : d.user_a]
                if (!o || (find && !displayName(o).toLowerCase().includes(find.toLowerCase()))) return null
                const lm = lastMsg[d.id]
                return (
                  <button key={d.id} className={'nv-dm' + (view.dm === d.id ? ' active' : '') + (unread[d.id] ? ' unread' : '')} onClick={() => setView({ server: 'home', dm: d.id })}>
                    <Avatar p={o} size={48} status={statusOf(o.id)} />
                    <div className="nv-dm-txt">
                      <div className="nv-dm-top"><b className={nameFx(o)}>{displayName(o)}<Badges p={o} /></b><time>{lm ? shortTime(lm.created_at) : ''}</time></div>
                      <div className="nv-dm-bot"><span>{lm ? (lm.author_id === uid ? 'Você: ' : '') + preview(lm) : gameOf(o.id) ? <GameLine game={gameOf(o.id)} /> : (o.status_message || STATUS[statusOf(o.id)].label)}</span>
                        {unread[d.id] > 0 && <i className="nv-badge">{unread[d.id]}</i>}</div>
                    </div>
                  </button>
                )
              })}
              {!dms.length && <div className="nv-empty"><p>Nenhuma conversa ainda.</p><button className="btn primary small" onClick={() => setModal({ type: 'newdm' })}>Começar uma conversa</button></div>}
              <button className="nv-add" onClick={() => setModal({ type: 'newdm' })}>{Icon.plus} Nova conversa</button>
            </>}

            {sideTab === 'servidores' && (server ? <>
              <div className={'nv-server-head' + (server.banner_url || server.description ? ' rich' : '')}>
                {server.banner_url && <div className="sv-banner" style={{ backgroundImage: `url("${server.banner_url}")` }} />}
                <div className="sv-row">
                  <button className="icon-btn" title="Voltar para os servidores" onClick={() => setView({ server: 'home', friends: true })}>‹</button>
                  {server.icon_url && <img className="sv-ico" src={server.icon_url} alt="" />}
                  <b>{server.name}</b>
                  <button className="icon-btn" title="Adicionar amigos" onClick={() => setModal({ type: 'addFriends' })}>{Icon.addFriend || '➕'}</button>
                  <button className="icon-btn" title="Configurações do servidor" onClick={() => setModal({ type: 'server' })}>{Icon.gear}</button>
                </div>
                {server.description && <p className="sv-desc">{server.description}</p>}
              </div>
              {channelBlocks}
            </> : <>
              {servers.filter((sv) => !find || sv.name.toLowerCase().includes(find.toLowerCase())).map((sv) => (
                <button key={sv.id} className="nv-server" onClick={() => setView({ server: sv.id })}>
                  <span className="nv-sico">{sv.icon_url ? <img src={sv.icon_url} alt="" /> : sv.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
                  <div><b>{sv.name}</b><span>{sv.description || `${(members[sv.id] || []).length} membros · ${(channels[sv.id] || []).length} canais`}</span></div>
                  {serverUnread(sv.id) > 0 && <i className="nv-badge">{serverUnread(sv.id)}</i>}
                </button>
              ))}
              {!servers.length && <div className="nv-empty"><p>Você ainda não está em nenhum servidor.</p></div>}
              <button className="nv-add" onClick={() => setModal({ type: 'add' })}>{Icon.plus} Criar ou entrar num servidor</button>
            </>)}

            {sideTab === 'amigos' && <>
              {['on', 'off'].map((grp) => {
                const fl = friends.filter((f) => f.status === 'accepted').map((f) => profiles[f.requester === uid ? f.addressee : f.requester]).filter(Boolean)
                  .filter((p) => (grp === 'on') === (statusOf(p.id) !== 'offline')).filter((p) => !find || displayName(p).toLowerCase().includes(find.toLowerCase()))
                if (!fl.length) return null
                return <div key={grp}><div className="cat">{grp === 'on' ? 'ONLINE' : 'OFFLINE'} — {fl.length}</div>
                  {fl.map((p) => <button key={p.id} className={'nv-dm small' + (grp === 'off' ? ' off' : '')} onClick={() => openDmWith(p.id)}>
                    <Avatar p={p} size={38} status={statusOf(p.id)} />
                    <div className="nv-dm-txt"><b className={nameFx(p)}>{displayName(p)}<Badges p={p} /></b><span>{gameOf(p.id) ? <GameLine game={gameOf(p.id)} /> : (p.status_message || STATUS[statusOf(p.id)].label)}</span></div>
                  </button>)}</div>
              })}
              <button className="nv-add" onClick={() => setView({ server: 'home', friends: true })}>{Icon.users} Adicionar amigo e pedidos{pendingIn > 0 && <i className="nv-badge">{pendingIn}</i>}</button>
            </>}

            {sideTab === 'mais' && <div className="nv-more">
              <button onClick={() => setModal({ type: 'editProfile' })}>✏️ <b>Editar perfil</b><span>Avatar, capa, frase e cores</span></button>
              <button onClick={() => setModal({ type: 'settings' })}>⚙️ <b>Configurações</b><span>Aparência, voz, sons e privacidade</span></button>
              <button onClick={() => setModal({ type: 'add' })}>🖥️ <b>Criar ou entrar num servidor</b><span>Com convite ou do zero</span></button>
              <button onClick={() => setModal({ type: 'newdm' })}>💬 <b>Nova conversa</b><span>Com um amigo</span></button>
              <button onClick={() => setPremAsk(true)}><span className="plus-tag">VUBBY+</span> <b>Vubby+</b><span>Veja tudo o que o Premium libera</span></button>
            </div>}
          </div>
          {voice && (demo
            ? <div className="voice-panel"><div className="vp-info"><b style={{ color: '#22c55e' }}>Voz conectada</b><span>{voice.title}</span></div><div className="vp-btns"><button className="icon-btn">🎙️</button><button className="icon-btn">🎧</button><button className="icon-btn danger">{Icon.leave}</button></div></div>
            : <VoicePanel title={voice.title} deafened={deafened} setDeafened={setDeafened} onLeave={leaveVoice} onOpen={() => voice.back && setView(voice.back)} />)}
        </aside>
      ) : <>
      {/* Barra de servidores */}
      <nav className="rail">
        <button className={'rail-btn home' + (view.server === 'home' ? ' active' : '')} title="Conversas privadas" onClick={() => setView({ server: 'home', friends: true })}>
          {Icon.chat}{(dmUnread + pendingIn) > 0 && <span className="badge">{dmUnread + pendingIn}</span>}
        </button>
        <div className="rail-sep" />
        {servers.map((s) => (
          <button key={s.id} className={'rail-btn' + (view.server === s.id ? ' active' : '')} title={s.name} onClick={() => setView({ server: s.id })}>
            {s.icon_url ? <img src={s.icon_url} alt="" /> : <span>{s.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase()}</span>}
            {serverUnread(s.id) > 0 && view.server !== s.id && <span className="badge">{serverUnread(s.id)}</span>}
          </button>
        ))}
        <button className="rail-btn add" title="Adicionar servidor" onClick={() => setModal({ type: 'add' })}>{Icon.plus}</button>
      </nav>

      {/* Lista de canais / conversas */}
      <aside className="sidebar" style={{ width: settings.sidebarW }}>
        <Resizer side="right" k="sidebarW" min={150} max={640} />
        {server ? (
          <>
            {server.banner_url && <div className="sv-banner classic" style={{ backgroundImage: `url("${server.banner_url}")` }} />}
            <button className="side-head" onClick={() => setModal({ type: 'server' })}><b>{server.name}</b>{Icon.gear}</button>
            {server.description && <p className="sv-desc classic">{server.description}</p>}
            <div className="side-scroll">
              {channelBlocks}
            </div>
          </>
        ) : (
          <>
            <div className="side-head"><b>Conversas</b><button className="icon-btn" title="Nova conversa" onClick={() => setModal({ type: 'newdm' })}>{Icon.plus}</button></div>
            <div className="side-scroll">
              <button className={'dm-row friends-btn' + (view.friends ? ' active' : '')} onClick={() => setView({ server: 'home', friends: true })}>
                <span className="fb-ico">{Icon.users}</span><div className="dm-txt"><b>Amigos</b></div>
                {pendingIn > 0 && <span className="badge small">{pendingIn}</span>}
              </button>
              <div className="cat">MENSAGENS DIRETAS</div>
              {dms.map((d) => {
                const o = profiles[d.user_a === uid ? d.user_b : d.user_a]
                if (!o) return null
                return (
                  <button key={d.id} className={'dm-row' + (view.dm === d.id ? ' active' : '') + (unread[d.id] ? ' unread' : '')} onClick={() => setView({ server: 'home', dm: d.id })}>
                    <Avatar p={o} size={34} status={statusOf(o.id)} />
                    <div className="dm-txt"><b>{displayName(o)}<Badges p={o} /></b><span>{gameOf(o.id) ? <GameLine game={gameOf(o.id)} /> : (o.status_message || STATUS[statusOf(o.id)].label)}</span></div>
                    {unread[d.id] > 0 && <span className="badge small">{unread[d.id]}</span>}
                  </button>
                )
              })}
              {!dms.length && <p className="muted pad">Nenhuma conversa ainda. Clique no + para começar.</p>}
            </div>
          </>
        )}
        {voice && (demo
          ? <div className="voice-panel"><div className="vp-info"><b style={{ color: '#22c55e' }}>Voz conectada</b><span>{voice.title}</span></div><div className="vp-btns"><button className="icon-btn">🎙️</button><button className="icon-btn">🎧</button><button className="icon-btn danger">{Icon.leave}</button></div></div>
          : <VoicePanel title={voice.title} deafened={deafened} setDeafened={setDeafened} onLeave={leaveVoice} onOpen={() => voice.back && setView(voice.back)} />)}
        {/* Painel do usuário (status) */}
        <div className="user-panel">
          <button className="up-me" onClick={() => setStatusMenu(!statusMenu)}>
            <Avatar p={me} size={34} status={myStatus} />
            <div className="up-txt"><b className={nameFx(me)} style={{ color: me.name_color || undefined }}>{displayName(me)}<Badges p={me} /></b><span>{sharedGame ? <GameLine game={sharedGame} /> : (me.status_message || STATUS[myStatus].label)}</span></div>
          </button>
          <button className="icon-btn" title="Configurações" onClick={() => setModal({ type: 'settings' })}>{Icon.gear}</button>
          {statusMenu && (
            <div className="status-menu">
              {['online', 'ausente', 'ocupado', 'invisivel'].map((s) => (
                <button key={s} onClick={() => setStatus(s)}><span className="dot" style={{ background: STATUS[s].color }} />{STATUS[s].label}</button>
              ))}
              <hr /><button onClick={() => { setStatusMenu(false); setModal({ type: 'editProfile' }) }}>✏️ Editar perfil</button>
            </div>
          )}
        </div>
      </aside>

      </>}

      {/* Área principal */}
      <main className="content">
        {view.mix && server ? (
          <MixBoard key={server.id} server={server} me={me} profiles={profiles} demo={demo} onJoinRoom={(room, title, back) => joinVoice(room, title, back)} />
        ) : lfgOpen ? (
          <LfgBoard key={server.id} server={server} me={me} profiles={profiles} demo={demo} voiceChannels={sChannels.filter((c) => c.type === 'voice')}
            onJoinRoom={(room, title, back) => joinVoice(room, title, back)} />
        ) : view.friends && view.server === 'home' ? (
          <Friends me={me} friends={friends} profiles={profiles} statusOf={statusOf} gameOf={gameOf} demo={demo}
            onMessage={openDmWith} onChanged={() => { loadFriends(); loadProfiles() }} />
        ) : channel?.type === 'voice' ? (
          inThisVoice ? (demo ? <FakeStage people={voiceInRoom('ch_' + channel.id)} title={channel.name} /> : <Stage title={channel.name} onLeave={leaveVoice} profiles={profiles} />)
            : <div className="empty"><h2>🔊 {channel.name}</h2><button className="btn primary" onClick={() => joinVoice('ch_' + channel.id, `${channel.name} / ${server.name}`, view)}>Entrar na sala de voz</button></div>
        ) : channel ? (
          <Chat key={channel.id} target={{ kind: 'channel', id: channel.id, title: channel.name }} onNudge={() => nudge(channel.id, 'channel_id')} me={me} profiles={profiles} subscribe={subscribe}
            demoMessages={demo?.messages?.[channel.id]} onOpenProfile={(id) => setModal({ type: 'profile', id })} myStickers={myStickers}
            onAddSticker={addSticker} onSaveSticker={saveSticker} myEmotes={myEmotes} onAddEmote={addEmote} onDelEmote={delEmote} shareTargets={shareTargets} onShareTo={shareTo}
            blocked={blocked} canModerate={canModerate(server?.id)} onReport={(m) => setModal({ type: 'report', msg: m })}
            titleExtra={<button className={"members-toggle" + (settings.showMembers ? " on" : "")} title={settings.showMembers ? "Esconder membros" : "Mostrar membros"} onClick={() => setSettings({ showMembers: !settings.showMembers })}>{Icon.users}<span>{memberList.on.length + memberList.off.length}</span></button>} />
        ) : dm && dmOther ? (
          <Chat key={dm.id} target={{ kind: 'dm', id: dm.id, title: displayName(dmOther), subtitle: dmOther.status_message, other: dmOther, otherStatus: statusOf(dmOther.id), game: gameOf(dmOther.id) }}
            onNudge={() => nudge(dm.id, 'dm_id')}
            me={me} profiles={profiles} subscribe={subscribe} demoMessages={demo?.messages?.[dm.id]} myStickers={myStickers}
            onAddSticker={addSticker} onSaveSticker={saveSticker} myEmotes={myEmotes} onAddEmote={addEmote} onDelEmote={delEmote} shareTargets={shareTargets} onShareTo={shareTo}
            blocked={blocked} onReport={(m) => setModal({ type: 'report', msg: m })}
            onOpenProfile={(id) => setModal({ type: 'profile', id })}
            onJoinCall={() => joinVoice('dm_' + dm.id, 'Chamada com ' + displayName(dmOther), view)}
            headerExtra={<>
              <button className="icon-btn" title="Chamada de voz" onClick={() => { joinVoice('dm_' + dm.id, 'Chamada com ' + displayName(dmOther), view); sendSpecial(dm.id, SPECIAL.call) }}>{Icon.phone}</button>
            </>}>
            {inThisVoice && (demo ? <FakeStage people={[me, dmOther]} title="Chamada" /> : <Stage compact title={'Chamada com ' + displayName(dmOther)} onLeave={leaveVoice} profiles={profiles} />)}
          </Chat>
        ) : (
          <div className="empty"><MascotVideo className="empty-mascot" /><h2>Bem-vindo(a) ao {APP_NAME}!</h2>
            <p className="muted">Crie um servidor para seus amigos ou entre com um convite.</p>
            <div className="row"><button className="btn primary" onClick={() => setModal({ type: 'add' })}>Adicionar servidor</button><button className="btn ghost" onClick={() => setModal({ type: 'newdm' })}>Nova conversa</button></div></div>
        )}
      </main>

      {/* Membros */}
      {server && channel?.type !== 'voice' && settings.showMembers && (
        <aside className="members" style={{ width: settings.membersW }}>
          <Resizer side="left" k="membersW" min={150} max={640} />
          <div className="members-list">
          <div className="cat members-head">ONLINE — {memberList.on.length}<button className="members-hide" title="Esconder membros" onClick={() => setSettings({ showMembers: false })}>✕</button></div>
          {memberList.on.map((p) => <MemberRow key={p.id} p={p} st={statusOf(p.id)} game={gameOf(p.id)} owner={server.owner_id === p.id} mod={(members[server.id] || []).find((m) => m.user_id === p.id)?.role === 'mod'} muted={new Date(mutes[server.id + ':' + p.id] || 0) > new Date()} onClick={() => setModal({ type: 'profile', id: p.id })} />)}
          {memberList.off.length > 0 && <div className="cat">OFFLINE — {memberList.off.length}</div>}
          {memberList.off.map((p) => <MemberRow key={p.id} p={p} st="offline" owner={server.owner_id === p.id} mod={(members[server.id] || []).find((m) => m.user_id === p.id)?.role === 'mod'} muted={new Date(mutes[server.id + ':' + p.id] || 0) > new Date()} onClick={() => setModal({ type: 'profile', id: p.id })} />)}
          </div>
        </aside>
      )}

      {/* Janelas */}
      {modal?.type === 'add' && <AddServer onClose={() => setModal(null)} onDone={async (sid) => { setModal(null); await loadServers(); await loadProfiles(); setView({ server: sid }) }} />}
      {modal?.type === 'server' && server && <ServerSettings server={server} channels={sChannels} me={me} canMod={canModerate(server.id)} onAddFriends={() => setModal({ type: 'addFriends' })} onClose={() => setModal(null)} onChanged={loadServers}
        onLeft={async () => { setModal(null); await loadServers(); setView({ server: 'home' }) }} />}
      {modal?.type === 'newdm' && <NewDM profiles={profiles} me={me} onClose={() => setModal(null)} onPick={openDmWith} />}
      {modal?.type === 'settings' && <SettingsScreen me={me} myGame={myGame} myMusic={autoMusic} textChannels={servers.flatMap((sv) => (channels[sv.id] || []).filter((c) => c.type === 'text').map((c) => ({ id: c.id, label: `${sv.name} · #${c.name}` })))} demo={demo} onClose={() => setModal(null)} onEditProfile={() => setModal({ type: 'editProfile' })}
        onLogout={() => { setModal(null); setVoice(null); if (!demo) sb().auth.signOut() }} />}
      {modal?.type === 'editProfile' && <ProfileEditor me={me} demo={demo} onClose={() => setModal(null)} onSaved={(p) => setProfiles((m) => ({ ...m, [uid]: p }))} />}
      {modal?.type === 'profile' && profiles[modal.id] && <ProfileCard p={profiles[modal.id]} status={statusOf(modal.id)} game={gameOf(modal.id)} isMe={modal.id === uid}
        onClose={() => setModal(null)} onEdit={() => setModal({ type: 'editProfile' })} onMessage={() => openDmWith(modal.id)}
        blocked={blocked.has(modal.id)} onBlock={() => toggleBlock(modal.id)} onReport={() => setModal({ type: 'report', user: modal.id })}
        mod={server && canModerate(server.id) && (members[server.id] || []).some((m) => m.user_id === modal.id) && modal.id !== server.owner_id ? {
          serverName: server.name, isOwner: server.owner_id === uid || me.is_admin,
          role: (members[server.id] || []).find((m) => m.user_id === modal.id)?.role,
          muted: new Date(mutes[server.id + ':' + modal.id] || 0) > new Date() } : null}
        onModerate={(act, min) => moderate(server.id, modal.id, act, min)} />}
      {modal?.type === 'addFriends' && server && <AddFriendsToServer server={server} demo={demo} onClose={() => setModal(null)} onAdded={() => !demo && loadServers()}
        memberIds={new Set((members[server.id] || []).map((m) => m.user_id))}
        friends={friends.filter((f) => f.status === 'accepted').map((f) => profiles[f.requester === uid ? f.addressee : f.requester]).filter(Boolean)} />}
      {modal?.type === 'clips' && <ClipsGallery me={me} targets={shareTargets} onClose={() => setModal(null)} />}
      {modal?.type === 'report' && <ReportModal target={modal.user} msg={modal.msg} profiles={profiles} demo={demo} onClose={() => setModal(null)} />}
      {!me.banned && me.username !== '…' && me.terms_version !== TERMS_VERSION && !(demo && !demo.termsGate) && <TermsGate me={me} demo={demo}
        onAccepted={() => setProfiles((m) => ({ ...m, [uid]: { ...m[uid], terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() } }))}
        onLogout={() => !demo && sb().auth.signOut()} />}
      {me.banned && <div className="ban-screen"><div className="ban-card"><div className="big">⛔</div><h2>Sua conta foi banida</h2>
        <p>Ela descumpriu os Termos de Uso do Vubby. Se acha que foi um engano, escreva para o suporte.</p>
        <button className="btn ghost" onClick={() => !demo && sb().auth.signOut()}>Sair</button></div></div>}
      {!me.banned && new Date(me.suspended_until || 0) > new Date() && <div className="suspend-bar">⏸️ Sua conta está suspensa até {new Date(me.suspended_until).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}. Você pode ler, mas não pode mandar mensagens.</div>}
      <ScreenPicker />
      <WinkOverlay />
      <div className="toasts">{toasts.map((t) => (
        <div key={t.id} className="toast-card"><span>{t.text}</span>
          {t.go && <button className="btn primary small" onClick={() => { setView(t.go); setSideTab('servidores'); setToasts((l) => l.filter((x) => x.id !== t.id)) }}>{t.action}</button>}
          {t.clips && <button className="btn primary small" onClick={() => { setModal({ type: 'clips' }); setToasts((l) => l.filter((x) => x.id !== t.id)) }}>{t.action}</button>}
          <button className="icon-btn" onClick={() => setToasts((l) => l.filter((x) => x.id !== t.id))}>✕</button></div>
      ))}</div>
      {premAsk && <PremiumInfo onClose={() => setPremAsk(false)} />}
      <UpdateBanner />
    </div>
  )

  if (demo) return layout
  return (
    <VoiceShell voice={voice} livekitUrl={getConfig()?.livekitUrl} deafened={deafened} onLeft={() => setVoice(null)}>
      {layout}
    </VoiceShell>
  )
}

function shortTime(iso) {
  const d = new Date(iso), now = new Date(), y = new Date(); y.setDate(now.getDate() - 1)
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === y.toDateString()) return 'Ontem'
  if (now - d < 6 * 864e5) return d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '').replace(/^./, (c) => c.toUpperCase())
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}
function preview(m) {
  const sp = parseSpecial(m.content)
  if (sp) return { sticker: 'Figurinha', nudge: '⚡ Chamou atenção', call: '📞 Chamada', wink: '✨ Animação', game: sp.value === 'naval' ? '🚢 Batalha naval' : '🎮 Jogo da velha', match: '🏆 Resumo da partida' }[sp.kind] || 'Mensagem'
  if (!m.content) return m.attachment_type?.startsWith('image/') ? '📷 Foto' : '📎 Arquivo'
  return m.content.replace(/\[\[e:[^\]]+\]\]/g, '🙂')
}

function MemberRow({ p, st, owner, mod, muted, game, onClick }) {
  return (
    <button className={'member' + (st === 'offline' ? ' off' : '') + (game ? ' playing' : '')} onClick={onClick}>
      <Avatar p={p} size={32} status={st} />
      <div className="m-txt"><b className={nameFx(p)} style={{ color: p.name_color || undefined }}>{displayName(p)} {owner && <span title="Dono">👑</span>}{mod && <span className="mod-tag" title="Moderador">MOD</span>}{muted && <span title="Silenciado">🔇</span>}<Badges p={p} /></b>{game ? <span><GameLine game={game} /></span> : p.status_message && <span>{p.status_message}</span>}</div>
      {game?.icon && <span className="member-game" title={'Jogando ' + game.name}><GameIcon game={game} size={26} /></span>}
    </button>
  )
}

// Alça para arrastar e mudar a largura de um painel (fica salvo)
function Resizer({ side, k, min, max }) {
  const start = (e) => {
    e.preventDefault()
    const panel = e.currentTarget.parentElement
    const x0 = e.clientX, w0 = panel.getBoundingClientRect().width
    const chat = document.querySelector('.content')?.getBoundingClientRect().width || 600
    const top = Math.min(max, w0 + chat - 360)
    let w = w0
    document.body.classList.add('resizing')
    const move = (ev) => { w = Math.min(top, Math.max(min, w0 + (side === 'right' ? ev.clientX - x0 : x0 - ev.clientX))); panel.style.width = w + 'px' }
    const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); document.body.classList.remove('resizing'); setSettings({ [k]: Math.round(w) }) }
    document.addEventListener('mousemove', move); document.addEventListener('mouseup', up)
  }
  return <div className={'resizer ' + side} onMouseDown={start} onDoubleClick={() => setSettings({ [k]: undefined })} title="Arraste para mudar a largura (clique duas vezes para voltar ao normal)" />
}
