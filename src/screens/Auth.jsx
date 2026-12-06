import { useState } from 'react'
import { api } from '../lib/api.js'

export default function Auth() {
  const [modo, setModo] = useState('entrar') // entrar | cadastrar | recuperar
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [msg, setMsg] = useState(null)

  async function enviar(e) {
    e.preventDefault()
    setMsg(null)
    setCarregando(true)
    try {
      if (modo === 'entrar') await api.entrar(email.trim(), senha)
      else if (modo === 'cadastrar') {
        if (!nome.trim()) throw new Error('Como podemos te chamar?')
        const r = await api.cadastrar(nome.trim(), email.trim(), senha)
        if (r.precisaConfirmar) setMsg({ ok: true, t: 'Conta criada! Enviamos um e-mail de confirmação. Depois de confirmar, é só entrar.' })
      } else {
        await api.recuperarSenha(email.trim())
        setMsg({ ok: true, t: 'Se houver uma conta com esse e-mail, você vai receber um link para criar uma nova senha.' })
      }
    } catch (err) {
      setMsg({ ok: false, t: err.message })
    } finally {
      setCarregando(false)
    }
  }

  const titulos = { entrar: 'Entrar', cadastrar: 'Criar conta', recuperar: 'Recuperar senha' }
  return (
    <div className="screen no-tabs">
      <form className="auth" onSubmit={enviar}>
        <img className="logo" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
        <h1>Orelha</h1>
        <p className="lead">Seu companheiro de leitura.</p>

        {modo === 'cadastrar' && (
          <input className="field" placeholder="Seu nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        )}
        <input className="field" type="email" placeholder="E-mail" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        {modo !== 'recuperar' && (
          <input className="field" type="password" placeholder="Senha" required minLength={6}
            autoComplete={modo === 'cadastrar' ? 'new-password' : 'current-password'} value={senha} onChange={(e) => setSenha(e.target.value)} />
        )}

        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`}>{msg.t}</div>}

        <button className="btn primary mt24" disabled={carregando}>{carregando ? 'Aguarde…' : titulos[modo]}</button>

        {modo === 'entrar' && (
          <>
            <button type="button" className="btn plain mt8" onClick={() => { setModo('cadastrar'); setMsg(null) }}>Criar uma conta</button>
            <button type="button" className="btn plain" style={{ fontSize: 15, fontWeight: 400 }} onClick={() => { setModo('recuperar'); setMsg(null) }}>Esqueci minha senha</button>
          </>
        )}
        {modo !== 'entrar' && (
          <button type="button" className="btn plain mt8" onClick={() => { setModo('entrar'); setMsg(null) }}>Já tenho conta</button>
        )}
      </form>
    </div>
  )
}
