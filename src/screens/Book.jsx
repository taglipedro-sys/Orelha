import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../store.jsx'
import { Alert, Cover, Icon, ProgressBar, Screen, Sheet, dataCurta } from '../ui.jsx'
import { BotoesCapa } from './EscolherCapa.jsx'
import { formatarDuracao, mediaDoLivro, paginasSessao, progresso, sessoesDoLivro, tempoSessao, totalSegundos } from '../lib/calc.js'

const ROTULO = { lendo: 'Lendo', quero_ler: 'Quero ler', lido: 'Lido', pausado: 'Pausado' }

export default function Book({ id, voltar, ler, lancar, novaNota, editarSessao, concluir }) {
  const { leituraPorId, leituras, sessoes, ativaDe, api, recarregar, toast } = useApp()
  const l = leituraPorId(id)
  const [notas, setNotas] = useState(null)
  const [menu, setMenu] = useState(false)
  const [confirmar, setConfirmar] = useState(null)
  const [editarPaginas, setEditarPaginas] = useState(false)
  const [editarCapa, setEditarCapa] = useState(false)
  const [verTodas, setVerTodas] = useState(false)

  const carregarNotas = useCallback(() => api.anotacoes(id).then(setNotas).catch(() => setNotas([])), [api, id])
  useEffect(() => { carregarNotas() }, [carregarNotas])
  useEffect(() => {
    window.addEventListener('orelha:notas', carregarNotas)
    return () => window.removeEventListener('orelha:notas', carregarNotas)
  }, [carregarNotas])

  if (!l) return <Screen title="" left={<button className="nav-btn" onClick={voltar}><Icon.back style={{ width: 22, height: 22 }} />Voltar</button>} />

  const doLivro = sessoes.filter((s) => s.leitura_id === id && s.fim)
  const total = totalSegundos(doLivro)
  const media = mediaDoLivro(sessoesDoLivro(l, leituras, sessoes), sessoes)
  const faltam = l.paginas_total - l.pagina_atual
  const estimativaFalta = media && faltam > 0 ? media.seg * faltam : null
  const pph = media ? Math.round(3600 / media.seg) : null
  const sessaoAtivaAqui = !!ativaDe(id)
  const lista = verTodas ? doLivro : doLivro.slice(0, 5)

  async function mudarStatus(status, extra = {}) {
    setMenu(false)
    await api.atualizarLeitura(id, { status, ...extra })
    await recarregar()
  }

  async function reler() {
    setMenu(false)
    const nova = await api.criarLeitura({ livro_id: l.livro_id, paginas_total: l.paginas_total, formato: l.formato, status: 'lendo', pagina_atual: 0, iniciado_em: new Date().toISOString() })
    await recarregar()
    toast('Nova leitura iniciada')
    voltar(nova.id)
  }

  return (
    <Screen title={l.livro.titulo}
      left={<button className="nav-btn" onClick={() => voltar()}><Icon.back style={{ width: 22, height: 22 }} />Voltar</button>}
      right={<button className="nav-btn right" aria-label="Mais opções" onClick={() => setMenu(true)}><Icon.more style={{ width: 24, height: 24 }} /></button>}
      compactAlways>
      <div className="book-head">
        <button aria-label="Alterar capa" onClick={() => setEditarCapa(true)}><Cover livro={l.livro} w={130} /></button>
        <h1>{l.livro.titulo}</h1>
        <div className="author">{l.livro.autores}</div>
        <div className="chips">
          <span className="chip accent">{ROTULO[l.status]}</span>
          <span className="chip">{l.formato === 'ebook' ? 'E-book' : 'Livro físico'}</span>
          {l.nota && <span className="chip">{'★'.repeat(l.nota)}</span>}
        </div>
      </div>

      <div className="section">
        <div className="progress-label" style={{ marginTop: 0 }}>
          <span>Página {l.pagina_atual} de {l.paginas_total}</span>
          <span>{Math.round(progresso(l) * 100)}%</span>
        </div>
        <ProgressBar valor={progresso(l)} />
        {l.status !== 'lido' ? (
          <>
            <button className="btn primary mt16" onClick={() => ler(l)}>
              <Icon.play /> {sessaoAtivaAqui ? 'Voltar à leitura' : 'Começar a ler'}
            </button>
            <button className="btn plain mt8" onClick={() => lancar(l)}>Lançar leitura sem cronômetro</button>
          </>
        ) : (
          <button className="btn tinted mt16" onClick={reler}>Ler de novo</button>
        )}
      </div>

      <div className="section">
        <div className="stats3">
          <div><div className="n">{total ? formatarDuracao(total, true) : '—'}</div><div className="l">tempo lido</div></div>
          <div><div className="n">{pph || '—'}</div><div className="l">págs. por hora</div></div>
          <div><div className="n">{l.status === 'lido' ? '✓' : estimativaFalta ? `~${formatarDuracao(estimativaFalta, true)}` : '—'}</div><div className="l">{l.status === 'lido' ? 'concluído' : 'para terminar'}</div></div>
        </div>
        {media?.origem === 'geral' && l.status !== 'lido' && <p className="footnote">Este livro ainda não tem leitura cronometrada, então usamos a média dos seus outros livros. Depois da primeira leitura com cronômetro, os números passam a ser só deste livro.</p>}
        {!media && l.status !== 'lido' && <p className="footnote">A velocidade e o tempo para terminar aparecem depois da primeira leitura cronometrada.</p>}
      </div>

      <div className="section">
        <div className="section-header">
          <h2>Trechos</h2>
          <button className="link" onClick={() => novaNota(l)}>Adicionar</button>
        </div>
        {notas === null ? <div className="spinner" /> : notas.length === 0 ? (
          <p className="footnote">Guarde frases e passagens marcantes deste livro.</p>
        ) : (
          <div className="group">
            {notas.map((n) => (
              <div key={n.id} className="note-card">
                {n.texto && <div className="q">“{n.texto}”</div>}
                {n.foto_url && <img src={n.foto_url} alt="Foto do trecho" />}
                <div className="m">
                  <span>{n.pagina ? `pág. ${n.pagina} · ` : ''}{new Date(n.created_at).toLocaleDateString('pt-BR')}</span>
                  <button className="icon-btn" aria-label="Apagar trecho" onClick={() => setConfirmar({ tipo: 'nota', n })}><Icon.trash /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="section">
        <div className="section-header"><h2>Sessões</h2></div>
        {doLivro.length === 0 ? <p className="footnote">Suas leituras deste livro aparecem aqui.</p> : (
          <>
            <div className="group">
              {lista.map((s) => (
                <button key={s.id} className="row" onClick={() => editarSessao(s)}>
                  <div className="grow">
                    <div className="title">
                      {s.tipo === 'estimada' ? '~' : ''}{formatarDuracao(tempoSessao(s))}
                      {s.tipo === 'estimada' && <span className="badge-est">estimada</span>}
                      {s.tipo === 'manual' && <span className="badge-est">manual</span>}
                    </div>
                    <div className="meta">{dataCurta(s.inicio)}{paginasSessao(s) ? ` · ${paginasSessao(s)} págs.` : s.pagina_final == null ? ' · página pendente' : ''}</div>
                  </div>
                  <Icon.chev className="chev" />
                </button>
              ))}
            </div>
            {doLivro.length > 5 && <button className="detail-toggle" style={{ marginLeft: 4 }} onClick={() => setVerTodas(!verTodas)}>{verTodas ? 'Mostrar menos' : `Ver todas (${doLivro.length})`}</button>}
          </>
        )}
      </div>

      {menu && (
        <Sheet title="Opções" onClose={() => setMenu(false)} left={<span />} right={<button className="nav-btn right" style={{ fontWeight: 600 }} onClick={() => setMenu(false)}>OK</button>}>
          <div className="section" style={{ marginTop: 0 }}>
            <div className="group">
              {l.status !== 'lido' && <button className="row accent" onClick={() => { setMenu(false); concluir(l) }}>Marcar como lido</button>}
              {l.status === 'lendo' && <button className="row accent" onClick={() => mudarStatus('pausado')}>Pausar este livro</button>}
              {(l.status === 'pausado' || l.status === 'quero_ler') && <button className="row accent" onClick={() => mudarStatus('lendo', { iniciado_em: l.iniciado_em || new Date().toISOString() })}>Mover para "Lendo"</button>}
              <button className="row accent" onClick={() => { setMenu(false); setEditarCapa(true) }}>Alterar capa</button>
              <button className="row accent" onClick={() => { setMenu(false); setEditarPaginas(true) }}>Corrigir páginas</button>
            </div>
          </div>
          <div className="section">
            <div className="group">
              <button className="row danger" onClick={() => { setMenu(false); setConfirmar({ tipo: 'remover' }) }}>Remover da estante</button>
            </div>
            <p className="footnote">Ao remover, o tempo que você já leu continua contando nas suas estatísticas.</p>
          </div>
        </Sheet>
      )}

      {editarPaginas && <EditarPaginas leitura={l} onClose={() => setEditarPaginas(false)} />}
      {editarCapa && <AlterarCapa leitura={l} onClose={() => setEditarCapa(false)} />}

      {confirmar?.tipo === 'remover' && (
        <Alert title="Remover da estante?" message="O livro sai da sua estante, mas as horas lidas continuam nas estatísticas."
          actions={[
            { label: 'Cancelar', onClick: () => setConfirmar(null) },
            { label: 'Remover', danger: true, bold: true, onClick: async () => {
              setConfirmar(null)
              if (sessaoAtivaAqui) { toast('Encerre a leitura em andamento primeiro.'); return }
              await api.atualizarLeitura(id, { status: 'removido' })
              await recarregar()
              voltar()
            } },
          ]} />
      )}
      {confirmar?.tipo === 'nota' && (
        <Alert title="Apagar trecho?" actions={[
          { label: 'Cancelar', onClick: () => setConfirmar(null) },
          { label: 'Apagar', danger: true, bold: true, onClick: async () => { await api.apagarAnotacao(confirmar.n); setConfirmar(null); carregarNotas() } },
        ]} />
      )}
    </Screen>
  )
}

function EditarPaginas({ leitura, onClose }) {
  const { api, recarregar } = useApp()
  const [total, setTotal] = useState(String(leitura.paginas_total))
  const [atual, setAtual] = useState(String(leitura.pagina_atual))
  const t = parseInt(total, 10)
  const a = parseInt(atual, 10)
  const ok = t > 0 && a >= 0 && a <= t
  return (
    <Sheet title="Páginas" onClose={onClose} right={<button className="nav-btn right" style={{ fontWeight: 600 }} disabled={!ok} onClick={async () => {
      await api.atualizarLeitura(leitura.id, { paginas_total: t, pagina_atual: a })
      await recarregar()
      onClose()
    }}>Salvar</button>}>
      <div className="section" style={{ marginTop: 0 }}>
        <div className="group">
          <label className="row"><span className="grow">Total de páginas</span><input className="inline" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value.replace(/\D/g, ''))} /></label>
          <label className="row"><span className="grow">Página atual</span><input className="inline" inputMode="numeric" value={atual} onChange={(e) => setAtual(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
      </div>
    </Sheet>
  )
}

function AlterarCapa({ leitura, onClose }) {
  const { api, recarregar, toast } = useApp()
  const [capa, setCapa] = useState(undefined) // undefined = sem mudança; null = voltar à original
  const atual = capa === undefined ? leitura.livro.capa_url : capa ?? leitura.livro.capa_original
  const mudou = capa !== undefined
  async function salvar() {
    try {
      await api.atualizarLeitura(leitura.id, { capa_url: capa })
      await recarregar()
      toast('Capa atualizada')
      onClose()
    } catch (e) { toast(e.message) }
  }
  return (
    <Sheet title="Capa" onClose={onClose} right={<button className="nav-btn right" style={{ fontWeight: 600 }} disabled={!mudou} onClick={salvar}>Salvar</button>}>
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0 20px' }}>
        <Cover key={atual || 'sem'} livro={{ ...leitura.livro, capa_url: atual }} w={140} />
      </div>
      <div className="pad">
        <BotoesCapa temCapa onCapa={setCapa} onErro={toast} />
        {(leitura.capa_url && capa !== null) && (
          <button className="btn plain mt12" onClick={() => setCapa(null)}>Voltar à capa original</button>
        )}
        <p className="footnote center mt12">A capa que você escolher aparece só para você.</p>
      </div>
    </Sheet>
  )
}
