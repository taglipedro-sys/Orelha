import { useState } from 'react'
import { useApp } from '../store.jsx'
import { Cover, Icon, Ring, Screen, Segmented } from '../ui.jsx'
import { EditarCampo } from './Profile.jsx'
import { estatisticas, formatarDuracao } from '../lib/calc.js'
import { previsaoLivro, resumoPeriodo, semanasPorLivro, sequencias } from '../lib/metricas.js'

const PERIODOS = [
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mês' },
  { value: 'ano', label: 'Ano' },
]
const ANTERIOR = { semana: 'a semana anterior', mes: 'o mês anterior', ano: 'o ano anterior' }
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const diaMes = (d) => `${d.getDate()} de ${MESES[d.getMonth()]}`

function tituloPeriodo(tipo, { inicio, fim }) {
  if (tipo === 'ano') return String(inicio.getFullYear())
  if (tipo === 'mes') return inicio.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  const ultimo = new Date(fim.getFullYear(), fim.getMonth(), fim.getDate() - 1)
  const mesmoMes = ultimo.getMonth() === inicio.getMonth()
  return `${mesmoMes ? inicio.getDate() : diaMes(inicio)} a ${diaMes(ultimo)}`
}

function nomeBarra(tipo, d) {
  return d.toLocaleDateString('pt-BR', tipo === 'ano' ? { month: 'long' } : { weekday: 'long', day: 'numeric', month: 'short' })
}
function rotuloEixo(tipo, d) {
  if (tipo === 'ano') return MESES[d.getMonth()][0].toUpperCase()
  if (tipo === 'semana') return 'DSTQQSS'[d.getDay()]
  return d.getDate() % 7 === 1 ? d.getDate() : ''
}

function comparacao(tipo, recuo, r) {
  if (!r.temAnterior) return ''
  const dif = r.seg - r.segAnterior
  const ponto = recuo === 0 ? ' até aqui' : ''
  if (Math.abs(dif) < 60) return `Mesmo tempo que ${ANTERIOR[tipo]}${ponto}`
  return `${formatarDuracao(Math.abs(dif), true)} a ${dif > 0 ? 'mais' : 'menos'} que ${ANTERIOR[tipo]}${ponto}`
}

