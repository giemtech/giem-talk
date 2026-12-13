import { useEffect, useState } from 'react'
import { Avatar } from './ui'
import { useSettings, setSettings, resetSettings, LIGHT_MODE, isLightMode, DEFAULTS } from '../lib/settings'
import { displayName, encodeSetup, getConfig, clearConfig, isElectron, sounds, getRemember, setRemember } from '../lib/core'

function Toggle({ k, label, hint, s }) {
  return (
    <label className="set-row">
      <div><b>{label}</b>{hint && <span>{hint}</span>}</div>
      <button type="button" className={'switch' + (s[k] ? ' on' : '')} onClick={() => setSettings({ [k]: !s[k] })}><i /></button>
    </label>
  )
}
function Choice({ k, label, hint, options, s }) {
  return (
    <div className="set-row">
      <div><b>{label}</b>{hint && <span>{hint}</span>}</div>
      <div className="seg">{options.map(([v, t]) => <button key={v} className={s[k] === v ? 'on' : ''} onClick={() => setSettings({ [k]: v })}>{t}</button>)}</div>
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
  ['conta', 'Minha conta'], ['aparencia', 'Aparência'], ['desempenho', 'Desempenho'], ['voz', 'Voz e vídeo'],
  ['notificacoes', 'Notificações'], ['privacidade', 'Privacidade'], ['avancado', 'Avançado'],
]

export default function SettingsScreen({ me, onClose, onLogout, onEditProfile }) {
  const s = useSettings()
  const [tab, setTab] = useState('conta')
  const [copied, setCopied] = useState(false)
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
      <nav className="set-nav">
        <div className="set-nav-inner">
          <div className="set-cat">CONFIGURAÇÕES</div>
          {SECTIONS.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}
          <hr />
          <button className="danger" onClick={onLogout}>Sair da conta</button>
          <div className="set-version">Giem Talk {__APP_VERSION__}{info ? ` · programa ${info.shell}` : ''}</div>
        </div>
      </nav>
      <main className="set-main">
        <button className="set-close" onClick={onClose} title="Fechar (Esc)">✕<span>ESC</span></button>
        <div className="set-content">
          {tab === 'conta' && <>
            <h2>Minha conta</h2>
            <div className="acc-card">
              <div className="acc-banner" style={{ background: me.banner_color || '#35006F' }} />
              <div className="acc-row"><Avatar p={me} size={72} /><div><b style={{ color: me.name_color || undefined }}>{displayName(me)}</b><span>@{me.username}</span></div>
                <button className="btn primary" onClick={onEditProfile}>Editar perfil</button></div>
            </div>
            <p className="muted small">Avatar, nome de exibição, frase pessoal, cores e bio ficam em “Editar perfil”.</p>
            <RememberRow />
          </>}

          {tab === 'aparencia' && <>
            <h2>Aparência</h2>
            <Toggle s={s} k="compact" label="Modo compacto" hint="Mensagens mais juntas, cabe mais conversa na tela." />
            <div className="set-row">
              <div><b>Tamanho da letra</b><span>Tamanho do texto nas conversas: {s.fontSize}px</span></div>
              <input type="range" min="12" max="20" value={s.fontSize} onChange={(e) => setSettings({ fontSize: +e.target.value })} />
            </div>
            <Toggle s={s} k="wallpaper" label="Fundo com textura nas conversas" hint="Desligue para um fundo liso." />
            <Toggle s={s} k="animations" label="Animações" hint="Efeitos ao abrir menus, figurinhas e a tela tremendo." />
          </>}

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

          {tab === 'voz' && <>
            <h2>Voz e vídeo</h2>
            <p className="muted small">As mudanças valem a partir da próxima vez que você entrar numa sala.</p>
            <Toggle s={s} k="noiseSuppression" label="Supressão de ruído" hint="Corta barulho de fundo, como ventilador e teclado." />
            <Toggle s={s} k="echoCancellation" label="Cancelamento de eco" hint="Evita que seus amigos se escutem de volta." />
            <Toggle s={s} k="autoGain" label="Ajuste automático de volume do microfone" />
            <Choice s={s} k="cameraQuality" label="Qualidade da câmera" options={[['360p', '360p (leve)'], ['720p', '720p HD']]} />
            <Choice s={s} k="screenQuality" label="Qualidade do compartilhamento de tela" hint="Mais qualidade usa mais internet e processador."
              options={[['720p30', '720p 30fps'], ['1080p30', '1080p 30fps'], ['1080p60', '1080p 60fps']]} />
            {mics.length > 0 && <p className="muted small">Microfones encontrados: {mics.map((m) => m.label).join(' · ')}. Escolha qual usar na seta ao lado do botão “Microfone” durante a chamada.</p>}
          </>}

          {tab === 'notificacoes' && <>
            <h2>Notificações</h2>
            <Toggle s={s} k="sounds" label="Sons" hint="Mensagem nova, alguém entrando ou saindo da sala, chamar atenção." />
            <div className="row"><button className="btn ghost" onClick={() => { sounds.message() }}>🔔 Testar som</button></div>
            <Toggle s={s} k="desktopNotif" label="Notificações do Windows" hint="Aviso no canto da tela quando chega mensagem privada com o app minimizado." />
            <Toggle s={s} k="nudgeShake" label="Tremer a janela ao receber “chamar atenção”" />
          </>}

          {tab === 'privacidade' && <>
            <h2>Privacidade</h2>
            <Toggle s={s} k="readReceipts" label="Confirmação de leitura" hint="Mostra ✓✓ azul quando você lê. Se desligar, você também não vê quando os outros leram (igual ao WhatsApp)." />
            <Toggle s={s} k="sendTyping" label="Mostrar quando estou digitando" />
            <p className="muted small">Para ficar invisível, clique no seu avatar no canto inferior esquerdo e escolha “Invisível”.</p>
          </>}

          {tab === 'avancado' && <>
            <h2>Avançado</h2>
            <div className="field-label">Código de configuração</div>
            <p className="muted small">Só é necessário em versões antigas do programa. Ele aponta para o servidor, não dá acesso à sua conta.</p>
            <textarea readOnly rows={3} value={encodeSetup(getConfig() || {})} />
            <div className="row">
              <button className="btn ghost" onClick={() => { navigator.clipboard.writeText(encodeSetup(getConfig() || {})); setCopied(true) }}>{copied ? 'Copiado!' : 'Copiar código'}</button>
              <button className="btn ghost" onClick={() => { if (confirm('Voltar todas as configurações ao padrão?')) resetSettings() }}>Restaurar padrões</button>
              {!import.meta.env.VITE_SUPABASE_URL && <button className="btn ghost" onClick={() => { if (confirm('Trocar o servidor configurado?')) { clearConfig(); location.reload() } }}>Trocar servidor</button>}
            </div>
          </>}
        </div>
      </main>
    </div>
  )
}
