import { useEffect, useRef, useState } from 'react'
import { useApp } from './store.jsx'
import { Alert, Icon, useAgora, useTelaAcesa, vibrar } from './ui.jsx'
import { CHECK_RESPOSTA_SEG } from './lib/calc.js'
import { veioDeRecuperacao } from './lib/api.js'
import Auth from './screens/Auth.jsx'
import Home from './screens/Home.jsx'
import Shelf from './screens/Shelf.jsx'
import Book from './screens/Book.jsx'
import Discover from './screens/Discover.jsx'
import Stats from './screens/Stats.jsx'
import Profile, { NovaSenha } from './screens/Profile.jsx'
import Reader, { MiniPlayer } from './screens/Reader.jsx'
import AddBook from './screens/AddBook.jsx'
import Friends, { AdicionarAmigo, PerfilAmigo } from './screens/Friends.jsx'
import { EscreverCarta, LerCarta } from './screens/Letters.jsx'
import { Concluir, EditarSessao, Finalizar, Lancar, NovaNota, PaginaPendente } from './screens/Sheets.jsx'

const ABAS = [
  { id: 'inicio', label: 'Início', icon: Icon.home },
  { id: 'estante', label: 'Estante', icon: Icon.books },
  { id: 'descobrir', label: 'Descobrir', icon: Icon.compass },
  { id: 'amigos', label: 'Amigos', icon: Icon.people },
  { id: 'stats', label: 'Estatísticas', icon: Icon.chart },
  { id: 'perfil', label: 'Perfil', icon: Icon.person },
]

