import { useState } from 'react'
import { useApp } from '../store.jsx'
import { Ring, Screen } from '../ui.jsx'
import { chaveDia, estatisticas, formatarDuracao, segundosPorDia, sequenciaDias } from '../lib/calc.js'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export default function Stats() {
  const { sessoes, leituras, perfil, carregado } = useApp()
  const [detalhes, setDetalhes] = useState(false)
  const agora = new Date()
  const e = estatisticas(sessoes, leituras)
  const porDia = segundosPorDia(sessoes)
  const dias = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 29 + i)
    return { d, min: Math.round((porDia[chaveDia(d)] || 0) / 60) }
  })
  const maxMin = Math.max(30, ...dias.map((x) => x.min))
  const totalMin30 = dias.reduce((a, x) => a + x.min, 0)
  const diasComLeitura = dias.filter((x) => x.min > 0).length
  const meta = perfil?.meta_anual_livros
  const seq = sequenciaDias(sessoes)

  const porMes = MESES.map((m, i) => {
    const s = estatisticas(sessoes, leituras, agora.getFullYear(), i)
    return { m, livros: s.livrosMes, seg: s.segMes }
  }).slice(0, agora.getMonth() + 1)

  return (
    <Screen title="Estatísticas">
      <p className="subtitle">{agora.getFullYear()}</p>
      {!carregado ? <div className="spinner" /> : (
        <>
          <div className="section" style={{ marginTop: 4 }}>
            <div className="kpis">
              <div className="kpi"><div className="n">{e.livrosAno}</div><div className="l">livros no ano</div></div>
              <div className="kpi"><div className="n">{Math.floor(e.segAno / 3600)}<span style={{ fontSize: 17 }}>h</span></div><div className="l">lidas no ano</div></div>
              <div className="kpi"><div className="n">{e.paginasMes}</div><div className="l">páginas em {MESES[agora.getMonth()]}</div></div>
            </div>
          </div>

          <div className="section">
            <div className="section-header"><h2>Últimos 30 dias</h2></div>
            <div className="chart">
              <div className="bars" role="img" aria-label={`${totalMin30} minutos lidos nos últimos 30 dias`}>
                {dias.map((x) => (
                  <div key={chaveDia(x.d)} className={x.min ? '' : 'zero'} style={{ height: `${Math.max(2, (x.min / maxMin) * 100)}%` }} title={`${x.d.toLocaleDateString('pt-BR')}: ${x.min} min`} />
                ))}
              </div>
              <div className="bars-x"><span>{dias[0].d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}</span><span>hoje</span></div>
              <p className="footnote" style={{ margin: '12px 0 0' }}>
                {formatarDuracao(totalMin30 * 60)} em {diasComLeitura} {diasComLeitura === 1 ? 'dia' : 'dias'}{seq > 1 ? ` · ${seq} dias seguidos` : ''}
              </p>
            </div>
          </div>

          {meta > 0 && (
            <div className="section">
              <div className="today">
                <Ring valor={e.livrosAno / meta} size={60}><b style={{ fontSize: 15 }}>{Math.min(100, Math.round((e.livrosAno / meta) * 100))}%</b></Ring>
                <div>
                  <div className="num">{e.livrosAno} de {meta}</div>
                  <div className="lbl">meta de livros do ano</div>
                </div>
              </div>
            </div>
          )}

          <div className="section">
            <button className="detail-toggle" style={{ marginLeft: 4 }} onClick={() => setDetalhes(!detalhes)}>
              {detalhes ? 'Ocultar mês a mês' : 'Ver mês a mês'}
            </button>
            {detalhes && (
              <div className="group mt8">
                {porMes.slice().reverse().map((x) => (
                  <div key={x.m} className="row">
                    <span className="grow" style={{ textTransform: 'capitalize' }}>{x.m}</span>
                    <span className="value">{x.livros} {x.livros === 1 ? 'livro' : 'livros'} · {formatarDuracao(x.seg, true)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </Screen>
  )
}
