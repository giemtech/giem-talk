import { useEffect, useState } from 'react'
import { Avatar } from './ui'
import { PrivacyPanel } from './Account'
import { useSettings, setSettings, resetSettings, LIGHT_MODE, isLightMode, DEFAULTS, THEMES } from '../lib/settings'
import { Badges } from './ui'
import { displayName, encodeSetup, getConfig, clearConfig, isElectron, sounds, getRemember, setRemember, sb, uploadFile, isPremium, steamCover, since, timeLabel, nameFx, bannerOf, SOUND_PACKS, playPack, HOTKEY_ACTIONS, keyToAccel, mouseToAccel, accelLabel, keyLabelOf } from '../lib/core'

// Atalhos: clica em "Definir" e aperta as teclas
function HotkeysPanel({ s }) {
  const [rec, setRec] = useState(null)
  const [msg, setMsg] = useState('')
  const [loose, setLoose] = useState(!isElectron()) // navegador ou programa novo: qualquer tecla sozinha
  const [mouseOk, setMouseOk] = useState(false) // botões do mouse: só no programa novo
  useEffect(() => { window.giem?.hotkeyHook?.().then((v) => { setLoose(!!v); setMouseOk(!!v) }).catch(() => {}) }, [])
  useEffect(() => {
    if (!rec) return
    window.__vubbyRecording = true
    const save = (a, label) => {
      const used = Object.entries(s.hotkeys || {}).find(([k, v]) => v === a && k !== rec)
      if (used) { setMsg(`${accelLabel(a, s.hotkeyLabels?.[used[0]])} já está em outro atalho.`); return }
      const lone = !a.includes('+') && !/^F\d|^Mouse|^num|^Media|^Volume|^Insert$|^Pause$|^Home$|^End$|^Page|lock$|^PrintScreen$/.test(a)
      const warn = lone ? `Atenção: ${accelLabel(a, label)} sozinha dispara o atalho sempre que você apertar essa tecla, até digitando no chat.` : ''
      setSettings({ hotkeys: { ...s.hotkeys, [rec]: a }, hotkeyLabels: { ...(s.hotkeyLabels || {}), [rec]: label || null } }); setMsg(warn); setRec(null)
    }
    const h = (e) => {
      e.preventDefault(); e.stopPropagation()
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return
      if (e.key === 'Escape') { setRec(null); return }
      if (e.key === 'Backspace') { const hk = { ...s.hotkeys }; delete hk[rec]; setSettings({ hotkeys: hk }); setRec(null); return }
      const a = keyToAccel(e, loose)
      if (!a) { setMsg(loose ? 'Essa tecla não pode ser usada. Tente outra.' : 'Use Ctrl, Alt ou Shift junto com uma tecla, ou uma tecla sozinha como F1–F24, Insert, Pause ou o teclado numérico.'); return }
      save(a, keyLabelOf(e))
    }
    const m = (e) => {
      if (!mouseOk) return
      const a = mouseToAccel(e)
      if (a) { e.preventDefault(); e.stopPropagation(); save(a) }
    }
    const block = (e) => { if (mouseOk && e.button > 2) e.preventDefault() }
    window.addEventListener('keydown', h, true)
    window.addEventListener('mousedown', m, true); window.addEventListener('mouseup', block, true); window.addEventListener('auxclick', block, true)
    return () => {
      window.removeEventListener('keydown', h, true); window.removeEventListener('mousedown', m, true)
      window.removeEventListener('mouseup', block, true); window.removeEventListener('auxclick', block, true); window.__vubbyRecording = false
    }
  }, [rec, s.hotkeys, loose, mouseOk])
  return <>
    <p className="muted">Escolha as teclas para cada função. {isElectron() ? 'No programa de PC eles funcionam mesmo com o jogo aberto em tela cheia.' : 'No navegador eles só funcionam com o Vubby aberto na frente. No programa de PC funcionam até dentro do jogo.'}</p>
    {HOTKEY_ACTIONS.filter(([k]) => (k !== 'show' && k !== 'clip') || isElectron()).map(([k, label]) => (
      <div key={k} className="set-row hk-row">
        <div><b>{label}</b></div>
        <button className={'hk-key' + (rec === k ? ' rec' : '') + (s.hotkeys?.[k] ? ' set' : '')} onClick={() => { setMsg(''); setRec(rec === k ? null : k) }}>
          {rec === k ? (mouseOk ? 'Aperte a tecla ou botão do mouse…' : 'Aperte a tecla…') : s.hotkeys?.[k] ? accelLabel(s.hotkeys[k], s.hotkeyLabels?.[k]) : 'Definir'}</button>
        {s.hotkeys?.[k] && rec !== k && <button className="icon-btn" title="Tirar atalho" onClick={() => { const hk = { ...s.hotkeys }; delete hk[k]; setSettings({ hotkeys: hk }) }}>✕</button>}
      </div>
    ))}
    {rec && <p className="muted small">Esc cancela · Backspace apaga o atalho</p>}
    {msg && <p className="hk-msg">{msg}</p>}
    <p className="muted small">{mouseOk
      ? 'Vale qualquer tecla sozinha (Ç, ~, ], / ?, Num 0, uma letra…), as teclas de mídia e os botões laterais do mouse. A tecla continua funcionando no jogo normalmente.'
      : !isElectron() ? 'Vale qualquer tecla sozinha. No navegador o atalho só funciona com o Vubby aberto na frente.'
      : isElectron() ? 'Para usar uma tecla sozinha qualquer ou os botões laterais do mouse, baixe o programa novo (versão 0.9.9 ou mais nova).'
      : 'Dica: combinações como Ctrl + Shift + M ou teclas F (F9, F10) não atrapalham o jogo.'}</p>
  </>
}

// Situação da ligação com o CS2 (só no programa de PC)
function Cs2Status() {
  const [st, setSt] = useState(null)
  const load = () => window.giem?.cs2Status?.().then(setSt)
  useEffect(() => { load() }, [])
  if (!isElectron()) return <div className="set-row col"><div><b>Ligação com o CS2</b><span>Funciona no programa de PC.</span></div></div>
  if (!window.giem?.cs2Status) return <div className="set-row col"><div><b>Ligação com o CS2</b><span>Baixe o programa novo do Vubby para ativar.</span></div></div>
  return (
    <div className="set-row">
      <div><b>Ligação com o CS2 e o Dota 2</b><span>{!st ? 'Verificando…' : st.installed ? (st.lastData ? '✅ Funcionando: recebendo dados do jogo' : '✅ Pronta. Se o CS2 já estava aberto, feche e abra o jogo de novo.') : '⚠️ ' + (st.error || 'Não instalada')}</span></div>
      <button className="btn ghost small" onClick={async () => { await window.giem.cs2Install(); load() }}>Instalar de novo</button>
    </div>
  )
}

