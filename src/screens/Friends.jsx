import { useEffect, useState } from 'react'
import { useApp } from '../store.jsx'
import { Alert, Cover, Icon, ProgressBar, Screen, Segmented, Sheet } from '../ui.jsx'

const tons = ['#c8582f', '#3a6ea5', '#5b8c5a', '#8a5a9e', '#b5893b', '#4f7c86', '#a34b5d']
export function Avatar({ nome, size = 40 }) {
  const ini = (nome || '?').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  const cor = tons[[...(nome || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % tons.length]
  return <div className="avatar" style={{ width: size, height: size, background: cor, fontSize: size * 0.38 }}>{ini}</div>
}

export function dataCarta(d) {
  return new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
}

// ---------- Aba Amigos (lista + cartas) ----------
export default function Friends({ abrirAmigo, abrirCarta, adicionar, escrever }) {
  const { social, recarregarSocial, api, toast, cartasNaoLidas, meuId } = useApp()
  const [aba, setAba] = useState('amigos')
  const [recusar, setRecusar] = useState(null)
  useEffect(() => { recarregarSocial() }, [recarregarSocial])

  const cartas = social.cartas
  const nome = (id) => social.nomes[id] || 'Leitor'

  return (
    <Screen title="Amigos" right={<button className="nav-btn right" aria-label="Adicionar amigo" onClick={adicionar}><Icon.plus style={{ width: 24, height: 24 }} /></button>}>
      <Segmented options={[{ value: 'amigos', label: 'Amigos' }, { value: 'cartas', label: cartasNaoLidas ? `Cartas (${cartasNaoLidas})` : 'Cartas' }]} value={aba} onChange={setAba} />

      {aba === 'amigos' && (
        <>
          {social.recebidos.length > 0 && (
            <div className="section">
              <div className="section-header"><h2>Pedidos de amizade</h2></div>
              <div className="group">
                {social.recebidos.map((p) => (
                  <div key={p.amizadeId} className="row">
                    <Avatar nome={p.nome} />
                    <div className="grow"><div className="title">{p.nome}</div><div className="meta">quer ser seu amigo</div></div>
                    <button className="icon-btn" aria-label={`Recusar ${p.nome}`} onClick={() => setRecusar(p)}><Icon.x /></button>
                    <button className="chip accent" style={{ padding: '7px 14px', fontSize: 14 }} onClick={async () => {
                      try { await api.aceitarAmizade(p.amizadeId); await recarregarSocial(); toast(`Agora você e ${p.nome.split(' ')[0]} são amigos`) } catch (e) { toast(e.message) }
                    }}>Aceitar</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {social.amigos.length === 0 && social.recebidos.length === 0 ? (
            <div className="empty">
              <Icon.people className="big" />
              <h3>Leia junto com quem você gosta</h3>
              <p>Adicione amigos e família para ver o que estão lendo e trocar cartas.</p>
              <button className="btn primary" onClick={adicionar}><Icon.plus /> Adicionar amigo</button>
            </div>
          ) : social.amigos.length > 0 && (
            <div className="section">
              <div className="group">
                {social.amigos.map((p) => (
                  <button key={p.id} className="row" onClick={() => abrirAmigo(p)}>
                    <Avatar nome={p.nome} />
                    <div className="grow"><div className="title">{p.nome}</div></div>
                    <Icon.chev className="chev" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {social.enviados.length > 0 && (
            <div className="section">
              <p className="footnote" style={{ margin: '0 4px 6px' }}>AGUARDANDO RESPOSTA</p>
              <div className="group">
                {social.enviados.map((p) => (
                  <div key={p.amizadeId} className="row">
                    <Avatar nome={p.nome} size={32} />
                    <div className="grow"><div className="title" style={{ color: 'var(--label-2)' }}>{p.nome}</div></div>
                    <button className="nav-btn right" style={{ fontSize: 15 }} onClick={async () => { await api.removerAmizade(p.amizadeId); recarregarSocial() }}>Cancelar</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {aba === 'cartas' && (
        cartas.length === 0 ? (
          <div className="empty">
            <Icon.mail className="big" />
            <h3>Nenhuma carta ainda</h3>
            <p>{social.amigos.length ? 'Escreva para alguém. Cartas chegam devagar ao coração, mas ficam.' : 'Adicione um amigo para começar a trocar cartas.'}</p>
            {social.amigos.length > 0 && <button className="btn primary" onClick={() => escrever()}><Icon.pen /> Escrever carta</button>}
          </div>
        ) : (
          <>
            <div className="section">
              <button className="btn tinted" onClick={() => escrever()}><Icon.pen /> Escrever carta</button>
            </div>
            <div className="section">
              <div className="group">
                {cartas.map((c) => {
                  const recebida = c.para === meuId
                  const nova = recebida && !c.lida_em
                  return (
                    <button key={c.id} className="row" onClick={() => abrirCarta(c)}>
                      <Envelope nova={nova} enviada={!recebida} />
                      <div className="grow">
                        <div className="title" style={{ fontWeight: nova ? 600 : 400 }}>{recebida ? `De ${nome(c.de)}` : `Para ${nome(c.para)}`}</div>
                        <div className="meta">{nova ? 'Carta fechada · toque para abrir' : c.texto.replace(/\s+/g, ' ').slice(0, 60)}</div>
                      </div>
                      <span className="meta" style={{ fontSize: 13 }}>{new Date(c.created_at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )
      )}

      {recusar && (
        <Alert title={`Recusar ${recusar.nome}?`} message="A pessoa não será avisada."
          actions={[
            { label: 'Cancelar', onClick: () => setRecusar(null) },
            { label: 'Recusar', danger: true, bold: true, onClick: async () => { await api.removerAmizade(recusar.amizadeId); setRecusar(null); recarregarSocial() } },
          ]} />
      )}
    </Screen>
  )
}

function Envelope({ nova, enviada }) {
  return (
    <div className={`envelope ${nova ? 'nova' : ''} ${enviada ? 'enviada' : ''}`} aria-hidden>
      <svg viewBox="0 0 44 32"><rect x="1" y="1" width="42" height="30" rx="4" /><path d="M2 3 22 18 42 3" /></svg>
      {nova && <span className="selo" />}
    </div>
  )
}

// ---------- Adicionar amigo ----------
export function AdicionarAmigo({ onClose, codigoInicial = '' }) {
  const { perfil, api, recarregarSocial, toast } = useApp()
  const [codigo, setCodigo] = useState(codigoInicial)
  const [enviando, setEnviando] = useState(false)
  const [msg, setMsg] = useState(null)
  const link = `${window.location.origin}${window.location.pathname}?amigo=${perfil?.codigo || ''}`

  async function compartilhar() {
    const texto = `Vamos ler juntos no Orelha? Meu código de amigo é ${perfil?.codigo}.`
    try {
      if (navigator.share) await navigator.share({ title: 'Orelha', text: texto, url: link })
      else { await navigator.clipboard.writeText(`${texto} ${link}`); toast('Convite copiado') }
    } catch { /* cancelado */ }
  }

  async function adicionar() {
    setEnviando(true)
    setMsg(null)
    try {
      const r = await api.pedirAmizade(codigo)
      const primeiro = r.nome.split(' ')[0]
      const textos = {
        pedido: `Pedido enviado para ${primeiro}. Assim que aceitar, vocês viram amigos.`,
        aceita: `Pronto! Você e ${primeiro} agora são amigos.`,
        ja_amigos: `Você e ${primeiro} já são amigos.`,
        ja_pedido: `Você já enviou um pedido para ${primeiro}.`,
      }
      setMsg({ ok: true, t: textos[r.resultado] })
      setCodigo('')
      recarregarSocial()
    } catch (e) {
      setMsg({ ok: false, t: e.message })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Sheet title="Adicionar amigo" onClose={onClose} left={<span />} right={<button className="nav-btn right" style={{ fontWeight: 600 }} onClick={onClose}>OK</button>}>
      <div className="section" style={{ marginTop: 0 }}>
        <div className="group center" style={{ padding: 20 }}>
          <div className="muted" style={{ fontSize: 15 }}>Seu código de amigo</div>
          <div className="codigo">{perfil?.codigo || '······'}</div>
          <button className="btn tinted mt12" onClick={compartilhar}><Icon.share /> Enviar convite</button>
        </div>
        <p className="footnote">Mande o convite pelo WhatsApp: a pessoa abre o link, cria a conta e o pedido de amizade aparece para ela.</p>
      </div>
      <div className="section">
        <p className="footnote" style={{ margin: '0 4px 6px' }}>RECEBEU UM CÓDIGO?</p>
        <form onSubmit={(e) => { e.preventDefault(); if (codigo.trim()) adicionar() }} style={{ display: 'flex', gap: 10 }}>
          <input className="field" style={{ textTransform: 'uppercase', letterSpacing: 2, flex: 1 }} placeholder="Código do amigo" aria-label="Código do amigo"
            maxLength={8} autoCapitalize="characters" autoComplete="off" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
          <button className="btn primary" style={{ width: 'auto' }} disabled={codigo.length < 6 || enviando}>Adicionar</button>
        </form>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`}>{msg.t}</div>}
      </div>
    </Sheet>
  )
}

// ---------- Perfil do amigo ----------
export function PerfilAmigo({ amigo, voltar, escrever }) {
  const { api, recarregarSocial, toast } = useApp()
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState(null)
  const [menu, setMenu] = useState(false)
  const [desfazer, setDesfazer] = useState(false)
  useEffect(() => { api.perfilAmigo(amigo.id).then(setDados).catch((e) => setErro(e.message)) }, [api, amigo.id])
  const primeiro = amigo.nome.split(' ')[0]

  return (
    <Screen title={amigo.nome} compactAlways
      left={<button className="nav-btn" onClick={voltar}><Icon.back style={{ width: 22, height: 22 }} />Amigos</button>}
      right={<button className="nav-btn right" aria-label="Mais opções" onClick={() => setMenu(true)}><Icon.more style={{ width: 24, height: 24 }} /></button>}>
      <div className="book-head">
        <Avatar nome={amigo.nome} size={88} />
        <h1>{amigo.nome}</h1>
        <button className="btn tinted mt12" style={{ width: 'auto' }} onClick={() => escrever(amigo)}><Icon.pen /> Escrever carta</button>
      </div>

      {erro && <div className="section"><div className="msg err">{erro}</div></div>}
      {!dados && !erro && <div className="spinner" />}
      {dados && (
        <>
          <div className="section">
            <div className="stats3">
              <div><div className="n">{dados.livros_ano}</div><div className="l">livros no ano</div></div>
              <div><div className="n">{Math.floor(dados.segundos_ano / 3600)}h</div><div className="l">lidas no ano</div></div>
              <div><div className="n">{dados.livros_total}</div><div className="l">lidos no total</div></div>
            </div>
          </div>

          <div className="section">
            <div className="section-header"><h2>Lendo agora</h2></div>
            {dados.lendo.length === 0 ? <p className="footnote">{primeiro} não está lendo nenhum livro no momento.</p> : (
              <div className="group">
                {dados.lendo.map((l, i) => (
                  <div key={i} className="row with-cover">
                    <Cover livro={l} w={44} />
                    <div className="grow">
                      <div className="title">{l.titulo}</div>
                      <div className="meta">{l.autores}</div>
                      <div style={{ marginTop: 8 }}><ProgressBar valor={l.paginas_total ? l.pagina_atual / l.paginas_total : 0} /></div>
                    </div>
                    <span className="meta" style={{ minWidth: 34, textAlign: 'right' }}>{l.paginas_total ? Math.round((l.pagina_atual / l.paginas_total) * 100) : 0}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {dados.lidos.length > 0 && (
            <div className="section">
              <div className="section-header"><h2>Lidos</h2></div>
              <div className="carousel">
                {dados.lidos.map((l, i) => (
                  <div key={i} className="item">
                    <Cover livro={l} w={96} />
                    <div className="t">{l.titulo}</div>
                    {l.nota && <div className="p" style={{ color: '#ffb400' }}>{'★'.repeat(l.nota)}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {dados.quero_ler.length > 0 && (
            <div className="section">
              <div className="section-header"><h2>Quer ler</h2></div>
              <div className="carousel">
                {dados.quero_ler.map((l, i) => (
                  <div key={i} className="item"><Cover livro={l} w={80} /><div className="t">{l.titulo}</div></div>
                ))}
              </div>
            </div>
          )}
          <p className="footnote center mt24" style={{ margin: '24px 32px 0' }}>Horas lidas incluem leituras lançadas sem cronômetro.</p>
        </>
      )}

      {menu && (
        <Sheet title={amigo.nome} onClose={() => setMenu(false)} left={<span />} right={<button className="nav-btn right" style={{ fontWeight: 600 }} onClick={() => setMenu(false)}>OK</button>}>
          <div className="section" style={{ marginTop: 0 }}>
            <div className="group"><button className="row danger" onClick={() => { setMenu(false); setDesfazer(true) }}>Desfazer amizade</button></div>
          </div>
        </Sheet>
      )}
      {desfazer && (
        <Alert title="Desfazer amizade?" message={`Vocês deixam de ver o perfil um do outro. As cartas trocadas continuam guardadas.`}
          actions={[
            { label: 'Cancelar', onClick: () => setDesfazer(false) },
            { label: 'Desfazer', danger: true, bold: true, onClick: async () => {
              try { await api.removerAmizade(amigo.amizadeId); await recarregarSocial(); voltar() } catch (e) { toast(e.message) }
            } },
          ]} />
      )}
    </Screen>
  )
}