export default function Stats({ abrirLivro }) {
  const { sessoes, leituras, perfil, carregado, api, recarregar, toast } = useApp()
  const [tipo, setTipo] = useState('semana')
  const [recuo, setRecuo] = useState(0)
  const [barra, setBarra] = useState(null) // posição da barra tocada
  const [detalhes, setDetalhes] = useState(false)
  const [editarMeta, setEditarMeta] = useState(false)
  const [verTodos, setVerTodos] = useState(false)

  const ano = new Date().getFullYear()
  const r = resumoPeriodo(sessoes, leituras, tipo, recuo)
  const seq = sequencias(sessoes)
  const irPara = (novoTipo, novoRecuo) => { setTipo(novoTipo); setRecuo(novoRecuo); setBarra(null) }

  return (
    <Screen title="Estatísticas">
      {!carregado ? <div className="spinner" /> : (
        <>
          <Segmented options={PERIODOS} value={tipo} onChange={(t) => irPara(t, 0)} />
          <div className="section" style={{ marginTop: 8 }}>
            <div className="periodo-nav">
              <button aria-label="Período anterior" disabled={!r.temAnterior} onClick={() => irPara(tipo, recuo + 1)}><Icon.back /></button>
              <span aria-live="polite">{tituloPeriodo(tipo, r)}</span>
              <button aria-label="Próximo período" disabled={recuo === 0} onClick={() => irPara(tipo, recuo - 1)}><Icon.chev /></button>
            </div>
            <Periodo tipo={tipo} recuo={recuo} r={r} barra={barra} setBarra={setBarra} />
            {tipo === 'ano' && (
              <>
                <button className="detail-toggle" style={{ marginLeft: 4 }} onClick={() => setDetalhes(!detalhes)}>
                  {detalhes ? 'Ocultar mês a mês' : 'Ver mês a mês'}
                </button>
                {detalhes && <MesAMes sessoes={sessoes} leituras={leituras} r={r} />}
              </>
            )}
          </div>

          <Meta ano={ano} feitos={estatisticas(sessoes, leituras).livrosAno} meta={perfil?.meta_anual_livros} editar={() => setEditarMeta(true)} />

          <Lendo sessoes={sessoes} leituras={leituras} abrirLivro={abrirLivro} verTodos={verTodos} setVerTodos={setVerTodos} />

          {seq.recorde > 0 && (
            <div className="section">
              <div className="section-header"><h2>Dias seguidos</h2></div>
              <div className="today">
                <Icon.flame style={{ width: 30, height: 30, flex: 'none', color: seq.atual ? 'var(--accent)' : 'var(--label-3)' }} />
                <div style={{ flex: 1 }}>
                  <div className="num">{plural(seq.atual, 'dia', 'dias')}</div>
                  <div className="lbl">sequência atual</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="num">{seq.recorde}</div>
                  <div className="lbl">seu recorde</div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {editarMeta && (
        <EditarCampo titulo="Livros por ano" valor={perfil?.meta_anual_livros} numero onClose={() => setEditarMeta(false)} onSalvar={async (v) => {
          try {
            await api.salvarPerfil({ meta_anual_livros: parseInt(v, 10) || null })
            await recarregar()
            setEditarMeta(false)
          } catch (e) { toast(e.message) }
        }} />
      )}
    </Screen>
  )
}

// ---------- Tempo, barras e números do período ----------
function Periodo({ tipo, recuo, r, barra, setBarra }) {
  const sel = barra == null ? null : r.barras[barra]
  // topo do gráfico em meias horas (ou horas cheias, quando passa de 2h)
  const maior = Math.max(...r.barras.map((b) => b.seg))
  const passo = maior > 7200 ? 3600 : 1800
  const topo = Math.max(passo, Math.ceil(maior / passo) * passo)
  const porDia = r.paginasPorDia

  return (
    <div className="chart">
      <div className="periodo-topo">
        <div className="l">{sel ? nomeBarra(tipo, sel.data) : 'tempo de leitura'}</div>
        <div className="n">{formatarDuracao((sel || r).seg, true)}</div>
        <div className="l">{sel ? plural(sel.paginas, 'página', 'páginas') : comparacao(tipo, recuo, r)}</div>
      </div>
      <div className="barras-topo"><span>{formatarDuracao(topo, true)}</span></div>
      <div className={`barras ${tipo}`} role="group" aria-label="Tempo de leitura no período">
        {r.barras.map((b, i) => (
          <button key={i} disabled={b.futuro} aria-pressed={barra === i} aria-label={`${nomeBarra(tipo, b.data)}: ${formatarDuracao(b.seg, true)}, ${plural(b.paginas, 'página', 'páginas')}`}
            onClick={() => setBarra(barra === i ? null : i)}>
            <span className="trilho">
              {!b.futuro && <i className={`${b.seg ? '' : 'zero'} ${sel && barra !== i ? 'apagada' : ''}`} style={{ height: `${(b.seg / topo) * 100}%` }} />}
            </span>
            <span className="eixo">{rotuloEixo(tipo, b.data)}</span>
          </button>
        ))}
      </div>
      <div className="stats3 periodo-num">
        <div><div className="n">{r.paginas.toLocaleString('pt-BR')}</div><div className="l">{r.paginas === 1 ? 'página' : 'páginas'}</div></div>
        <div><div className="n">{porDia.toLocaleString('pt-BR', { maximumFractionDigits: porDia < 10 ? 1 : 0 })}</div><div className="l">págs. por dia</div></div>
        <div><div className="n">{r.livros}</div><div className="l">{r.livros === 1 ? 'livro terminado' : 'livros terminados'}</div></div>
      </div>
    </div>
  )
}

function MesAMes({ sessoes, leituras, r }) {
  return (
    <div className="group mt8">
      {r.barras.filter((b) => !b.futuro).reverse().map(({ data }) => {
        const m = estatisticas(sessoes, leituras, data.getFullYear(), data.getMonth())
        return (
          <div key={data.getMonth()} className="row">
            <span className="grow" style={{ textTransform: 'capitalize' }}>{MESES[data.getMonth()]}</span>
            <span className="value">{plural(m.livrosMes, 'livro', 'livros')} · {formatarDuracao(m.segMes, true)}</span>
          </div>
        )
      })}
    </div>
  )
}

// ---------- Meta anual de livros ----------
function Meta({ ano, feitos, meta, editar }) {
  if (!meta) {
    return (
      <div className="section">
        <div className="group">
          <button className="row accent" onClick={editar}><span className="grow">Definir meta de livros para {ano}</span><Icon.chev className="chev" /></button>
        </div>
      </div>
    )
  }
  const faltam = meta - feitos
  const semanas = semanasPorLivro(feitos, meta)
  const ritmo = semanas ? `, cerca de 1 ${semanas === 1 ? 'por semana' : `a cada ${semanas} semanas`}` : ''
  return (
    <div className="section">
      <div className="section-header"><h2>Meta de {ano}</h2><button className="link" onClick={editar}>Alterar</button></div>
      <div className="today">
        <Ring valor={feitos / meta} size={60}><b style={{ fontSize: 15 }}>{Math.min(100, Math.floor((feitos / meta) * 100))}%</b></Ring>
        <div>
          <div className="num">{feitos} de {plural(meta, 'livro', 'livros')}</div>
          <div className="lbl">{faltam <= 0 ? 'Meta alcançada!' : `${faltam === 1 ? 'Falta' : 'Faltam'} ${faltam}${ritmo}`}</div>
        </div>
      </div>
    </div>
  )
}

// ---------- Ritmo e previsão dos livros em andamento ----------
function Lendo({ sessoes, leituras, abrirLivro, verTodos, setVerTodos }) {
  const ultima = (l) => Math.max(0, ...sessoes.filter((s) => s.leitura_id === l.id).map((s) => new Date(s.inicio).getTime()))
  const lendo = leituras.filter((l) => l.status === 'lendo').map((l) => ({ l, t: ultima(l) })).sort((a, b) => b.t - a.t).map((x) => x.l)
  if (!lendo.length) return null
  const lista = verTodos ? lendo : lendo.slice(0, 3)
  const anoAtual = new Date().getFullYear()
  const textoData = (p) => {
    if (!p.faltam) return 'Você chegou à última página'
    if (!p.data) return 'Ainda sem previsão de término'
    return `Previsão: ${diaMes(p.data)}${p.data.getFullYear() !== anoAtual ? ` de ${p.data.getFullYear()}` : ''}`
  }
  const previsoes = lista.map((l) => ({ l, p: previsaoLivro(l, sessoes, leituras) }))
  return (
    <div className="section">
      <div className="section-header"><h2>Lendo agora</h2></div>
      <div className="group">
        {previsoes.map(({ l, p }) => (
          <button key={l.id} className="row with-cover" onClick={() => abrirLivro(l.id)}>
            <Cover livro={l.livro} w={48} />
            <div className="grow">
              <div className="title">{l.livro.titulo}</div>
              <div className="meta">{textoData(p)}</div>
              {p.pagsHora && <div className="meta">{p.origem === 'geral' ? '~' : ''}{p.pagsHora} págs./hora{p.segFaltam ? ` · faltam ~${formatarDuracao(p.segFaltam, true)}` : ''}</div>}
            </div>
            <Icon.chev className="chev" />
          </button>
        ))}
      </div>
      {previsoes.some(({ p }) => p.origem === 'geral') && <p className="footnote">O “~” antes do ritmo indica a média dos seus outros livros, até este ter leitura com cronômetro.</p>}
      {lendo.length > 3 && <button className="detail-toggle" style={{ marginLeft: 4 }} onClick={() => setVerTodos(!verTodos)}>{verTodos ? 'Mostrar menos' : `Ver todos (${lendo.length})`}</button>}
    </div>
  )
}
