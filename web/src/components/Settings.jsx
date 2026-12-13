import { useEffect, useState } from 'react'
import { Avatar } from './ui'
import { useSettings, setSettings, resetSettings, LIGHT_MODE, isLightMode, DEFAULTS, THEMES } from '../lib/settings'
import { Badges } from './ui'
import { displayName, encodeSetup, getConfig, clearConfig, isElectron, sounds, getRemember, setRemember, sb, uploadFile, isPremium, steamCover, since, timeLabel, nameFx, bannerOf, SOUND_PACKS, playPack, HOTKEY_ACTIONS, keyToAccel, accelLabel } from '../lib/core'

// Atalhos: clica em "Definir" e aperta as teclas
function HotkeysPanel({ s }) {
  const [rec, setRec] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    if (!rec) return
    window.__vubbyRecording = true
    const h = (e) => {
      e.preventDefault(); e.stopPropagation()
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return
      if (e.key === 'Escape') { setRec(null); return }
      if (e.key === 'Backspace') { const hk = { ...s.hotkeys }; delete hk[rec]; setSettings({ hotkeys: hk }); setRec(null); return }
      const a = keyToAccel(e)
      if (!a) { setMsg('Use Ctrl, Alt ou Shift junto com uma tecla (ou uma tecla F1–F12).'); return }
      const used = Object.entries(s.hotkeys || {}).find(([k, v]) => v === a && k !== rec)
      if (used) { setMsg(`${accelLabel(a)} já está em outro atalho.`); return }
      setSettings({ hotkeys: { ...s.hotkeys, [rec]: a } }); setMsg(''); setRec(null)
    }
    window.addEventListener('keydown', h, true)
    return () => { window.removeEventListener('keydown', h, true); window.__vubbyRecording = false }
  }, [rec, s.hotkeys])
  return <>
    <p className="muted">Escolha as teclas para cada função. {isElectron() ? 'No programa de PC eles funcionam mesmo com o jogo aberto em tela cheia.' : 'No navegador eles só funcionam com o Vubby aberto na frente. No programa de PC funcionam até dentro do jogo.'}</p>
    {HOTKEY_ACTIONS.filter(([k]) => k !== 'show' || isElectron()).map(([k, label]) => (
      <div key={k} className="set-row hk-row">
        <div><b>{label}</b></div>
        <button className={'hk-key' + (rec === k ? ' rec' : '') + (s.hotkeys?.[k] ? ' set' : '')} onClick={() => { setMsg(''); setRec(rec === k ? null : k) }}>
          {rec === k ? 'Aperte as teclas…' : s.hotkeys?.[k] ? accelLabel(s.hotkeys[k]) : 'Definir'}</button>
        {s.hotkeys?.[k] && rec !== k && <button className="icon-btn" title="Tirar atalho" onClick={() => { const hk = { ...s.hotkeys }; delete hk[k]; setSettings({ hotkeys: hk }) }}>✕</button>}
      </div>
    ))}
    {rec && <p className="muted small">Esc cancela · Backspace apaga o atalho</p>}
    {msg && <p className="hk-msg">{msg}</p>}
    <p className="muted small">Dica: combinações como Ctrl + Shift + M ou teclas F (F9, F10) não atrapalham o jogo.</p>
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
export function PremiumInfo({ onClose }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="prem-modal">
        <div className="prem-hero"><span className="plus-tag big">VUBBY+</span></div>
        <h3>Recurso do Vubby+</h3>
        <p>Com o Vubby+ (Premium) você libera:</p>
        <ul>
          <li>🎨 Todos os temas, cores e papéis de parede</li>
          <li>🖼️ Molduras, avatar em GIF e galeria de avatares</li>
          <li>✨ Animações na tela, jogos, emoticons e sons próprios</li>
          <li>📁 Grupos de amigos e ♫ “Ouvindo agora”</li>
          <li>🌌 Capas prontas ou com sua imagem</li>
          <li>✨ Nome brilhante, emblema e cartão colorido</li>
          <li>⭐ Figurinhas ilimitadas e arquivos até 25 MB</li>
          <li>🎮 Mostrar o jogo que você está jogando</li>
          <li>📺 Compartilhar tela em 1080p 60fps</li>
          <li>📳 Tremer a janela no “chamar atenção”</li>
        </ul>
        <p className="muted small">Fale com o dono do Vubby para ativar o seu.</p>
        <button className="btn primary" onClick={onClose}>Entendi</button>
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
  ['notificacoes', 'Notificações'], ['privacidade', 'Privacidade'], ['avancado', 'Avançado'],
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
  const [err, setErr] = useState('')
  const load = async () => {
    const [u, st, sg] = await Promise.all([sb().rpc('admin_users'), sb().rpc('admin_stats'), sb().from('suggestions').select('*').order('created_at', { ascending: false })])
    if (u.error) return setErr(u.error.message)
    setUsers(u.data || []); setStats(st.data); setSugs(sg.data || [])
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
      {[['Usuários', stats.usuarios], ['Premium', stats.premium], ['Servidores', stats.servidores], ['Mensagens', stats.mensagens], ['Mensagens hoje', stats.mensagens_hoje], ['Sugestões novas', stats.sugestoes_novas]]
        .map(([l, n]) => <div key={l} className="stat"><b>{n}</b><span>{l}</span></div>)}
    </div>}
    <div className="seg big"><button className={tab === 'usuarios' ? 'on' : ''} onClick={() => setTab('usuarios')}>Usuários</button>
      <button className={tab === 'sugestoes' ? 'on' : ''} onClick={() => setTab('sugestoes')}>Sugestões {stats?.sugestoes_novas ? `(${stats.sugestoes_novas})` : ''}</button></div>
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
            </div>
            <div className="ar-actions">
              <button className="btn small primary" onClick={() => prem(u.id, 30, false)}>+30 dias</button>
              <button className="btn small ghost" onClick={() => prem(u.id, 365, false)}>+1 ano</button>
              <button className="btn small ghost" onClick={() => prem(u.id, 0, true)}>Para sempre</button>
              {p && <button className="btn small danger" onClick={() => unprem(u.id)}>Tirar</button>}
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
            <Toggle s={s} k="noiseSuppression" label="Supressão de ruído" hint="Corta barulho de fundo, como ventilador e teclado." />
            <Toggle s={s} k="echoCancellation" label="Cancelamento de eco" hint="Evita que seus amigos se escutem de volta." />
            <Toggle s={s} k="autoGain" label="Ajuste automático de volume do microfone" />
            <Choice s={s} k="cameraQuality" label="Qualidade da câmera" options={[['360p', '360p (leve)'], ['720p', '720p HD']]} />
            <Choice s={s} k="screenQuality" label="Qualidade do compartilhamento de tela" hint="Mais qualidade usa mais internet e processador."
              options={[['720p30', '720p 30fps'], ['1080p30', '1080p 30fps'], ['1080p60', '1080p 60fps']]} lockedValues={prem ? [] : ['1080p60']} onAsk={ask} />
            {mics.length > 0 && <p className="muted small">Microfones encontrados: {mics.map((m) => m.label).join(' · ')}. Escolha qual usar na seta ao lado do botão “Microfone” durante a chamada.</p>}
          </>}

          {tab === 'notificacoes' && <>
            <h2>Notificações</h2>
            <Toggle s={s} k="sounds" label="Sons" hint="Mensagem nova, alguém entrando ou saindo da sala, chamar atenção." />
            <div className="row"><button className="btn ghost" onClick={() => { sounds.message() }}>🔔 Testar som</button></div>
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
