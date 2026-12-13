// Mural "Procurando time": só convites (sem conversa), com modo, rank, vagas e horário.
import { useEffect, useState } from 'react'
import { Avatar, Badges } from './ui'
import { sb, displayName, LFG_MODES, LFG_GAMES, lfgGame, lfgRanks, lfgWhen, lfgTitle, sounds } from '../lib/core'

export default function LfgBoard({ server, me, profiles, voiceChannels, demo, onJoinRoom }) {
  const [posts, setPosts] = useState(demo?.lfg || [])
  const [joins, setJoins] = useState(demo?.lfgJoins || [])
  const [form, setForm] = useState(null)
  const load = async () => {
    if (demo) return
    const { data: ps } = await sb().from('lfg_posts').select('*').eq('server_id', server.id).eq('closed', false).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false })
    setPosts(ps || [])
    const ids = (ps || []).map((p) => p.id)
    const { data: js } = ids.length ? await sb().from('lfg_joins').select('*').in('post_id', ids) : { data: [] }
    setJoins(js || [])
  }
  useEffect(() => {
    load()
    if (demo) return
    const ch = sb().channel('lfg-' + server.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lfg_posts', filter: `server_id=eq.${server.id}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lfg_joins' }, load)
      .subscribe()
    const t = setInterval(load, 60000)
    return () => { sb().removeChannel(ch); clearInterval(t) }
  }, [server.id])

  const roomOf = (p) => (p.voice_channel ? 'ch_' + p.voice_channel : 'lfg_' + p.id)
  const titleOf = (p) => (p.voice_channel ? `${voiceChannels.find((c) => c.id === p.voice_channel)?.name || 'Sala'} / ${server.name}` : `Time: ${lfgTitle(p)}`)
  const backOf = (p) => (p.voice_channel ? { server: server.id, channel: p.voice_channel } : { server: server.id, lfg: true })

  const join = async (p) => {
    if (demo) { setJoins((j) => [...j, { post_id: p.id, user_id: me.id }]); return }
    const { error } = await sb().from('lfg_joins').insert({ post_id: p.id })
    if (error) return alert(error.message.includes('row-level') ? 'Esse time já está cheio ou fechou.' : error.message)
    sounds.join(); onJoinRoom(roomOf(p), titleOf(p), backOf(p))
  }
  const leave = async (p) => { if (!demo) await sb().from('lfg_joins').delete().eq('post_id', p.id).eq('user_id', me.id); load() }
  const close = async (p) => { if (!demo) await sb().from('lfg_posts').update({ closed: true }).eq('id', p.id); setPosts((l) => l.filter((x) => x.id !== p.id)) }
  const create = async (f) => {
    const row = { server_id: server.id, game: f.game, mode: f.mode, rank_min: f.min, rank_max: Math.max(f.min, f.max), slots: f.slots, mic: f.mic,
      when_at: f.when === 'agora' ? null : (() => { const [h, m] = f.time.split(':'); const d = new Date(); d.setHours(+h, +m, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1); return d.toISOString() })(),
      voice_channel: f.room || null }
    setForm(null)
    if (demo) { setPosts((l) => [{ ...row, id: Math.random() + '', author_id: me.id, created_at: new Date().toISOString() }, ...l]); return }
    const { data, error } = await sb().from('lfg_posts').insert(row).select().single()
    if (error) return alert(error.message)
    load()
    if (!data.when_at) onJoinRoom(roomOf(data), titleOf(data), backOf(data)) // quem montou já entra na sala
  }

  return (
    <div className="lfg">
      <div className="chat-head lfg-head">
        <div className="ch-ico round">🎯</div>
        <div className="chat-title"><b>Procurando time</b><span>Monte um time ou entre num. Aqui é só convite, sem conversa.</span></div>
        <div className="head-actions"><button className="btn primary" onClick={() => setForm({ game: 'cs2', mode: 'premier', min: 0, max: 6, slots: 4, when: 'agora', time: '21:00', mic: true, room: '' })}>＋ Montar time</button></div>
      </div>
      <div className="lfg-list">
        {posts.map((p) => {
          const a = profiles[p.author_id] || { username: '…' }
          const js = joins.filter((j) => j.post_id === p.id)
          const mine = p.author_id === me.id, inside = mine || js.some((j) => j.user_id === me.id)
          const full = js.length >= p.slots
          const ranks = lfgRanks(p.mode)
          return (
            <div key={p.id} className={'lfg-card' + (mine ? ' mine' : '') + (full ? ' full' : '')}>
              <div className="lfg-top">
                <Avatar p={a} size={42} />
                <div className="lfg-who"><b>{displayName(a)}<Badges p={a} /></b><span>{mine ? 'Seu time' : 'está montando time'}</span></div>
                <span className="lfg-when">{p.when_at ? '🕘 ' : '⚡ '}{lfgWhen(p)}</span>
              </div>
              <div className="lfg-tags">
                <span className="lfg-game" style={{ background: lfgGame(p.game)[3] }}>{lfgGame(p.game)[1]}</span>
                <span className="lfg-mode">{LFG_MODES.find((x) => x[0] === p.mode)?.[1]}</span>
                {ranks.length > 0 && ranks.slice(p.rank_min, p.rank_max + 1).map(([n, c]) => <span key={n} className="lfg-rank" style={{ '--rc': c }}>{n}</span>)}
                {p.mic && <span className="lfg-mic">🎙️ Com microfone</span>}
                <span className="lfg-room">🔊 {p.voice_channel ? voiceChannels.find((c) => c.id === p.voice_channel)?.name || 'Sala' : 'Sala do time'}</span>
              </div>
              <div className="lfg-bottom">
                <div className="lfg-slots">
                  <Avatar p={a} size={30} />
                  {Array.from({ length: p.slots }, (_, i) => js[i] ? <Avatar key={i} p={profiles[js[i].user_id] || {}} size={30} /> : <span key={i} className="lfg-empty">+</span>)}
                  <em>{full ? 'Time completo!' : `falta${p.slots - js.length > 1 ? 'm' : ''} ${p.slots - js.length}`}</em>
                </div>
                <div className="lfg-actions">
                  {inside && <button className="btn ghost small" onClick={() => onJoinRoom(roomOf(p), titleOf(p), backOf(p))}>🎧 Ir para a sala</button>}
                  {mine ? <button className="btn ghost small" onClick={() => close(p)}>Fechar</button>
                    : inside ? <button className="btn ghost small" onClick={() => leave(p)}>Sair do time</button>
                      : <button className="btn primary small" disabled={full} onClick={() => join(p)}>{full ? 'Completo' : 'Entrar no time'}</button>}
                </div>
              </div>
            </div>
          )
        })}
        {!posts.length && <div className="lfg-empty-board"><div>🎯</div><b>Ninguém procurando time agora</b><p>Clique em “Montar time” e a galera do servidor recebe o convite na hora.</p></div>}
      </div>

      {form && (
        <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && setForm(null)}>
          <div className="lfg-form">
            <h3>🎯 Montar time</h3>
            <div className="lf-sec">Jogo</div>
            <div className="seg wrap">{LFG_GAMES.map(([k, , n, , modes]) => <button key={k} className={form.game === k ? 'on' : ''} onClick={() => { const m = modes[0][0]; setForm({ ...form, game: k, mode: m, min: 0, max: Math.max(0, lfgRanks(m).length - 1) }) }}>{n}</button>)}</div>
            <div className="lf-sec">Modo</div>
            <div className="seg wrap">{lfgGame(form.game)[4].map(([k, n]) => <button key={k} className={form.mode === k ? 'on' : ''} onClick={() => setForm({ ...form, mode: k, min: 0, max: Math.max(0, lfgRanks(k).length - 1) })}>{n}</button>)}</div>
            {lfgRanks(form.mode).length > 0 && <>
              <div className="lf-sec">Quem pode entrar <small>clique no rank mínimo e depois no máximo</small></div>
              <div className="lf-ranks">{lfgRanks(form.mode).map(([n, c], i) => (
                <button key={n} style={{ '--rc': c }} className={i >= form.min && i <= form.max ? 'on' : ''}
                  onClick={() => { if (form.pick === 'max' && i >= form.min) setForm({ ...form, max: i, pick: 'min' }); else setForm({ ...form, min: i, max: i, pick: 'max' }) }}>{n}</button>
              ))}</div>
            </>}
            <div className="lf-sec">Vagas</div>
            <div className="seg">{[1, 2, 3, 4].map((n) => <button key={n} className={form.slots === n ? 'on' : ''} onClick={() => setForm({ ...form, slots: n })}>+{n}</button>)}</div>
            <div className="lf-sec">Quando</div>
            <div className="seg"><button className={form.when === 'agora' ? 'on' : ''} onClick={() => setForm({ ...form, when: 'agora' })}>⚡ Agora</button>
              <button className={form.when === 'hora' ? 'on' : ''} onClick={() => setForm({ ...form, when: 'hora' })}>🕘 Marcar horário</button>
              {form.when === 'hora' && <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />}</div>
            <div className="lf-sec">Sala de voz do time</div>
            <select value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })}>
              <option value="">🔒 Sala só do time (criada na hora)</option>
              {voiceChannels.map((c) => <option key={c.id} value={c.id}>🔊 {c.name}</option>)}
            </select>
            <label className="lf-check"><input type="checkbox" checked={form.mic} onChange={(e) => setForm({ ...form, mic: e.target.checked })} /> 🎙️ Precisa ter microfone</label>
            <p className="muted small">Quem aceitar entra direto na sala de voz com você. A galera online do servidor recebe o aviso.</p>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn ghost" onClick={() => setForm(null)}>Cancelar</button>
              <button className="btn primary" onClick={() => create(form)}>📣 Mandar convite</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
