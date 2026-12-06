import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from '../store.jsx'
import { Icon } from '../ui.jsx'
import { Avatar, dataCarta } from './Friends.jsx'

// ---------- Ler uma carta (abre o envelope) ----------
export function LerCarta({ carta, onClose, responder }) {
  const { meuId, social, api, recarregarSocial } = useApp()
  const recebida = carta.para === meuId
  const fechada = recebida && !carta.lida_em
  const [aberta, setAberta] = useState(!fechada)
  const outro = recebida ? carta.de : carta.para
  const nome = social.nomes[outro] || 'Leitor'
  const ehAmigo = social.amigos.some((a) => a.id === outro)

  useEffect(() => {
    if (fechada) api.marcarCartaLida(carta.id).then(recarregarSocial).catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="carta-tela" role="dialog" aria-label={recebida ? `Carta de ${nome}` : `Carta para ${nome}`}>
      <div className="carta-top">
        <button className="nav-btn" onClick={onClose}><Icon.back style={{ width: 22, height: 22 }} />Cartas</button>
        <div className="carta-quem"><Avatar nome={nome} size={26} /><span>{recebida ? `De ${nome}` : `Para ${nome}`}</span></div>
        <span style={{ width: 70 }} />
      </div>

      {!aberta ? (
        <button className="envelope-grande" onClick={() => setAberta(true)} aria-label="Abrir carta">
          <svg viewBox="0 0 300 200" aria-hidden>
            <rect x="4" y="4" width="292" height="192" rx="10" className="env-corpo" />
            <path d="M8 10 150 118 292 10" className="env-aba" />
          </svg>
          <span className="selo-grande">{nome.slice(0, 1).toUpperCase()}</span>
          <span className="muted" style={{ fontSize: 15 }}>Toque para abrir</span>
        </button>
      ) : (
        <div className="papel-wrap">
          <article className={`papel ${fechada ? 'saindo' : ''}`}>
            <div className="papel-data">{dataCarta(carta.created_at)}</div>
            <div className="papel-texto">{carta.texto}</div>
          </article>
          {recebida && ehAmigo && (
            <button className="btn primary mt16" onClick={() => responder({ id: outro, nome })}><Icon.pen /> Responder</button>
          )}
        </div>
      )}
    </div>
  )
}

// ---------- Escrever carta ----------
export function EscreverCarta({ para, onClose }) {
  const { perfil, social, api, recarregarSocial, toast } = useApp()
  const [destino, setDestino] = useState(para || (social.amigos.length === 1 ? social.amigos[0] : null))
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [selando, setSelando] = useState(false)
  const area = useRef(null)
  const meuNome = (perfil?.nome || '').split(' ')[0]

  // começa com saudação e assinatura; o cursor fica no meio
  const [inicial, setInicial] = useState('')
  const cursor = useRef(null)
  useEffect(() => {
    if (!destino) return
    const saud = `Olá, ${destino.nome.split(' ')[0]},\n\n`
    const t = saud + `\n\nCom carinho,\n${meuNome}`
    cursor.current = saud.length
    setInicial(t)
    setTexto(t)
  }, [destino?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = area.current
    if (el && cursor.current != null && texto === inicial) {
      el.focus()
      el.setSelectionRange(cursor.current, cursor.current)
      cursor.current = null
    }
  }, [texto, inicial])

  const escreveu = texto.trim() && texto.trim() !== inicial.trim()

  async function enviar() {
    setEnviando(true)
    try {
      await api.enviarCarta(destino.id, texto.trim())
      setSelando(true)
      await new Promise((r) => setTimeout(r, 900))
      await recarregarSocial()
      toast(`Carta enviada para ${destino.nome.split(' ')[0]}`)
      onClose()
    } catch (e) {
      toast(e.message)
      setEnviando(false)
    }
  }

  return (
    <div className="carta-tela" role="dialog" aria-label="Escrever carta">
      <div className="carta-top">
        <button className="nav-btn" onClick={onClose}>Cancelar</button>
        <div className="carta-quem">{destino ? <><Avatar nome={destino.nome} size={26} /><span>Para {destino.nome.split(' ')[0]}</span></> : <span>Nova carta</span>}</div>
        <button className="nav-btn right" style={{ fontWeight: 600 }} disabled={!destino || !escreveu || enviando} onClick={enviar}>Enviar</button>
      </div>

      {!destino ? (
        <div className="section">
          <p className="footnote" style={{ margin: '0 4px 6px' }}>PARA QUEM?</p>
          <div className="group">
            {social.amigos.map((a) => (
              <button key={a.id} className="row" onClick={() => setDestino(a)}>
                <Avatar nome={a.nome} size={32} /><span className="grow">{a.nome}</span><Icon.chev className="chev" />
              </button>
            ))}
          </div>
          {social.amigos.length === 0 && <p className="footnote">Adicione um amigo primeiro.</p>}
        </div>
      ) : (
        <div className="papel-wrap">
          <div className={`papel escrevendo ${selando ? 'selando' : ''}`}>
            <div className="papel-data">{dataCarta(new Date())}</div>
            <textarea ref={area} className="papel-texto" aria-label="Texto da carta" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={5000} />
          </div>
          <p className="footnote center mt12">{texto.length > 4500 ? `${5000 - texto.length} caracteres restantes` : 'Sua carta chega na hora, mas pode ser lida com calma.'}</p>
        </div>
      )}
    </div>
  )
}
