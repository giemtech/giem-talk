import { useEffect, useState } from 'react'
import { Modal, Avatar } from './ui'
import { sb, displayName } from '../lib/core'
import { TERMS, PRIVACY, TERMS_VERSION, COMPANY } from '../lib/legal'

// ---------- Termos e Privacidade ----------
export function LegalText({ which }) {
  const list = which === 'privacidade' ? PRIVACY() : TERMS()
  return (
    <div className="legal">
      <p className="muted small">Versão de {TERMS_VERSION.split('-').reverse().join('/')}</p>
      {list.map(([h, ps]) => (
        <section key={h}><h4>{h}</h4>{ps.length > 1 && which !== 'privacidade' && h.startsWith('4.')
          ? <ul>{ps.map((p, i) => <li key={i}>{p}</li>)}</ul>
          : ps.map((p, i) => <p key={i}>{p}</p>)}</section>
      ))}
    </div>
  )
}

export function LegalModal({ which = 'termos', onClose }) {
  const [tab, setTab] = useState(which)
  return (
    <Modal title="Termos e privacidade" onClose={onClose} wide>
      <div className="seg"><button className={tab === 'termos' ? 'on' : ''} onClick={() => setTab('termos')}>Termos de Uso</button>
        <button className={tab === 'privacidade' ? 'on' : ''} onClick={() => setTab('privacidade')}>Política de Privacidade</button></div>
      <LegalText which={tab} />
    </Modal>
  )
}

// Quem entrou antes dos termos (ou numa versão antiga) precisa aceitar para continuar
export function TermsGate({ me, demo, onAccepted, onLogout }) {
  const [ok, setOk] = useState(false), [show, setShow] = useState(null), [busy, setBusy] = useState(false)
  const accept = async () => {
    setBusy(true)
    if (!demo) { const { error } = await sb().rpc('accept_terms', { v: TERMS_VERSION }); if (error) { setBusy(false); return alert(error.message) } }
    onAccepted()
  }
  return (
    <div className="ban-screen">
      <div className="ban-card terms-gate">
        <div className="big">📜</div>
        <h2>{me.terms_version ? 'Atualizamos nossos termos' : 'Antes de continuar'}</h2>
        <p>Para usar o Vubby, leia e aceite os <button className="link" onClick={() => setShow('termos')}>Termos de Uso</button> e a <button className="link" onClick={() => setShow('privacidade')}>Política de Privacidade</button>.</p>
        <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>Tenho pelo menos 13 anos (ou autorização dos meus responsáveis, se tiver menos de 18) e aceito os Termos e a Política.</span></label>
        <div className="row"><button className="btn ghost" onClick={onLogout}>Sair</button><button className="btn primary" disabled={!ok || busy} onClick={accept}>Aceitar e continuar</button></div>
      </div>
      {show && <LegalModal which={show} onClose={() => setShow(null)} />}
    </div>
  )
}