// ---------- Premium ----------
export const PremTag = () => <span className="prem-pill">VUBBY+</span>
const DEMO_PLANS = [{ id: 'mensal', name: 'Mensal', days: 30, price_cents: 990 }, { id: 'trimestral', name: '3 meses', days: 90, price_cents: 2690 }, { id: 'anual', name: 'Anual', days: 365, price_cents: 8990 }]
const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export function PremiumInfo({ onClose }) {
  const demo = location.hash.startsWith('#demo')
  const [plans, setPlans] = useState(demo ? DEMO_PLANS : null), [pick, setPick] = useState('anual')
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [wait, setWait] = useState(null), [paid, setPaid] = useState(false)
  useEffect(() => { if (!demo) sb().from('plans').select('*').eq('active', true).order('position').then(({ data }) => { setPlans(data || []); if (data?.length && !data.some((x) => x.id === 'anual')) setPick(data[0].id) }) }, [])
  useEffect(() => { // espera a confirmação do pagamento
    if (!wait) return
    const t = setInterval(async () => {
      const { data } = await sb().from('payments').select('status').eq('id', wait).maybeSingle()
      if (data?.status === 'aprovado') { setPaid(true); setWait(null) }
      if (data?.status === 'recusado' || data?.status === 'cancelado') { setErr('O pagamento não foi aprovado. Tente de novo ou use outra forma.'); setWait(null) }
    }, 4000)
    return () => clearInterval(t)
  }, [wait])
  const buy = async () => {
    setErr(''); if (demo) return setWait('demo')
    setBusy(true)
    const { data, error } = await sb().functions.invoke('pay-create', { body: { plan: pick } })
    setBusy(false)
    let msg = data?.error
    if (error && !msg) { try { msg = (await error.context?.json?.())?.error } catch { /* */ } }
    if (msg || !data?.url) return setErr(msg || 'Não foi possível abrir o pagamento agora.')
    window.open(data.url, '_blank'); setWait(data.id)
  }
  const month = (p) => brl(Math.round(p.price_cents / (p.days / 30)))
  const base = plans?.find((p) => p.days <= 31)
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="prem-modal">
        <div className="prem-hero"><span className="plus-tag big">VUBBY+</span></div>
        {paid ? <><h3>🎉 VUBBY+ liberado!</h3><p>Obrigado por apoiar o Vubby. Todos os recursos já estão liberados na sua conta.</p>
          <button className="btn primary" onClick={onClose}>Aproveitar</button></> : <>
        <h3>Assine o VUBBY+</h3>
        <ul>
          <li>🎨 Todos os temas, cores e papéis de parede</li>
          <li>🖼️ Molduras, avatar em GIF e galeria de avatares</li>
          <li>✨ Animações na tela, jogos, emoticons e sons próprios</li>
          <li>📁 Grupos de amigos e ♫ “Ouvindo agora”</li>
          <li>🌌 Capas, nome brilhante, emblema e cartão colorido</li>
          <li>⭐ Figurinhas ilimitadas e arquivos até 25 MB</li>
          <li>🎮 Jogo no perfil e resumo das suas partidas</li>
          <li>📺 Compartilhar tela em 1080p 60fps</li>
        </ul>
        {plans === null ? <div className="loader small" /> : !plans.length ? <p className="muted small">Assinaturas em breve.</p> : <>
          <div className="plan-list">{plans.map((p) => {
            const save = base && p.days > 31 ? Math.round(100 - (p.price_cents / (p.days / 30)) / base.price_cents * 100) : 0
            return (
              <button key={p.id} className={'plan' + (pick === p.id ? ' on' : '')} onClick={() => setPick(p.id)}>
                {save >= 5 && <span className="plan-save">-{save}%</span>}
                <b>{p.name}</b><strong>{brl(p.price_cents)}</strong><span>{p.days > 31 ? month(p) + '/mês' : 'por mês'}</span>
              </button>)
          })}</div>
          {wait ? <div className="pay-wait"><div className="loader small" /><div><b>Aguardando o pagamento…</b><span>Termine na página que abriu. Com PIX, a liberação é na hora.</span></div></div>
            : <button className="btn primary" disabled={busy} onClick={buy}>{busy ? 'Abrindo…' : 'Assinar com PIX ou cartão'}</button>}
          {err && <div className="error">{err}</div>}
          <p className="muted small">Pagamento seguro pelo Mercado Pago. Sem renovação automática: quando acabar, é só renovar. Arrependeu? Devolvemos em até 7 dias.</p>
        </>}
        <button className="link" onClick={onClose}>Agora não</button></>}
      </div>
    </div>
  )
}
// Área bloqueada: aparece apagada com o selo Premium; clicar abre a explicação
function Locked({ locked, onAsk, children }) {
  if (!locked) return children
  return <div className="prem-lock" onClickCapture={(e) => { e.preventDefault(); e.stopPropagation(); onAsk() }}>{children}</div>
}

function Toggle({ k, label, hint, s, locked, onAsk }) {
  return (
    <label className={'set-row' + (locked ? ' locked' : '')} onClick={locked ? (e) => { e.preventDefault(); onAsk() } : undefined}>
      <div><b>{label}{locked && <PremTag />}</b>{hint && <span>{hint}</span>}</div>
      <button type="button" className={'switch' + (s[k] ? ' on' : '')} onClick={() => !locked && setSettings({ [k]: !s[k] })}><i /></button>
    </label>
  )
}
function Choice({ k, label, hint, options, s, lockedValues = [], onAsk }) {
  return (
    <div className="set-row">
      <div><b>{label}</b>{hint && <span>{hint}</span>}</div>
      <div className="seg">{options.map(([v, t]) => {
        const lk = lockedValues.includes(v)
        return <button key={v} className={(s[k] === v ? 'on' : '') + (lk ? ' locked' : '')} onClick={() => (lk ? onAsk() : setSettings({ [k]: v }))}>{t}{lk && ' 💎'}</button>
      })}</div>
    </div>
  )
}

