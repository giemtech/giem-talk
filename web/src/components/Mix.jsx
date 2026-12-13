// Mix 5x5: fila de 10, capitães sorteados, escolhas alternadas, veto de mapas e sala de voz por time.
// O Vubby organiza; o jogo roda no servidor da comunidade (o IP aparece quando o mix fica pronto).
import { useEffect, useRef, useState } from 'react'
import { Avatar, Badges } from './ui'
import { sb, displayName, sounds } from '../lib/core'

export const ALL_MAPS = ['Ancient', 'Anubis', 'Dust2', 'Inferno', 'Mirage', 'Nuke', 'Train', 'Overpass', 'Vertigo']
const DEFAULT_POOL = ALL_MAPS.slice(0, 7)
const MAPC = { Ancient: ['#3c9a6b', '#123d2a'], Anubis: ['#d6a640', '#4a3410'], Dust2: ['#d9b26b', '#7a5523'], Inferno: ['#d4552b', '#5a1a0c'], Mirage: ['#c58a3c', '#6b3f1d'], Nuke: ['#3aa3c9', '#123a52'], Train: ['#8a8f99', '#2e3138'], Overpass: ['#7fae56', '#2b4219'], Vertigo: ['#6aa0d8', '#1d3554'] }
const mapBg = (m) => { const [a, b] = MAPC[m] || ['#7C4DFF', '#35006F']; return `linear-gradient(135deg, ${a}, ${b})` }