export default function App() {
  const app = useApp()
  const { usuario, ativas, ativaDe, pendente, proximoCheck, leituraPorId, iniciarSessao, encerrar, toast, carregado } = app
  const [aba, setAba] = useState('inicio')
  const [livroId, setLivroId] = useState(null)
  const [leitor, setLeitor] = useState(null) // id da sessão aberta em tela cheia
  const [sheet, setSheet] = useState(null)
  const [recuperacao, setRecuperacao] = useState(veioDeRecuperacao)
  const [amigo, setAmigo] = useState(null)
  const [carta, setCarta] = useState(null) // { ler } | { escrever }
  const [convite, setConvite] = useState(() => {
    const c = new URLSearchParams(window.location.search).get('amigo')
    if (c) {
      sessionStorage.setItem('orelha-convite', c)
      const u = new URL(window.location.href)
      u.searchParams.delete('amigo')
      window.history.replaceState(null, '', u)
    }
    return sessionStorage.getItem('orelha-convite')
  })
  const agora = useAgora(1000, !!proximoCheck)
  const encerrandoRef = useRef(false)
  useTelaAcesa(ativas.some((s) => !s.pausado_em)) // vale também com o cronômetro minimizado

  // ---------- "Ainda está lendo?" (cada leitura tem o seu prazo; trata a que vence primeiro) ----------
  const checando = proximoCheck?.s || null
  const prazoCheck = proximoCheck?.prazo ?? null
  const prazoFinal = prazoCheck ? prazoCheck + CHECK_RESPOSTA_SEG * 1000 : null
  const perguntando = prazoCheck && agora >= prazoCheck && agora < prazoFinal
  useEffect(() => {
    if (!checando || !prazoFinal || agora < prazoFinal || encerrandoRef.current) return
    encerrandoRef.current = true
    // encerra no momento da pergunta: o minuto de espera não entra no tempo
    encerrar(checando, { fimEm: prazoCheck, auto: true })
      .then(() => setLeitor((id) => (id === checando.id ? null : id)))
      .then(() => { encerrandoRef.current = false })
      .catch((e) => {
        toast(e.message)
        setTimeout(() => { encerrandoRef.current = false }, 30000) // sem internet: tenta de novo em 30 s
      })
  }, [agora, checando, prazoFinal, prazoCheck, encerrar, toast])
  useEffect(() => { if (perguntando) vibrar([200, 100, 200]) }, [perguntando])
  // espaço extra no fim das telas para as barrinhas das leituras em andamento
  const barras = leitor ? 0 : Math.min(3, ativas.length)
  useEffect(() => { document.documentElement.style.setProperty('--mini', `${barras * 58}px`) }, [barras])

  if (usuario === undefined) return <div className="spinner" style={{ marginTop: '40vh' }} />
  if (!usuario) return <Auth />

  const abrirLivro = (id) => setLivroId(id)
  const escrever = (para) => setCarta({ escrever: true, para })
  const fechar = () => setSheet(null)

  // várias leituras podem andar ao mesmo tempo, uma por livro
  async function ler(leitura) {
    const existente = ativaDe(leitura.id)
    if (existente) return setLeitor(existente.id)
    try {
      const s = await iniciarSessao(leitura)
      vibrar(15)
      setLeitor(s.id)
    } catch (e) { toast(e.message) }
  }

  function finalizar(sessao) {
    setSheet({
      tipo: 'finalizar', sessao,
      depois: async ({ terminou, leitura }) => {
        setSheet(null)
        setLeitor((id) => (id === sessao.id ? null : id))
        if (terminou) setSheet({ tipo: 'concluir', leitura: { ...leitura, pagina_atual: leitura.paginas_total } })
      },
    })
  }

  const props = {
    abrirLivro,
    ler,
    adicionarLivro: () => setSheet({ tipo: 'adicionar' }),
  }

  let tela
  if (livroId) {
    tela = (
      <Book key={livroId} id={livroId} voltar={(novoId) => setLivroId(novoId || null)} ler={ler}
        lancar={(l) => setSheet({ tipo: 'lancar', leitura: l })}
        novaNota={(l) => setSheet({ tipo: 'nota', leitura: l })}
        editarSessao={(s) => setSheet({ tipo: 'sessao', sessao: s })}
        concluir={(l) => setSheet({ tipo: 'concluir', leitura: l })} />
    )
  } else if (aba === 'amigos' && amigo) {
    tela = <PerfilAmigo key={amigo.id} amigo={amigo} voltar={() => setAmigo(null)} escrever={escrever} />
  } else if (aba === 'amigos') {
    tela = <Friends abrirAmigo={setAmigo} abrirCarta={(c) => setCarta({ ler: c })} adicionar={() => setSheet({ tipo: 'amigo' })} escrever={escrever} />
  } else if (aba === 'inicio') tela = <Home {...props} />
  else if (aba === 'estante') tela = <Shelf {...props} />
  else if (aba === 'descobrir') tela = <Discover abrirSugestao={(livro) => setSheet({ tipo: 'sugestao', livro })} />
  else if (aba === 'stats') tela = <Stats abrirLivro={abrirLivro} />
  else tela = <Profile />

  return (
    <>
      {tela}

      {!leitor && <MiniPlayer abrir={(id) => setLeitor(id)} />}

      <nav className="tabbar">
        {ABAS.map((a) => (
          <button key={a.id} className={`tab ${aba === a.id ? 'active' : ''}`} onClick={() => { setAba(a.id); setLivroId(null); setAmigo(null) }}>
            <a.icon />{a.label}
            {a.id === 'amigos' && app.avisosAmigos > 0 && <span className="badge">{app.avisosAmigos}</span>}
          </button>
        ))}
      </nav>

      {leitor && ativas.some((s) => s.id === leitor) && (
        <Reader sessaoId={leitor} minimizar={() => setLeitor(null)} finalizar={(s) => finalizar(s)} novaNota={(l) => setSheet({ tipo: 'nota', leitura: l })} />
      )}

      {carta?.ler && <LerCarta carta={carta.ler} onClose={() => setCarta(null)} responder={(p) => setCarta({ escrever: true, para: p })} />}
      {carta?.escrever && <EscreverCarta para={carta.para} onClose={() => setCarta(null)} />}
      {sheet?.tipo === 'amigo' && <AdicionarAmigo codigoInicial={sheet.codigo || ''} onClose={fechar} />}
      {convite && carregado && !sheet && (
        <AdicionarAmigo codigoInicial={convite} onClose={() => { sessionStorage.removeItem('orelha-convite'); setConvite(null) }} />
      )}
      {sheet?.tipo === 'adicionar' && <AddBook onClose={fechar} onAdicionado={(l) => { fechar(); setLivroId(l.id) }} />}
      {sheet?.tipo === 'sugestao' && <AddBook sugestao={sheet.livro} onClose={fechar} onAdicionado={fechar} />}
      {sheet?.tipo === 'finalizar' && <Finalizar sessao={sheet.sessao} onClose={fechar} depois={sheet.depois} />}
      {sheet?.tipo === 'lancar' && <Lancar leitura={leituraPorId(sheet.leitura.id) || sheet.leitura} onClose={fechar} />}
      {sheet?.tipo === 'nota' && <NovaNota leitura={sheet.leitura} onClose={fechar} />}
      {sheet?.tipo === 'sessao' && <EditarSessao sessao={sheet.sessao} onClose={fechar} />}
      {sheet?.tipo === 'concluir' && <Concluir leitura={sheet.leitura} onClose={fechar} />}

      {carregado && pendente && !sheet && !perguntando && <PaginaPendente key={pendente.id} sessao={pendente} />}

      {recuperacao && <NovaSenha titulo="Criar nova senha" onClose={() => setRecuperacao(false)} />}

      {app.erroCarga && !carregado && (
        <Alert title="Não foi possível carregar" message="Verifique sua internet e tente de novo."
          actions={[
            { label: 'Tentar de novo', bold: true, onClick: () => app.recarregar() },
            { label: 'Sair da conta', onClick: () => app.api.sair() },
          ]} />
      )}


      {perguntando && checando && (
        <Alert title="Ainda está lendo?" message={`${app.leituraPorId(checando.leitura_id)?.livro.titulo || 'Leitura'}: se não houver resposta, esta leitura será encerrada.`}
          actions={[
            { label: 'Continuar lendo', bold: true, onClick: () => app.aindaLendo(app.vencidas(agora)) },
            { label: 'Finalizar', onClick: () => { app.aindaLendo([checando]); finalizar(checando) } },
          ]}>
          <div className="countdown">{Math.max(0, Math.ceil((prazoFinal - agora) / 1000))}s</div>
        </Alert>
      )}
    </>
  )
}
