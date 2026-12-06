import { useApp } from '../store.jsx'
import { Cover, Icon, ProgressBar, Ring, Screen } from '../ui.jsx'
import { minutosHoje, progresso, saudacao, sequenciaDias } from '../lib/calc.js'

export default function Home({ abrirLivro, ler, adicionarLivro }) {
  const { perfil, leituras, sessoes, ativa, carregado } = useApp()
  const lendo = leituras.filter((l) => l.status === 'lendo')
  // o livro da sessão ativa (ou o mais recente) vem primeiro
  const ordem = [...lendo].sort((a, b) => (ativa?.leitura_id === b.id) - (ativa?.leitura_id === a.id))
  const atual = ordem[0]
  const outros = ordem.slice(1)
  const minHoje = minutosHoje(sessoes, ativa)
  const meta = perfil?.meta_diaria_min
  const seq = sequenciaDias(sessoes)
  const primeiroNome = (perfil?.nome || '').split(' ')[0]

  return (
    <Screen title="Lendo agora">
      <p className="subtitle">{saudacao()}{primeiroNome ? `, ${primeiroNome}` : ''}.</p>

      {!carregado ? <div className="spinner" /> : !atual ? (
        <div className="empty">
          <Icon.books className="big" />
          <h3>Nenhum livro em andamento</h3>
          <p>Adicione o livro que você está lendo para começar a acompanhar sua leitura.</p>
          <button className="btn primary" onClick={adicionarLivro}><Icon.plus /> Adicionar livro</button>
        </div>
      ) : (
        <>
          <div className="section" style={{ marginTop: 8 }}>
            <div className="hero">
              <button className="hero-top" style={{ width: '100%', textAlign: 'left' }} onClick={() => abrirLivro(atual.id)}>
                <Cover livro={atual.livro} w={92} />
                <div style={{ minWidth: 0 }}>
                  <h3>{atual.livro.titulo}</h3>
                  <div className="author">{atual.livro.autores}</div>
                </div>
              </button>
              <div className="progress-label">
                <span>Página {atual.pagina_atual} de {atual.paginas_total}</span>
                <span>{Math.round(progresso(atual) * 100)}%</span>
              </div>
              <ProgressBar valor={progresso(atual)} />
              <button className="btn primary mt16" onClick={() => ler(atual)}>
                <Icon.play /> {ativa?.leitura_id === atual.id ? 'Voltar à leitura' : 'Continuar leitura'}
              </button>
            </div>
          </div>

          {outros.length > 0 && (
            <div className="section">
              <div className="section-header"><h2>Também lendo</h2></div>
              <div className="carousel">
                {outros.map((l) => (
                  <button key={l.id} className="item" onClick={() => abrirLivro(l.id)}>
                    <Cover livro={l.livro} w={96} />
                    <div className="t">{l.livro.titulo}</div>
                    <div className="p">{Math.round(progresso(l) * 100)}%</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="section">
            <div className="today">
              <Ring valor={meta ? minHoje / meta : minHoje > 0 ? 1 : 0}>
                <Icon.clock style={{ width: 20, height: 20, color: 'var(--accent)' }} />
              </Ring>
              <div style={{ flex: 1 }}>
                <div className="num">{minHoje} min{meta ? <span className="muted" style={{ fontSize: 15, fontWeight: 400 }}> de {meta}</span> : ''}</div>
                <div className="lbl">lidos hoje</div>
              </div>
              {seq > 0 && (
                <div style={{ textAlign: 'right' }}>
                  <div className="num">{seq}</div>
                  <div className="lbl">{seq === 1 ? 'dia seguido' : 'dias seguidos'}</div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </Screen>
  )
}