export default function MixBoard({ server, me, profiles, demo, onJoinRoom }) {
  const [mixes, setMixes] = useState(demo?.mixes || [])
  const [queue, setQueue] = useState(demo?.mixQueue || [])
  const [stats, setStats] = useState(demo?.mixStats || [])
  const [opening, setOpening] = useState(null)
  const [tab, setTab] = useState('mix')
  const joinedVoice = useRef({})
  const cur = mixes.find((m) => ['fila', 'picks', 'veto', 'pronto'].includes(m.status))
  const history = mixes.filter((m) => m.status === 'fim').slice(0, 5)

  const load = async () => {
    if (demo) return
    const { data: ms } = await sb().from('mixes').select('*').eq('server_id', server.id).order('created_at', { ascending: false }).limit(8)
    setMixes(ms || [])
    const c = (ms || []).find((m) => ['fila', 'picks', 'veto', 'pronto'].includes(m.status))
    const { data: q } = c ? await sb().from('mix_queue').select('*').eq('mix_id', c.id).order('joined_at') : { data: [] }
    setQueue(q || [])
    const { data: st } = await sb().from('mix_stats').select('*').eq('server_id', server.id)
    setStats(st || [])
  }
  useEffect(() => {
    load()
    if (demo) return
    const ch = sb().channel('mix-' + server.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mixes', filter: `server_id=eq.${server.id}` }, () => { load() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mix_queue' }, () => { load() })
      .subscribe()
    return () => sb().removeChannel(ch)
  }, [server.id])

  const myTeam = cur ? (cur.team_a?.includes(me.id) ? 'a' : cur.team_b?.includes(me.id) ? 'b' : null) : null
  // quando o mix fica pronto, cada um vai sozinho para a sala de voz do seu time
  useEffect(() => {
    if (cur?.status === 'pronto' && myTeam && !joinedVoice.current[cur.id] && !demo) {
      joinedVoice.current[cur.id] = true; sounds.join()
      onJoinRoom(`mix_${cur.id}_${myTeam}`, `Mix · Time ${myTeam.toUpperCase()} · ${cur.map}`, { server: server.id, mix: true })
    }
    if (cur && (cur.status === 'picks' || cur.status === 'veto') && cur.turn === me.id) sounds.message()
  }, [cur?.status, cur?.turn, myTeam])

  const call = async (fn, args) => {
    if (demo) return
    const { error } = await sb().rpc(fn, args)
    if (error) alert(error.message)
    load()
  }
  const P = (id) => profiles[id] || { username: '…' }
  const name = (id) => (id === me.id ? 'Você' : displayName(P(id)))
  const inQueue = queue.some((q) => q.user_id === me.id)
  const picked = new Set([...(cur?.team_a || []), ...(cur?.team_b || [])])
  const pool = queue.map((q) => q.user_id).filter((u) => !picked.has(u))
  const banned = (m) => (cur?.bans || []).find((b) => b.map === m)
  const canAdmin = cur && (cur.created_by === me.id || server.owner_id === me.id)

  const Team = ({ t }) => {
    const ids = t === 'a' ? cur.team_a : cur.team_b
    const cap = t === 'a' ? cur.capt_a : cur.capt_b
    return (
      <div className={'mix-team t' + t + (cur.turn === cap && cur.status !== 'pronto' ? ' turn' : '') + (myTeam === t ? ' mine' : '')}>
        <div className="mt-head"><b>Time {t.toUpperCase()}</b><span>{ids.length}/5</span></div>
        {Array.from({ length: 5 }, (_, i) => ids[i] ? (
          <div key={i} className="mt-p"><Avatar p={P(ids[i])} size={30} /><b>{name(ids[i])}</b>{ids[i] === cap && <span className="mt-cap">👑 capitão</span>}</div>
        ) : <div key={i} className="mt-p empty"><span className="lfg-empty">?</span><i>a escolher</i></div>)}
      </div>
    )
  }

  return (
    <div className="lfg mix">
      <div className="chat-head lfg-head">
        <div className="ch-ico round">⚔️</div>
        <div className="chat-title"><b>Mix 5x5</b><span>Fila de 10, capitães, veto de mapas e cada time na sua sala de voz.</span></div>
        <div className="head-actions">
          <div className="seg"><button className={tab === 'mix' ? 'on' : ''} onClick={() => setTab('mix')}>Mix</button><button className={tab === 'rank' ? 'on' : ''} onClick={() => setTab('rank')}>🏆 Ranking</button></div>
        </div>
      </div>
      <div className="mix-body">
        {tab === 'rank' ? (
          <div className="mix-rank">
            {[...stats].sort((a, b) => b.wins - a.wins || a.losses - b.losses).map((s, i) => (
              <div key={s.user_id} className="mr-row"><span className="mr-pos">{i + 1}º</span><Avatar p={P(s.user_id)} size={32} /><b>{name(s.user_id)}<Badges p={P(s.user_id)} /></b>
                <span className="mr-w">{s.wins} V</span><span className="mr-l">{s.losses} D</span><span className="mr-pct">{Math.round((s.wins / Math.max(1, s.wins + s.losses)) * 100)}%</span></div>
            ))}
            {!stats.length && <p className="sp2-empty">Ninguém jogou mix aqui ainda.</p>}
          </div>
        ) : !cur ? (
          <div className="lfg-empty-board"><div>⚔️</div><b>Nenhum mix aberto</b><p>Abra um mix e a galera do servidor entra na fila. Quando completar 10, os capitães são sorteados.</p>
            <button className="btn primary" onClick={() => setOpening({ ip: '', pool: DEFAULT_POOL })}>⚔️ Abrir mix</button>
            {history.length > 0 && <div className="mix-hist"><div className="cat">ÚLTIMOS MIX</div>{history.map((h) => <div key={h.id} className="mh-row" style={{ background: mapBg(h.map) }}><b>{h.map}</b><span>Time {h.winner?.toUpperCase()} venceu</span></div>)}</div>}
          </div>
        ) : cur.status === 'fila' ? (
          <div className="mix-stage">
            <div className="mix-title"><b>Fila do mix</b><span>{queue.length}/10 jogadores</span></div>
            <div className="mix-queue">{Array.from({ length: 10 }, (_, i) => queue[i] ? (
              <div key={i} className="mq-p"><Avatar p={P(queue[i].user_id)} size={44} /><span>{name(queue[i].user_id)}</span></div>
            ) : <div key={i} className="mq-p empty"><span className="lfg-empty big">+</span><span>vaga</span></div>)}</div>
            <div className="mix-maps-mini">{cur.map_pool.map((m) => <span key={m} style={{ background: mapBg(m) }}>{m}</span>)}</div>
            <div className="row" style={{ justifyContent: 'center' }}>
              {inQueue ? <button className="btn ghost" onClick={() => call('mix_leave', { mid: cur.id })}>Sair da fila</button>
                : <button className="btn primary big" onClick={() => call('mix_join', { mid: cur.id })}>Entrar na fila</button>}
              {canAdmin && <button className="btn ghost" onClick={() => confirm('Cancelar o mix?') && call('mix_cancel', { mid: cur.id })}>Cancelar mix</button>}
            </div>
          </div>
        ) : cur.status === 'picks' ? (
          <div className="mix-stage">
            <div className={'mix-title' + (cur.turn === me.id ? ' my' : '')}><b>{cur.turn === me.id ? '👑 Sua vez de escolher!' : `Vez de ${name(cur.turn)} escolher`}</b><span>Ordem: A, B, B, A, A, B, B, A</span></div>
            <div className="mix-teams"><Team t="a" />
              <div className="mix-pool"><div className="cat">DISPONÍVEIS — {pool.length}</div>
                {pool.map((u) => <button key={u} className="mp-p" disabled={cur.turn !== me.id} onClick={() => call('mix_pick', { mid: cur.id, player: u })}><Avatar p={P(u)} size={30} /><b>{name(u)}</b>{cur.turn === me.id && <span>escolher</span>}</button>)}
              </div><Team t="b" /></div>
          </div>
        ) : cur.status === 'veto' ? (
          <div className="mix-stage">
            <div className={'mix-title' + (cur.turn === me.id ? ' my' : '')}><b>{cur.turn === me.id ? '🚫 Sua vez de banir um mapa!' : `Vez de ${name(cur.turn)} banir`}</b><span>Os capitães banem um de cada vez até sobrar um mapa</span></div>
            <div className="mix-maps">{cur.map_pool.map((m) => { const b = banned(m); return (
              <button key={m} className={'mm' + (b ? ' banned' : '')} style={{ background: mapBg(m) }} disabled={!!b || cur.turn !== me.id} onClick={() => call('mix_ban', { mid: cur.id, mapa: m })}>
                <b>{m}</b>{b ? <span>🚫 banido por {name(b.by)}</span> : cur.turn === me.id ? <span>clique para banir</span> : null}</button>) })}</div>
            <div className="mix-teams small"><Team t="a" /><Team t="b" /></div>
          </div>
        ) : (
          <div className="mix-stage">
            <div className="mix-ready" style={{ background: mapBg(cur.map) }}><span>MAPA</span><b>{cur.map}</b>
              {cur.server_ip && <div className="mix-ip"><code>connect {cur.server_ip}</code><button className="btn small" onClick={() => { navigator.clipboard?.writeText('connect ' + cur.server_ip); alert('Copiado! Cole no console do CS2.') }}>Copiar</button></div>}
            </div>
            <div className="mix-teams small"><Team t="a" /><Team t="b" /></div>
            <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              {myTeam && <button className="btn primary" onClick={() => onJoinRoom(`mix_${cur.id}_${myTeam}`, `Mix · Time ${myTeam.toUpperCase()} · ${cur.map}`, { server: server.id, mix: true })}>🎧 Sala do meu time</button>}
              {(cur.capt_a === me.id || cur.capt_b === me.id || canAdmin) && <>
                <button className="btn ghost" onClick={() => confirm('Confirmar vitória do Time A?') && call('mix_result', { mid: cur.id, win: 'a' })}>🏆 Time A venceu</button>
                <button className="btn ghost" onClick={() => confirm('Confirmar vitória do Time B?') && call('mix_result', { mid: cur.id, win: 'b' })}>🏆 Time B venceu</button></>}
              {canAdmin && <button className="btn ghost" onClick={() => confirm('Cancelar o mix?') && call('mix_cancel', { mid: cur.id })}>Cancelar</button>}
            </div>
          </div>
        )}
      </div>

      {opening && (
        <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && setOpening(null)}>
          <div className="lfg-form">
            <h3>⚔️ Abrir mix 5x5</h3>
            <div className="lf-sec">IP do servidor <small>opcional, aparece quando o mix ficar pronto</small></div>
            <input className="mix-input" value={opening.ip} placeholder="ex.: 123.45.67.89:27015; password senha" onChange={(e) => setOpening({ ...opening, ip: e.target.value })} />
            <div className="lf-sec">Mapas do veto <small>clique para tirar ou colocar</small></div>
            <div className="mix-pool-pick">{ALL_MAPS.map((m) => (
              <button key={m} className={opening.pool.includes(m) ? 'on' : ''} style={{ background: opening.pool.includes(m) ? mapBg(m) : undefined }}
                onClick={() => setOpening({ ...opening, pool: opening.pool.includes(m) ? opening.pool.filter((x) => x !== m) : [...opening.pool, m] })}>{m}</button>
            ))}</div>
            <p className="muted small">Você já entra na fila. Quando 10 pessoas entrarem, o Vubby sorteia 2 capitães.</p>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn ghost" onClick={() => setOpening(null)}>Cancelar</button>
              <button className="btn primary" disabled={opening.pool.length < 3} onClick={async () => { const o = opening; setOpening(null); await call('mix_open', { sid: server.id, ip: o.ip, pool: o.pool }) }}>Abrir mix</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