function RememberRow() {
  const [on, setOn] = useState(getRemember())
  return (
    <label className="set-row">
      <div><b>Manter conectado</b><span>Entra sozinho quando você abre o programa. Desligado: pede a senha toda vez que abrir.</span></div>
      <button type="button" className={'switch' + (on ? ' on' : '')} onClick={() => { setRemember(!on); setOn(!on) }}><i /></button>
    </label>
  )
}

const SECTIONS = [
  ['conta', 'Minha conta'], ['aparencia', 'Aparência'], ['atividade', 'Jogos e atividade'], ['desempenho', 'Desempenho'], ['voz', 'Voz e vídeo'], ['atalhos', 'Atalhos'],
  ['notificacoes', 'Notificações'], ['privacidade', 'Privacidade'], ['seguranca', 'Conta e segurança'], ['avancado', 'Avançado'],
]
const ACCENTS = ['#7C4DFF', '#5EEAD4', '#F9A8D4', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4', '#a3e635']
const WALLS = [['textura', 'Textura'], ['liso', 'Liso'], ['degrade', 'Degradê'], ['estrelas', 'Estrelas'], ['imagem', 'Minha imagem']]

function ThemeCard({ id, t, on }) {
  const v = t.v
  return (
    <button className={'theme-card' + (on ? ' on' : '')} onClick={() => setSettings({ theme: id, accent: '', bubbleOut: '' })}>
      <div className="tc-preview" style={{ background: v.wall }}>
        <div className="tc-side" style={{ background: v.bg1 }} />
        <div className="tc-msgs">
          <i style={{ background: v['bubble-in'] }} /><i className="out" style={{ background: v['bubble-out'] }} /><i style={{ background: v['bubble-in'], width: '45%' }} />
        </div>
      </div>
      <span>{t.name}</span>
    </button>
  )
}

function AdminPanel() {
  const [tab, setTab] = useState('usuarios')
  const [users, setUsers] = useState([]), [sugs, setSugs] = useState([]), [stats, setStats] = useState(null), [q, setQ] = useState('')
  const [err, setErr] = useState(''), [reps, setReps] = useState([]), [pays, setPays] = useState([]), [plans, setPlans] = useState([]), [invs, setInvs] = useState([]), [inv, setInv] = useState({ note: '', uses: 1, days: 7 }), [newInv, setNewInv] = useState(null)
  const load = async () => {
    const [u, st, sg, rp] = await Promise.all([sb().rpc('admin_users'), sb().rpc('admin_stats'), sb().from('suggestions').select('*').order('created_at', { ascending: false }), sb().rpc('admin_reports')])
    if (u.error) return setErr(u.error.message)
    setUsers(u.data || []); setStats(st.data); setSugs(sg.data || []); setReps(rp.data || [])
    const [py, pl] = await Promise.all([sb().rpc('admin_payments'), sb().from('plans').select('*').order('position')])
    setPays(py.data || []); setPlans(pl.data || [])
    const iv = await sb().rpc('admin_invites'); setInvs(iv.data || [])
  }
  const resolve = async (r, act) => {
    const ask = { apagar: 'Apagar a mensagem denunciada?', suspender: `Apagar a mensagem e suspender ${r.target_name} por 7 dias?`, banir: `Banir ${r.target_name} do Vubby? Ele não consegue mais mandar nada.` }[act]
    if (ask && !confirm(ask)) return
    const { error } = await sb().rpc('admin_resolve_report', { rid: r.id, act, days: 7 }); error ? alert(error.message) : load()
  }
  const createInv = async () => {
    const { data, error } = await sb().rpc('admin_create_invite', { note: inv.note.trim() || null, max_uses: +inv.uses || 1, days: +inv.days || 0 })
    if (error) return alert(error.message)
    setNewInv(data); setInv({ note: '', uses: 1, days: 7 }); load()
  }
  const invMsg = (c) => `Oi! Te convidei para testar o Vubby 💜\nBaixe aqui: https://giemtech.com.br/vubby/?c=${c}\nCódigo do convite: ${c}`
  const savePlan = async (p, reais, active) => {
    const cents = Math.round(Number(String(reais).replace(',', '.')) * 100)
    if (!(cents >= 100)) return alert('Preço mínimo R$ 1,00')
    const { error } = await sb().rpc('admin_set_plan', { pid: p.id, price: cents, act: active }); error ? alert(error.message) : load()
  }
  const modUser = async (u, act, days = 7) => {
    const ask = { suspender: `Suspender ${u.display_name || u.username} por ${days} dias?`, banir: `Banir ${u.display_name || u.username} do Vubby?`, liberar: 'Tirar a suspensão/banimento?' }[act]
    if (!confirm(ask)) return
    const { error } = await sb().rpc('admin_moderate_user', { uid: u.id, act, days }); error ? alert(error.message) : load()
  }
  useEffect(() => { load() }, [])
  const prem = async (id, days, forever) => { const { error } = await sb().rpc('admin_set_premium', { uid: id, days, forever }); error ? alert(error.message) : load() }
  const unprem = async (id) => { if (confirm('Tirar o Premium deste usuário?')) { await sb().rpc('admin_remove_premium', { uid: id }); load() } }
  const sugStatus = async (id, status) => { await sb().from('suggestions').update({ status }).eq('id', id); load() }
  const names = Object.fromEntries(users.map((u) => [u.id, u.display_name || u.username]))
  const list = users.filter((u) => (u.username + ' ' + (u.display_name || '') + ' ' + (u.email || '')).toLowerCase().includes(q.toLowerCase()))
  if (err) return <div className="error">{err}</div>
  return <>
    {stats && <div className="stats-grid">
      {[['Usuários', stats.usuarios], ['Premium', stats.premium], ['Servidores', stats.servidores], ['Mensagens', stats.mensagens], ['Mensagens hoje', stats.mensagens_hoje], ['Sugestões novas', stats.sugestoes_novas], ['Denúncias abertas', stats.denuncias_abertas || 0]]
        .map(([l, n]) => <div key={l} className="stat"><b>{n}</b><span>{l}</span></div>)}
    </div>}
    <div className="seg big"><button className={tab === 'usuarios' ? 'on' : ''} onClick={() => setTab('usuarios')}>Usuários</button>
      <button className={tab === 'denuncias' ? 'on' : ''} onClick={() => setTab('denuncias')}>🚩 Denúncias {stats?.denuncias_abertas ? `(${stats.denuncias_abertas})` : ''}</button>
      <button className={tab === 'pagamentos' ? 'on' : ''} onClick={() => setTab('pagamentos')}>💰 Vendas</button>
      <button className={tab === 'convites' ? 'on' : ''} onClick={() => setTab('convites')}>📩 Convites</button>
      <button className={tab === 'sugestoes' ? 'on' : ''} onClick={() => setTab('sugestoes')}>Sugestões {stats?.sugestoes_novas ? `(${stats.sugestoes_novas})` : ''}</button></div>
    {tab === 'convites' && <div style={{ marginTop: 10 }}>
      <p className="muted small">Quem tem um código consegue baixar o programa em <b>giemtech.com.br/vubby</b>. A página não aparece no site nem no Google.</p>
      <div className="inv-form">
        <input placeholder="Para quem? (ex.: Felipe)" value={inv.note} onChange={(e) => setInv({ ...inv, note: e.target.value })} />
        <label>Usos<input type="number" min="1" max="1000" value={inv.uses} onChange={(e) => setInv({ ...inv, uses: e.target.value })} /></label>
        <label>Vale por (dias)<input type="number" min="0" max="365" value={inv.days} onChange={(e) => setInv({ ...inv, days: e.target.value })} /></label>
        <button className="btn primary" onClick={createInv}>Gerar convite</button>
      </div>
      {newInv && <div className="inv-new"><b>{newInv}</b><button className="btn small primary" onClick={() => navigator.clipboard.writeText(invMsg(newInv))}>Copiar mensagem</button>
        <a className="btn small ghost" href={'https://wa.me/?text=' + encodeURIComponent(invMsg(newInv))} target="_blank" rel="noreferrer">Mandar no WhatsApp</a></div>}
      <div className="admin-list">{!invs.length && <p className="muted">Nenhum convite ainda.</p>}{invs.map((x) => {
        const dead = (x.expires_at && new Date(x.expires_at) < new Date()) || x.uses >= x.max_uses
        return (
          <div key={x.code} className={'admin-row' + (dead ? ' inv-dead' : '')}><div className="ar-info"><b>{x.code}{x.note ? ' · ' + x.note : ''}</b>
            <span>{x.uses}/{x.max_uses} usos · {x.expires_at ? (dead && x.uses < x.max_uses ? 'vencido' : 'vale até ' + new Date(x.expires_at).toLocaleDateString('pt-BR')) : 'sem validade'}{x.last_used_at ? ' · último uso ' + timeLabel(x.last_used_at) : ''}</span></div>
            {!dead && <div className="ar-actions"><button className="btn small ghost" onClick={() => navigator.clipboard.writeText(invMsg(x.code))}>Copiar</button>
              <button className="btn small danger" onClick={async () => { if (confirm('Cancelar este convite?')) { await sb().rpc('admin_disable_invite', { c: x.code }); load() } }}>Cancelar</button></div>}
          </div>)
      })}</div>
    </div>}
    {tab === 'pagamentos' && <div style={{ marginTop: 10 }}>
      <div className="field-label">Preços dos planos</div>
      <div className="admin-list">{plans.map((p) => <PlanRow key={p.id} p={p} onSave={savePlan} />)}</div>
      <div className="field-label">Vendas {(() => { const ok = pays.filter((x) => x.status === 'aprovado'); return ok.length ? `· ${ok.length} aprovadas · ${brl(ok.reduce((a, x) => a + x.amount_cents, 0))}` : '' })()}</div>
      <div className="admin-list">{!pays.length && <p className="muted">Nenhuma venda ainda.</p>}{pays.map((x) => (
        <div key={x.id} className={'admin-row pay ' + x.status}><div className="ar-info"><b>{brl(x.amount_cents)} · {x.plan_id} · <em>{x.status}</em>{x.method ? ' · ' + x.method : ''}</b>
          <span>{x.user_name} · {x.email} · {timeLabel(x.created_at)}</span></div></div>))}</div>
    </div>}
    {tab === 'denuncias' && <div className="admin-list" style={{ marginTop: 10 }}>
      {!reps.length && <p className="muted">Nenhuma denúncia. Quando alguém denunciar uma mensagem ou usuário, aparece aqui.</p>}
      {reps.map((r) => (
        <div key={r.id} className={'admin-row rep ' + r.status}>
          <div className="ar-info"><b>🚩 {r.reason} · contra {r.target_name || 'usuário'} {r.target_banned && <span className="adm-tag">BANIDO</span>}{new Date(r.target_suspended || 0) > new Date() && <span className="adm-tag">SUSPENSO</span>}</b>
            {r.snapshot && <span className="rep-snap">“{r.snapshot}”</span>}
            {r.details && <span>Detalhes: {r.details}</span>}
            <span>Por {r.reporter_name} · {timeLabel(r.created_at)}{r.server_name ? ' · servidor ' + r.server_name : ' · conversa privada / perfil'}{r.previous ? ` · ${r.previous} outra(s) denúncia(s) contra ele` : ''}</span>
            {r.status !== 'aberta' && <em>{r.status}{r.action ? ' · ' + r.action : ''}</em>}
          </div>
          {r.status === 'aberta' && <div className="ar-actions">
            <button className="btn small ghost" onClick={() => resolve(r, 'descartar')}>Descartar</button>
            {r.message_id && <button className="btn small ghost" onClick={() => resolve(r, 'apagar')}>Apagar mensagem</button>}
            <button className="btn small primary" onClick={() => resolve(r, 'suspender')}>Suspender 7 dias</button>
            <button className="btn small danger" onClick={() => resolve(r, 'banir')}>Banir</button>
          </div>}
        </div>
      ))}
    </div>}
    {tab === 'usuarios' && <>
      <input placeholder="Procurar por nome, usuário ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} style={{ margin: '10px 0' }} />
      <div className="admin-list">{list.map((u) => {
        const p = isPremium(u)
        return (
          <div key={u.id} className="admin-row">
            <div className="ar-info"><b>{u.display_name || u.username} {p && <span className="plus-tag">VUBBY+</span>} {u.is_admin && <span className="adm-tag">ADMIN</span>}</b>
              <span>@{u.username} · {u.email}</span>
              <span>Entrou {new Date(u.created_at).toLocaleDateString('pt-BR')} · {u.messages} mensagens{u.last_sign_in_at ? ' · último acesso ' + timeLabel(u.last_sign_in_at) : ''}</span>
              {p && <span className="prem-info">💎 Premium {u.premium_forever ? 'para sempre' : 'até ' + new Date(u.premium_until).toLocaleDateString('pt-BR')}</span>}
              {u.banned ? <span className="ban-info">⛔ Banido</span> : new Date(u.suspended_until || 0) > new Date() && <span className="ban-info">⏸️ Suspenso até {new Date(u.suspended_until).toLocaleDateString('pt-BR')}</span>}
            </div>
            <div className="ar-actions">
              <button className="btn small primary" onClick={() => prem(u.id, 30, false)}>+30 dias</button>
              <button className="btn small ghost" onClick={() => prem(u.id, 365, false)}>+1 ano</button>
              <button className="btn small ghost" onClick={() => prem(u.id, 0, true)}>Para sempre</button>
              {p && <button className="btn small danger" onClick={() => unprem(u.id)}>Tirar</button>}
              {!u.is_admin && (u.banned || new Date(u.suspended_until || 0) > new Date()
                ? <button className="btn small ghost" onClick={() => modUser(u, 'liberar')}>Liberar conta</button>
                : <><button className="btn small ghost" onClick={() => modUser(u, 'suspender')}>Suspender</button><button className="btn small danger" onClick={() => modUser(u, 'banir')}>Banir</button></>)}
            </div>
          </div>
        )
      })}</div>
    </>}
    {tab === 'sugestoes' && <div className="admin-list" style={{ marginTop: 10 }}>
      {!sugs.length && <p className="muted">Nenhuma sugestão ainda. Seus amigos mandam com <b>!sugestao ideia</b> para o Vubby.</p>}
      {sugs.map((g) => (
        <div key={g.id} className={'admin-row sug ' + g.status}>
          <div className="ar-info"><b>💡 {g.content}</b><span>{names[g.user_id] || 'usuário'} · {timeLabel(g.created_at)} · <em>{g.status}</em></span></div>
          <div className="ar-actions">
            {g.status === 'nova' && <button className="btn small ghost" onClick={() => sugStatus(g.id, 'lida')}>Marcar lida</button>}
            {g.status !== 'feita' && <button className="btn small primary" onClick={() => sugStatus(g.id, 'feita')}>Feita ✔</button>}
            {g.status !== 'descartada' && <button className="btn small danger" onClick={() => sugStatus(g.id, 'descartada')}>Descartar</button>}
          </div>
        </div>
      ))}
    </div>}
  </>
}

function GpuPanel() {
  const [g, setG] = useState(null)
  useEffect(() => { window.giem.gpuGet().then(setG) }, [])
  if (!g) return null
  const name = { amd: 'AMD', nvidia: 'NVIDIA', intel: 'Intel' }[g.vendor] || 'desconhecida'
  return <>
    <div className="field-label">Placa de vídeo</div>
    <div className="set-row"><div><b>Usar a placa de vídeo no Vubby (aceleração)</b>
      <span className="muted small">Placa detectada: {name}. {g.hw ? 'Ligado: o Vubby fica mais leve e os clipes saem em alta qualidade.' : 'Desligado: evita a seta do mouse sumir dentro dos jogos (comum em placas AMD). Os clipes ficam em 720p.'}{g.auto && !g.hw ? ' Foi desligado sozinho porque sua placa é AMD.' : ''}</span></div>
      <button className="btn small ghost" onClick={() => { if (confirm(`${g.hw ? 'Desligar' : 'Ligar'} a aceleração? O Vubby vai reiniciar.`)) window.giem.gpuSet(!g.hw) }}>{g.hw ? 'Desligar' : 'Ligar'}</button></div>
  </>
}

function PlanRow({ p, onSave }) {
  const [v, setV] = useState((p.price_cents / 100).toFixed(2).replace('.', ','))
  return (
    <div className="admin-row"><div className="ar-info"><b>{p.name} · {p.days} dias</b><span>{p.active ? 'À venda' : 'Escondido'}</span></div>
      <div className="ar-actions"><span className="muted">R$</span><input className="price-in" value={v} onChange={(e) => setV(e.target.value)} />
        <button className="btn small primary" onClick={() => onSave(p, v, p.active)}>Salvar</button>
        <button className="btn small ghost" onClick={() => onSave(p, v, !p.active)}>{p.active ? 'Esconder' : 'Mostrar'}</button></div></div>
  )
}

function GamesPanel({ s, myGame }) {
  const can = isElectron() && !!window.giem.listProcesses
  const custom = s.customGames || {}
  const add = (exe) => {
    const name = prompt(`Nome do jogo para ${exe}:`, exe.replace(/\.exe$/, ''))
    if (name) { setSettings({ customGames: { ...custom, [exe]: name.trim() } }); setProcs(null) }
  }
  return <>
    <Toggle s={s} k="showGame" label="Mostrar o jogo que estou jogando" hint="Seus amigos veem “Jogando …” embaixo do seu nome." />
    <div className="field-label" style={{ marginTop: 16 }}>Jogo detectado agora</div>
    {!can ? <p className="muted small">A detecção de jogos funciona no programa de PC a partir da versão 0.6. Baixe a versão nova para ativar.</p>
      : myGame ? <div className="game-card big"><div className="gc-row">{myGame.steam ? <img src={steamCover(myGame.steam)} alt="" /> : myGame.icon ? <img className="gc-exe" src={myGame.icon} alt="" /> : <div className="gc-ico">🎮</div>}
        <div><b>{myGame.name}</b><span>Jogando {since(myGame.since)}{!s.showGame && ' · oculto para os amigos'}</span></div></div></div>
      : <p className="muted small">Nenhum jogo aberto agora. Abra um jogo e ele aparece aqui e ao lado do seu nome, com o ícone do jogo.</p>}
  </>
}

export default function SettingsScreen({ me, myGame, myMusic, textChannels = [], demo, onClose, onLogout, onEditProfile }) {
  const s = useSettings()
  const [tab, setTab] = useState('conta')
  const [copied, setCopied] = useState(false)
  const prem = isPremium(me)
  const [askPrem, setAskPrem] = useState(false)
  const ask = () => setAskPrem(true)
  const [info, setInfo] = useState(null)
  const [mics, setMics] = useState([])
  useEffect(() => { if (isElectron()) window.giem.appInfo?.().then(setInfo) }, [])
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [onClose])
  useEffect(() => {
    if (tab === 'voz') navigator.mediaDevices?.enumerateDevices?.().then((d) => setMics(d.filter((x) => x.kind === 'audioinput' && x.label)))
  }, [tab])
  const light = isLightMode(s)

  return (
    <div className="settings-screen">
      {askPrem && <PremiumInfo onClose={() => setAskPrem(false)} />}
      <nav className="set-nav">
        <div className="set-nav-inner">
          <div className="set-cat">CONFIGURAÇÕES</div>
          {SECTIONS.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}
          {me.is_admin && <><div className="set-cat" style={{ marginTop: 12 }}>DONO DO VUBBY</div>
            <button className={tab === 'admin' ? 'on' : ''} onClick={() => setTab('admin')}>👑 Painel admin</button></>}
          <hr />
          <button className="danger" onClick={onLogout}>Sair da conta</button>
          <div className="set-version">Vubby {__APP_VERSION__}{info ? ` · programa ${info.shell}` : ''}</div>
        </div>
      </nav>
      <main className="set-main">
        <button className="set-close" onClick={onClose} title="Fechar (Esc)">✕<span>ESC</span></button>
        <div className="set-content">
          {tab === 'seguranca' && <PrivacyPanel me={me} demo={demo} />}
          {tab === 'conta' && <>
            <h2>Minha conta</h2>
            <div className="acc-card">
              <div className="acc-banner" style={bannerOf(me)} />
              <div className="acc-row"><Avatar p={me} size={72} /><div><b className={nameFx(me)} style={{ color: me.name_color || undefined }}>{displayName(me)}<Badges p={me} /></b><span>@{me.username} <button className="copy-at" title="Copiar meu @" onClick={() => navigator.clipboard.writeText('@' + me.username)}>📋</button>{isPremium(me) ? ' · 💎 Premium' : ''}</span></div>
                <button className="btn primary" onClick={onEditProfile}>Editar perfil</button></div>
            </div>
            <p className="muted small">Avatar, nome de exibição, frase pessoal, cores e bio ficam em “Editar perfil”.</p>
            <RememberRow />
          </>}

          {tab === 'aparencia' && <>
            <h2>Aparência</h2>
            {!prem && <div className="prem-banner" onClick={ask}><b>💎 Deixe o Vubby com a sua cara</b><span>Temas, cores e papel de parede são do Premium. Você está usando o visual padrão do Vubby.</span></div>}
            <Locked locked={!prem} onAsk={ask}>
            <div className="field-label">Tema</div>
            <div className="theme-grid">{Object.entries(THEMES).map(([id, t]) => <ThemeCard key={id} id={id} t={t} on={s.theme === id} />)}</div>
            <div className="field-label" style={{ marginTop: 14 }}>Cor de destaque</div>
            <div className="swatches">
              {ACCENTS.map((c) => <button key={c} className={'sw' + (s.accent === c ? ' on' : '')} style={{ background: c }} onClick={() => setSettings({ accent: c })} />)}
              <input type="color" value={s.accent || THEMES[s.theme]?.v.accent || '#7C4DFF'} onChange={(e) => setSettings({ accent: e.target.value })} />
              {s.accent && <button className="link" onClick={() => setSettings({ accent: '' })}>Usar a do tema</button>}
            </div>
            <div className="field-label" style={{ marginTop: 14 }}>Cor do meu balão de mensagem</div>
            <div className="swatches">
              {['#7C4DFF', '#0f766e', '#be3a82', '#2563eb', '#16a34a', '#ea580c', '#dc2626', '#cfe5ff', '#dcf8c6', '#374151'].map((c) =>
                <button key={c} className={'sw' + (s.bubbleOut === c ? ' on' : '')} style={{ background: c }} onClick={() => setSettings({ bubbleOut: c })} />)}
              <input type="color" value={s.bubbleOut || THEMES[s.theme]?.v['bubble-out'] || '#7C4DFF'} onChange={(e) => setSettings({ bubbleOut: e.target.value })} />
              {s.bubbleOut && <button className="link" onClick={() => setSettings({ bubbleOut: '' })}>Usar a do tema</button>}
            </div>
            <div className="field-label" style={{ marginTop: 14 }}>Papel de parede das conversas</div>
            <div className="seg wrap">{WALLS.map(([v, t]) => <button key={v} className={s.wallpaperStyle === v ? 'on' : ''} onClick={() => setSettings({ wallpaperStyle: v })}>{t}</button>)}</div>
            {s.wallpaperStyle === 'imagem' && <div className="row">
              <label className="btn ghost">🖼️ Escolher imagem<input type="file" accept="image/*" hidden onChange={async (e) => {
                const f = e.target.files[0]; if (!f) return
                if (demo) return setSettings({ wallpaperImage: URL.createObjectURL(f) })
                try { const up = await uploadFile(me.id, f, 1920); setSettings({ wallpaperImage: up.url }) } catch (x) { alert(x.message) }
              }} /></label>
              {s.wallpaperImage && <img className="wall-thumb" src={s.wallpaperImage} alt="" />}
            </div>}
            </Locked>
            <div className="field-label" style={{ marginTop: 14 }}>Mais opções</div>
            <Choice s={s} k="layout" label="Visual do Vubby" hint="Novo: perfil em cima e abas de Conversas, Servidores e Amigos. Clássico: barra de servidores na esquerda."
              options={[['novo', 'Novo'], ['classico', 'Clássico']]} />
            <Choice s={s} k="msgStyle" label="Estilo das mensagens" hint="Lista: avatar e nome em cada mensagem. Balões: suas mensagens de um lado e as dos outros do outro."
              options={[['auto', 'Automático'], ['lista', 'Lista'], ['balao', 'Balões']]} />
            <Toggle s={s} k="compact" label="Modo compacto" hint="Mensagens mais juntas, cabe mais conversa na tela." />
            <div className="set-row">
              <div><b>Tamanho da letra</b><span>Tamanho do texto nas conversas: {s.fontSize}px</span></div>
              <input type="range" min="12" max="20" value={s.fontSize} onChange={(e) => setSettings({ fontSize: +e.target.value })} />
            </div>
            <Toggle s={s} k="animations" label="Animações" hint="Efeitos ao abrir menus, figurinhas e a tela tremendo." />
          </>}

          {tab === 'atividade' && <><h2>Jogos e atividade</h2>
            {!prem && <div className="prem-banner" onClick={ask}><b>💎 Mostre o que você está jogando</b><span>O “Jogando…” com o ícone do jogo do lado do seu nome é do Premium.</span></div>}
            <Locked locked={!prem} onAsk={ask}><GamesPanel s={s} myGame={myGame} /></Locked>
            <h3 className="set-sub">🏆 Resumo das partidas {!prem && <PremTag />}</h3>
            <p className="muted small" style={{ margin: '0 0 8px' }}>Funciona com CS2, Dota 2 e League of Legends.</p>
            <Locked locked={!prem} onAsk={ask}>
              <Toggle s={s} k="matchSummary" label="Receber o resumo no fim de cada partida" hint="O bot do Vubby te manda, só para você, placar, abates, mortes, headshots, MVPs e os melhores rounds. Aí você escolhe se quer compartilhar num grupo. É só jogar com o Vubby aberto." />
              <Cs2Status />
            </Locked>
            <h3 className="set-sub">🎬 Clipes das jogadas {!prem && <PremTag />}</h3>
            <p className="muted small" style={{ margin: '0 0 8px' }}>{isElectron() ? 'Com um jogo aberto, o Vubby guarda sempre os últimos ~30 segundos da tela. Quando você faz 3 ou mais abates (CS2, Dota 2 e LoL), ele salva sozinho e o bot te manda no fim da partida para escolher o que guardar.' : 'Funciona no programa de PC do Vubby.'}</p>
            <Locked locked={!prem} onAsk={ask}>
              <Toggle s={s} k="clips" label="Ligar os clipes" hint="Grava a tela só enquanto um jogo está aberto. Usa um pouco de processador; se o PC pesar, desligue aqui." />
              <Choice s={s} k="clipsQuality" label="Qualidade dos clipes" hint="Alta usa a placa de vídeo e quase não pesa no jogo. Se travar, escolha Média ou Leve."
                options={[['alta', '1080p 60fps'], ['media', '1080p 30fps (recomendado)'], ['leve', '720p 30fps (mais leve)']]} />
              <Toggle s={s} k="clipsAuto" label="Salvar jogadas boas sozinho" hint="Triple kill, quadra, ACE, rampage, pentakill… Desligado, só salva quando você apertar o atalho “Salvar clipe” (em Atalhos)." />
              {isElectron() && window.giem?.clipsList && <div className="row"><button className="btn ghost" onClick={() => window.dispatchEvent(new CustomEvent('vubby-open-clips'))}>🎬 Ver meus clipes</button></div>}
              {isElectron() && !window.giem?.clipsList && <p className="muted small">Baixe o programa novo do Vubby (versão 0.9.11 ou mais nova) para usar os clipes.</p>}
            </Locked>
            <h3 className="set-sub">♫ Ouvindo agora {!prem && <PremTag />}</h3>
            <Locked locked={!prem} onAsk={ask}>
              <Toggle s={s} k="showMusic" label="Mostrar a música que estou ouvindo" hint="Aparece embaixo do seu nome quando você não está jogando. O programa reconhece sozinho os principais aplicativos de música." />
              <div className="set-row col">
                <div><b>Música detectada</b><span>{myMusic?.name ? '♫ ' + myMusic.name : isElectron() ? 'Nada tocando agora (ou o programa ainda é antigo)' : 'A detecção automática funciona no programa de PC'}</span></div>
              </div>
              <label className="set-row col"><div><b>Escrever na mão</b><span>Se preencher, aparece isso no lugar da música detectada.</span></div>
                <input value={s.musicText} maxLength={80} placeholder="Ex.: Racionais - Vida Loka" onChange={(e) => setSettings({ musicText: e.target.value })} /></label>
            </Locked></>}
          {tab === 'admin' && me.is_admin && <><h2>👑 Painel admin</h2>{demo ? <p className="muted">Painel disponível no app conectado.</p> : <AdminPanel />}</>}

          {tab === 'desempenho' && <>
            <h2>Desempenho</h2>
            <div className={'light-card' + (light ? ' on' : '')}>
              <div><b>⚡ Modo leve</b><span>Desliga animações e fundo, não carrega imagens sozinho e usa qualidade menor de câmera e tela. Ideal para PC mais fraco ou jogando ao mesmo tempo.</span></div>
              <button className={'btn ' + (light ? 'ghost' : 'primary')} onClick={() => setSettings(light ? Object.fromEntries(Object.keys(LIGHT_MODE).map((k) => [k, DEFAULTS[k]])) : LIGHT_MODE)}>
                {light ? 'Desativar' : 'Ativar modo leve'}</button>
            </div>
            <Toggle s={s} k="autoloadMedia" label="Carregar imagens automaticamente" hint="Desligado: as fotos só aparecem quando você clica." />
            <Toggle s={s} k="animatedStickers" label="Animação das figurinhas" hint="O efeito de “pulo” quando chega uma figurinha." />
            <Toggle s={s} k="animations" label="Animações da interface" />
            <Toggle s={s} k="wallpaper" label="Fundo com textura" />
          </>}

          {tab === 'atalhos' && <><h2>Atalhos de teclado</h2><HotkeysPanel s={s} /></>}
          {tab === 'voz' && <>
            <h2>Voz e vídeo</h2>
            <p className="muted small">As mudanças valem a partir da próxima vez que você entrar numa sala.</p>
            <Choice s={s} k="voiceQuality" label="Qualidade da voz" hint="Alta deixa a voz mais nítida. Máxima é para quem tem internet boa (usa mais dados). Vale a partir da próxima vez que entrar na sala."
              options={[['normal', 'Normal'], ['alta', 'Alta (recomendado)'], ['maxima', 'Máxima']]} />
            <Toggle s={s} k="noiseSuppression" label="Supressão de ruído" hint="Corta barulho de fundo, como ventilador e teclado. Se sua voz chegar abafada para os amigos, desligue." />
            <Toggle s={s} k="echoCancellation" label="Cancelamento de eco" hint="Evita que seus amigos se escutem de volta." />
            <Toggle s={s} k="autoGain" label="Ajuste automático de volume do microfone" />
            <Choice s={s} k="cameraQuality" label="Qualidade da câmera" options={[['360p', '360p (leve)'], ['720p', '720p HD']]} />
            <Choice s={s} k="screenQuality" label="Qualidade do compartilhamento de tela" hint={prem ? "Mais qualidade usa mais internet e processador." : "Sem o VUBBY+ a tela vai em 720p 30fps. 1080p é do VUBBY+."}
              options={[['720p30', '720p 30fps'], ['1080p30', '1080p 30fps'], ['1080p60', '1080p 60fps']]} lockedValues={prem ? [] : ['1080p30', '1080p60']} onAsk={ask} />
            {mics.length > 0 && <p className="muted small">Microfones encontrados: {mics.map((m) => m.label).join(' · ')}. Escolha qual usar na seta ao lado do botão “Microfone” durante a chamada.</p>}
          </>}

          {tab === 'notificacoes' && <>
            <h2>Notificações</h2>
            <Toggle s={s} k="sounds" label="Sons do Vubby" hint="Desligado, o Vubby fica totalmente em silêncio (as vozes da chamada continuam)." />
            {s.sounds && <div className="snd-list">
              {[['message', '💬 Mensagem nova'], ['join', '🔊 Alguém entra na sala de voz'], ['leave', '🔈 Alguém sai da sala de voz'], ['nudge', '📳 Chamar atenção'], ['wink', '✨ Animações e avisos (clipes, convites)']].map(([k, label]) => {
                const on = !s.soundsOff?.[k]
                return (
                  <label key={k} className="snd-row"><span>{label}</span>
                    <button type="button" className="btn small ghost" title="Ouvir" onClick={(e) => { e.preventDefault(); playPack(s.soundPack || 'vubby', k) }}>▶</button>
                    <button type="button" className={'switch' + (on ? ' on' : '')} onClick={() => setSettings({ soundsOff: { ...(s.soundsOff || {}), [k]: on } })}><i /></button>
                  </label>)
              })}
            </div>}
            <h3 className="set-sub">🎵 Sons personalizados {!prem && <PremTag />}</h3>
            <Locked locked={!prem} onAsk={ask}>
              <div className="sound-packs">{Object.entries(SOUND_PACKS).map(([k, p]) => (
                <button key={k} className={s.soundPack === k ? 'on' : ''} onClick={() => { setSettings({ soundPack: k }); playPack(k, 'message') }}>
                  <b>{p.name}</b><span onClick={(e) => { e.stopPropagation(); playPack(k, 'nudge') }}>▶ chamar atenção</span>
                </button>
              ))}</div>
              {[['message', 'Som de mensagem nova'], ['nudge', 'Som do “chamar atenção”']].map(([ev, label]) => (
                <div key={ev} className="set-row">
                  <div><b>{label}</b><span>{s.customSounds?.[ev] ? 'Usando o seu som' : 'Envie um áudio curto (mp3, wav ou ogg)'}</span></div>
                  <div className="row" style={{ margin: 0 }}>
                    <label className="btn ghost small">📁 Meu som<input type="file" accept="audio/*" hidden onChange={async (e) => {
                      const f = e.target.files[0]; if (!f) return
                      if (f.size > 2 * 1024 * 1024) return alert('Use um áudio de até 2 MB.')
                      try {
                        const url = demo ? URL.createObjectURL(f) : (await uploadFile(me.id, f, undefined, { limitMB: 2 })).url
                        setSettings({ customSounds: { ...(s.customSounds || {}), [ev]: url } }); new Audio(url).play().catch(() => {})
                      } catch (x) { alert(x.message) }
                    }} /></label>
                    {s.customSounds?.[ev] && <button className="btn ghost small" onClick={() => { const c = { ...s.customSounds }; delete c[ev]; setSettings({ customSounds: c }) }}>Tirar</button>}
                  </div>
                </div>
              ))}
            </Locked>
            <Toggle s={s} k="desktopNotif" label="Notificações no computador" hint="Aviso no canto da tela quando chega mensagem privada com o app minimizado." />
            <Toggle s={s} k="lfgAlerts" label="Avisos de “Procurando time”" hint="Avisa quando alguém do servidor monta um time e quando alguém entra no seu." />
            <Toggle s={s} k="nudgeShake" label="Tremer a janela ao receber “chamar atenção”" locked={!prem} onAsk={ask} />
          </>}

          {tab === 'privacidade' && <>
            <h2>Privacidade</h2>
            <Toggle s={s} k="readReceipts" label="Confirmação de leitura" hint="Mostra ✓✓ azul quando você lê. Se desligar, você também não vê quando os outros leram." />
            <Toggle s={s} k="sendTyping" label="Mostrar quando estou digitando" />
            <p className="muted small">Para ficar invisível, clique no seu avatar no canto inferior esquerdo e escolha “Invisível”.</p>
          </>}

          {tab === 'avancado' && <>
            <h2>Avançado</h2>
            {window.giem?.gpuGet && <GpuPanel />}
            {!import.meta.env.VITE_SUPABASE_URL && <>
            <div className="field-label">Código de configuração</div>
            <p className="muted small">Só é necessário em versões antigas do programa. Ele aponta para o servidor, não dá acesso à sua conta.</p>
            <textarea readOnly rows={3} value={encodeSetup(getConfig() || {})} />
            <div className="row">
              <button className="btn ghost" onClick={() => { navigator.clipboard.writeText(encodeSetup(getConfig() || {})); setCopied(true) }}>{copied ? 'Copiado!' : 'Copiar código'}</button>
            </div></>}
            <div className="row">
              <button className="btn ghost" onClick={() => { if (confirm('Voltar todas as configurações ao padrão?')) resetSettings() }}>Restaurar padrões</button>
              {!import.meta.env.VITE_SUPABASE_URL && <button className="btn ghost" onClick={() => { if (confirm('Trocar o servidor configurado?')) { clearConfig(); location.reload() } }}>Trocar servidor</button>}
            </div>
          </>}
        </div>
      </main>
    </div>
  )
}
