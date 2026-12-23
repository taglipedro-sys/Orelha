import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../store.jsx'
import { Cover, Icon, Screen } from '../ui.jsx'
import { buscarCategoria, categorias, filtrarNovos, peso, recomendar } from '../lib/recomendacoes.js'

const MAIS_VENDIDOS = 'https://www.publishnews.com.br/rankings/anual'
const CATEGORIAS = categorias()
const FILTROS = [{ id: 'para_voce', label: 'Para você' }, { id: 'vendidos', label: 'Mais vendidos' }, ...CATEGORIAS]

export default function Discover({ abrirSugestao }) {
  const { api, leituras, carregado } = useApp()
  const [filtro, setFiltro] = useState('para_voce')
  const [removidos, setRemovidos] = useState(null)

  useEffect(() => {
    api.livrosRemovidos().then(setRemovidos).catch(() => setRemovidos([]))
  }, [api])

  const conhecidos = useMemo(() => [...leituras.map((l) => l.livro), ...(removidos || [])], [leituras, removidos])
  const categoria = CATEGORIAS.find((c) => c.id === filtro)
  const pronto = carregado && removidos

  return (
    <Screen title="Descobrir">
      <div className="filtros">
        {FILTROS.map((f) => <button key={f.id} aria-pressed={f.id === filtro} onClick={() => setFiltro(f.id)}>{f.label}</button>)}
      </div>
      {filtro === 'vendidos' ? <MaisVendidos />
        : !pronto ? <div className="spinner" />
          : categoria ? <Categoria key={categoria.id} categoria={categoria} leituras={leituras} conhecidos={conhecidos} abrir={abrirSugestao} />
            : <ParaVoce leituras={leituras} conhecidos={conhecidos} abrir={abrirSugestao} />}
    </Screen>
  )
}

function Erro({ mensagem, tentar }) {
  return (
    <div className="empty">
      <p>{mensagem}</p>
      <button className="btn tinted" onClick={tentar}>Tentar de novo</button>
    </div>
  )
}

function ParaVoce({ leituras, conhecidos, abrir }) {
  const [secoes, setSecoes] = useState([])
  const [buscando, setBuscando] = useState(true)
  const [erro, setErro] = useState(null)
  const [tentativa, setTentativa] = useState(0)
  // só refaz a busca quando a estante muda de verdade, não a cada página lida
  const assinatura = leituras.map((l) => `${l.id}${l.status}${l.nota || ''}`).sort().join()

  useEffect(() => {
    let vale = true
    setBuscando(true)
    setErro(null)
    recomendar(leituras, conhecidos, (s) => vale && setSecoes(s))
      .then((s) => vale && setSecoes(s))
      .catch((e) => vale && setErro(e.message))
      .finally(() => vale && setBuscando(false))
    return () => { vale = false }
  }, [assinatura, tentativa]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!leituras.some((l) => peso(l) > 0)) {
    return (
      <div className="empty">
        <Icon.compass className="big" />
        <h3>Ainda não conheço seu gosto</h3>
        <p>Coloque livros na estante e dê notas aos que já leu. Enquanto isso, explore as categorias acima.</p>
      </div>
    )
  }
  if (erro) return <Erro mensagem={erro} tentar={() => setTentativa((t) => t + 1)} />
  return (
    <>
      <p className="subtitle">Com base nos livros da sua estante e nas notas que você deu.</p>
      {secoes.map((s) => ({ ...s, livros: filtrarNovos(s.livros, conhecidos) })).filter((s) => s.livros.length).map((s) => (
        <div className="section" key={s.titulo}>
          <div className="section-header"><h2>{s.titulo}</h2></div>
          <div className="carousel">
            {s.livros.map((b) => (
              <button key={b.google_id} className="item" onClick={() => abrir(b)}>
                <Cover livro={b} w={96} />
                <div className="t">{b.titulo}</div>
                <div className="p">{b.autores}</div>
              </button>
            ))}
          </div>
        </div>
      ))}
      {buscando && <div className="spinner" />}
      {!buscando && !secoes.length && <div className="empty"><p>Não encontrei sugestões para a sua estante. Explore as categorias acima.</p></div>}
    </>
  )
}

function Categoria({ categoria, leituras, conhecidos, abrir }) {
  const [livros, setLivros] = useState(null)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let vale = true
    setErro(false)
    buscarCategoria(categoria, leituras, conhecidos).then((l) => vale && setLivros(l)).catch(() => vale && setErro(true))
    return () => { vale = false }
  }, [categoria, tentativa]) // eslint-disable-line react-hooks/exhaustive-deps

  if (erro) return <Erro mensagem="Não foi possível buscar os livros agora." tentar={() => setTentativa((t) => t + 1)} />
  if (!livros) return <div className="spinner" />
  // o que acabou de entrar na estante sai da lista
  const lista = filtrarNovos(livros, conhecidos)
  return (
    <>
      <p className="subtitle">{categoria.nota}</p>
      {!lista.length ? <div className="empty"><p>Nenhum livro novo nesta categoria.</p></div> : (
        <div className="section">
          <div className="group">
            {lista.map((b) => (
              <button key={b.google_id} className="row with-cover" onClick={() => abrir(b)}>
                <Cover livro={b} w={48} />
                <div className="grow">
                  <div className="title">{b.titulo}</div>
                  <div className="meta">{b.autores}</div>
                  <div className="meta">{[b.ano, b.paginas_padrao && `${b.paginas_padrao} págs.`, !b.pt && 'outro idioma'].filter(Boolean).join(' · ')}</div>
                </div>
                <Icon.chev className="chev" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function MaisVendidos() {
  return (
    <div className="empty">
      <Icon.chart className="big" />
      <h3>Mais vendidos do ano no Brasil</h3>
      <p>A lista é da Nielsen e do PublishNews, com as vendas de livrarias e lojas on-line. Ela abre no site deles, porque não pode ser copiada para cá sem autorização.</p>
      <a className="btn primary" href={MAIS_VENDIDOS} target="_blank" rel="noreferrer">Abrir a lista</a>
      <p className="mt16">Gostou de algum? Adicione pelo botão + da Estante.</p>
    </div>
  )
}