// ---------- Conta e privacidade (Configurações) ----------
export function PrivacyPanel({ me, demo, profiles = {} }) {
  const [legal, setLegal] = useState(null)
  const [blocks, setBlocks] = useState(null)
  const [pw, setPw] = useState({ cur: '', a: '', b: '' }), [pwMsg, setPwMsg] = useState(null)
  const [del, setDel] = useState(false), [delPw, setDelPw] = useState(''), [delTxt, setDelTxt] = useState(''), [delErr, setDelErr] = useState(''), [busy, setBusy] = useState(false)
  const [exp, setExp] = useState(false)

  const loadBlocks = async () => {
    if (demo) return setBlocks([])
    const { data } = await sb().from('user_blocks').select('blocked, created_at').order('created_at', { ascending: false })
    const ids = (data || []).map((b) => b.blocked)
    const { data: ps } = ids.length ? await sb().from('profiles').select('id, username, display_name, avatar_url, avatar_color').in('id', ids) : { data: [] }
    const by = Object.fromEntries((ps || []).map((p) => [p.id, p]))
    setBlocks((data || []).map((b) => ({ ...b, p: by[b.blocked] || profiles[b.blocked] || { id: b.blocked, username: 'usuário' } })))
  }
  useEffect(() => { loadBlocks() }, [])
  const unblock = async (b) => { await sb().from('user_blocks').delete().match({ blocker: me.id, blocked: b.blocked }); loadBlocks() }

  const email = async () => (await sb().auth.getUser()).data.user?.email
  const changePw = async () => {
    setPwMsg(null)
    if (pw.a.length < 8) return setPwMsg(['error', 'A nova senha precisa ter pelo menos 8 caracteres'])
    if (pw.a !== pw.b) return setPwMsg(['error', 'As duas senhas novas não são iguais'])
    if (demo) return setPwMsg(['ok', 'Senha alterada!'])
    const { error: e1 } = await sb().auth.signInWithPassword({ email: await email(), password: pw.cur })
    if (e1) return setPwMsg(['error', 'Senha atual incorreta'])
    const { error } = await sb().auth.updateUser({ password: pw.a })
    if (error) return setPwMsg(['error', error.message])
    setPw({ cur: '', a: '', b: '' }); setPwMsg(['ok', 'Senha alterada!'])
  }

  const exportData = async () => {
    setExp(true)
    try {
      const [prof, msgs, fr, mem, bl, rep, sti, em] = await Promise.all([
        sb().from('profiles').select('*').eq('id', me.id).single(),
        sb().from('messages').select('id, channel_id, dm_id, content, attachment_url, attachment_name, created_at, edited_at').eq('author_id', me.id).order('created_at').limit(50000),
        sb().from('friendships').select('*'),
        sb().from('server_members').select('server_id, role, joined_at').eq('user_id', me.id),
        sb().from('user_blocks').select('*'),
        sb().from('reports').select('reason, details, status, created_at').eq('reporter', me.id),
        sb().from('user_stickers').select('*').eq('user_id', me.id),
        sb().from('custom_emotes').select('*').eq('user_id', me.id),
      ])
      const data = {
        gerado_em: new Date().toISOString(), conta: { email: await email() }, perfil: prof.data, mensagens_enviadas: msgs.data,
        amizades: fr.data, servidores: mem.data, bloqueios: bl.data, denuncias_feitas: rep.data, figurinhas: sti.data, emoticons: em.data,
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      a.download = `meus-dados-vubby-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    } finally { setExp(false) }
  }

  const deleteAccount = async () => {
    setDelErr('')
    if (delTxt.trim().toUpperCase() !== 'EXCLUIR') return setDelErr('Digite EXCLUIR para confirmar')
    if (demo) return setDelErr('No modo demonstração não dá para excluir.')
    setBusy(true)
    try {
      const { error: e1 } = await sb().auth.signInWithPassword({ email: await email(), password: delPw })
      if (e1) throw new Error('Senha incorreta')
      const { data, error } = await sb().functions.invoke('delete-account', { body: { confirm: 'EXCLUIR' } })
      if (error || data?.error) throw new Error(data?.error || 'Não foi possível excluir agora. Tente de novo.')
      await sb().auth.signOut().catch(() => {})
      alert('Sua conta foi excluída. Sentiremos sua falta! 💜')
      location.reload()
    } catch (x) { setDelErr(x.message) } finally { setBusy(false) }
  }

  return <>
    <h2>Conta e privacidade</h2>

    <div className="field-label">Documentos</div>
    <div className="row wrap"><button className="btn ghost" onClick={() => setLegal('termos')}>📜 Termos de Uso</button>
      <button className="btn ghost" onClick={() => setLegal('privacidade')}>🔒 Política de Privacidade</button></div>
    {me.terms_accepted_at && <p className="muted small">Você aceitou em {new Date(me.terms_accepted_at).toLocaleDateString('pt-BR')}.</p>}

    <div className="field-label">Trocar senha</div>
    <div className="pw-grid">
      <input type="password" placeholder="Senha atual" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} autoComplete="current-password" />
      <input type="password" placeholder="Nova senha (mín. 8)" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} autoComplete="new-password" />
      <input type="password" placeholder="Repita a nova senha" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} autoComplete="new-password" />
      <button className="btn primary" onClick={changePw}>Trocar senha</button>
    </div>
    {pwMsg && <div className={pwMsg[0]}>{pwMsg[1]}</div>}

    <div className="field-label">Pessoas bloqueadas</div>
    {blocks === null ? <p className="muted small">Carregando…</p> : !blocks.length ? <p className="muted small">Você não bloqueou ninguém. Para bloquear, abra o perfil da pessoa e toque em “⋯ Mais”.</p>
      : <div className="ch-admin">{blocks.map((b) => (
        <div key={b.blocked} className="ch-admin-row"><span className="blk"><Avatar p={b.p} size={24} /> {displayName(b.p)}</span><button className="link" onClick={() => unblock(b)}>Desbloquear</button></div>))}</div>}

    <div className="field-label">Seus dados</div>
    <p className="muted small">Baixe uma cópia do seu perfil, das mensagens que você enviou, amizades e servidores (arquivo .json).</p>
    <button className="btn ghost fit" disabled={exp} onClick={exportData}>{exp ? 'Preparando…' : '⬇️ Baixar meus dados'}</button>

    <div className="field-label danger-label">Excluir conta</div>
    {!del ? <><p className="muted small">Apaga para sempre seu perfil, mensagens, arquivos, amizades e figurinhas. Seus servidores passam para outro membro. Se tiver VUBBY+, o tempo restante é perdido.</p>
      <button className="btn danger fit" onClick={() => setDel(true)}>Excluir minha conta</button></>
      : <div className="del-box">
        <p><b>Isso não pode ser desfeito.</b> Para confirmar, digite sua senha e a palavra EXCLUIR.</p>
        <input type="password" placeholder="Sua senha" value={delPw} onChange={(e) => setDelPw(e.target.value)} autoComplete="current-password" />
        <input placeholder="Digite EXCLUIR" value={delTxt} onChange={(e) => setDelTxt(e.target.value)} />
        {delErr && <div className="error">{delErr}</div>}
        <div className="row"><button className="btn ghost" onClick={() => { setDel(false); setDelErr('') }}>Cancelar</button>
          <button className="btn danger" disabled={busy} onClick={deleteAccount}>{busy ? 'Excluindo…' : 'Excluir para sempre'}</button></div>
      </div>}
    <p className="muted small" style={{ marginTop: 18 }}>Outros pedidos sobre seus dados: {COMPANY.email}</p>
    {legal && <LegalModal which={legal} onClose={() => setLegal(null)} />}
  </>
}

// ---------- Esqueci minha senha (tela de login) ----------
export function ForgotPassword({ initialEmail = '', onBack }) {
  const [step, setStep] = useState('email'), [mail, setMail] = useState(initialEmail), [code, setCode] = useState(''), [pw, setPw] = useState({ a: '', b: '' })
  const [err, setErr] = useState(''), [info, setInfo] = useState(''), [busy, setBusy] = useState(false)
  const run = async (fn) => { setErr(''); setInfo(''); setBusy(true); try { await fn() } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const sendCode = () => run(async () => {
    if (!/^\S+@\S+\.\S+$/.test(mail.trim())) throw new Error('Digite um e-mail válido')
    const { error } = await sb().auth.resetPasswordForEmail(mail.trim())
    if (error) throw new Error(/rate|seconds/i.test(error.message) ? 'Espere um pouco antes de pedir outro código.' : error.message)
    setStep('code'); setInfo('Se esse e-mail tiver conta, enviamos um código. Olhe também o spam.')
  })
  const verify = () => run(async () => {
    if (pw.a.length < 8) throw new Error('A nova senha precisa ter pelo menos 8 caracteres')
    if (pw.a !== pw.b) throw new Error('As duas senhas não são iguais')
    const { error } = await sb().auth.verifyOtp({ email: mail.trim(), token: code.trim(), type: 'recovery' })
    if (error) throw new Error('Código inválido ou vencido')
    const { error: e2 } = await sb().auth.updateUser({ password: pw.a })
    if (e2) throw new Error(e2.message)
    // já fica conectado com a senha nova
  })
  return (
    <div className="auth-card">
      <h2>Esqueci minha senha</h2>
      {step === 'email' ? <>
        <p className="muted">Vamos mandar um código para o seu e-mail.</p>
        <label>E-mail<input type="email" value={mail} onChange={(e) => setMail(e.target.value)} autoFocus /></label>
        {err && <div className="error">{err}</div>}
        <button className="btn primary" disabled={busy} onClick={sendCode}>{busy ? 'Enviando…' : 'Enviar código'}</button>
      </> : <>
        {info && <div className="ok">{info}</div>}
        <label>Código do e-mail<input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="123456" autoFocus /></label>
        <label>Nova senha<input type="password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} autoComplete="new-password" /></label>
        <label>Repita a nova senha<input type="password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} autoComplete="new-password" /></label>
        {err && <div className="error">{err}</div>}
        <button className="btn primary" disabled={busy} onClick={verify}>{busy ? 'Aguarde…' : 'Salvar nova senha'}</button>
        <button type="button" className="link" disabled={busy} onClick={sendCode}>Mandar outro código</button>
      </>}
      <button type="button" className="link" onClick={onBack}>Voltar para o login</button>
    </div>
  )
}
