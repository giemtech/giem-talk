import { useEffect, useState } from 'react'
import { APP_NAME, getConfig, saveConfig, decodeSetup, sb, getRemember, setRemember, LAST_EMAIL_KEY } from './lib/core'
import Main from './components/Main'
import { ForgotPassword, LegalModal } from './components/Account'
import { TERMS_VERSION } from './lib/legal'
import { demoData } from './demo'

function Logo() {
  return (
    <div className="brand">
      <img className="brand-mascot" src="./brand/vubby-oi.webp" alt="" />
      <div><img className="brand-logo" src="./brand/logo.png" alt={APP_NAME} /><span>converse, jogue, compartilhe</span></div>
    </div>
  )
}

function Setup({ onDone }) {
  const [code, setCode] = useState('')
  const [f, setF] = useState({ supabaseUrl: '', supabaseKey: '', livekitUrl: '' })
  const [err, setErr] = useState('')
  const [manual, setManual] = useState(false)
  const submit = (e) => {
    e.preventDefault(); setErr('')
    try {
      const c = manual ? f : decodeSetup(code)
      if (!c.supabaseUrl || !c.supabaseKey) throw new Error('Preencha os campos')
      saveConfig(c); onDone()
    } catch (x) { setErr(x.message || 'Código inválido') }
  }
  if (mode === 'forgot') return <div className="auth-bg"><ForgotPassword initialEmail={f.email} onBack={() => setMode('login')} /></div>
  return (
    <div className="auth-bg"><form className="auth-card" onSubmit={submit}>
      <Logo />
      <h2>Configurar o servidor</h2>
      <p className="muted">Cole o código de configuração que o dono do servidor te mandou.</p>
      {!manual ? (
        <textarea placeholder="Código de configuração" value={code} onChange={(e) => setCode(e.target.value)} rows={4} />
      ) : (<>
        <label>URL do Supabase<input value={f.supabaseUrl} onChange={(e) => setF({ ...f, supabaseUrl: e.target.value.trim() })} placeholder="https://xxxx.supabase.co" /></label>
        <label>Chave pública (anon / publishable)<input value={f.supabaseKey} onChange={(e) => setF({ ...f, supabaseKey: e.target.value.trim() })} /></label>
        <label>URL do LiveKit<input value={f.livekitUrl} onChange={(e) => setF({ ...f, livekitUrl: e.target.value.trim() })} placeholder="wss://xxxx.livekit.cloud" /></label>
      </>)}
      {err && <div className="error">{err}</div>}
      <button className="btn primary">Continuar</button>
      <button type="button" className="link" onClick={() => setManual(!manual)}>{manual ? 'Usar código de configuração' : 'Sou o dono: digitar as chaves'}</button>
    </form></div>
  )
}

function Auth() {
  const [mode, setMode] = useState('login')
  const savedEmail = (() => { try { return localStorage.getItem(LAST_EMAIL_KEY) || '' } catch { return '' } })()
  const [f, setF] = useState({ email: savedEmail, password: '', username: '' })
  const [remember, setRem] = useState(getRemember())
  const [rememberEmail, setRememberEmail] = useState(!!savedEmail || true)
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [info, setInfo] = useState('')
  const [agree, setAgree] = useState(false), [legal, setLegal] = useState(null)
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setInfo(''); setBusy(true)
    setRemember(remember)
    try { rememberEmail ? localStorage.setItem(LAST_EMAIL_KEY, f.email.trim()) : localStorage.removeItem(LAST_EMAIL_KEY) } catch { /* */ }
    try {
      if (mode === 'login') {
        const { error } = await sb().auth.signInWithPassword({ email: f.email.trim(), password: f.password })
        if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos' : error.message)
      } else {
        const username = f.username.trim().toLowerCase()
        if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw new Error('Nome de usuário: 3 a 20 letras, números, _ ou .')
        if (f.password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres')
        if (!agree) throw new Error('Para criar a conta, aceite os Termos de Uso e a Política de Privacidade')
        const { data: taken } = await sb().from('profiles').select('id').eq('username', username).maybeSingle()
        if (taken) throw new Error('Esse nome de usuário já existe')
        const { data, error } = await sb().auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { username, terms_version: TERMS_VERSION } } })
        if (error) throw error
        if (!data.session) setInfo('Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.')
      }
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="auth-bg"><form className="auth-card" onSubmit={submit}>
      <video className="auth-mascot" src="./brand/vubby-anim.webm" poster="./brand/vubby-anim.jpg" autoPlay loop muted playsInline />
      <Logo />
      <h2>{mode === 'login' ? 'Que bom te ver de novo!' : 'Criar uma conta'}</h2>
      {mode === 'signup' && <label>Nome de usuário<input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} autoFocus /></label>}
      <label>E-mail<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
      <label>Senha<input type="password" value={f.password} minLength={mode === 'signup' ? 8 : 6} onChange={(e) => setF({ ...f, password: e.target.value })} required autoFocus={!!savedEmail && mode === 'login'} /></label>
      <div className="checks">
        <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRem(e.target.checked)} /><span>Manter conectado <em>(entra sozinho ao abrir o programa)</em></span></label>
        <label className="check"><input type="checkbox" checked={rememberEmail} onChange={(e) => setRememberEmail(e.target.checked)} /><span>Lembrar meu e-mail</span></label>
      </div>
      {mode === 'signup' && <label className="check terms"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>Tenho pelo menos 13 anos (ou autorização dos meus responsáveis, se tiver menos de 18) e aceito os <a href="#" onClick={(e) => { e.preventDefault(); setLegal('termos') }}>Termos de Uso</a> e a <a href="#" onClick={(e) => { e.preventDefault(); setLegal('privacidade') }}>Política de Privacidade</a>.</span></label>}
      {err && <div className="error">{err}</div>}
      {info && <div className="ok">{info}</div>}
      <button className="btn primary" disabled={busy}>{busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}</button>
      <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
        {mode === 'login' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Entrar'}
      </button>
      {mode === 'login' && <button type="button" className="link small" onClick={() => setMode('forgot')}>Esqueci minha senha</button>}
      {legal && <LegalModal which={legal} onClose={() => setLegal(null)} />}
    </form></div>
  )
}

export default function App() {
  const demo = location.hash.startsWith('#demo') ? demoData(location.hash) : null
  const [configured, setConfigured] = useState(!!getConfig())
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    if (demo || !configured) return
    sb().auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = sb().auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [configured])

  if (demo) return <Main demo={demo} />
  if (!configured) return <Setup onDone={() => setConfigured(true)} />
  if (session === undefined) return <div className="auth-bg"><div className="loader" /></div>
  if (!session) return <Auth />
  return <Main session={session} />
}
