import { useApp } from '../store.jsx'
import { Cover, Icon, useAgora, useTelaAcesa, vibrar } from '../ui.jsx'
import { formatarCronometro, tempoSessao } from '../lib/calc.js'

// Tela cheia do cronômetro
export default function Reader({ sessaoId, minimizar, finalizar, novaNota }) {
  const { ativas, leituraPorId, pausar, retomar, toast } = useApp()
  const ativa = ativas.find((s) => s.id === sessaoId) || null
  const outras = ativas.length - 1
  const pausado = !!ativa?.pausado_em
  const agora = useAgora(1000, !!ativa && !pausado)
  useTelaAcesa(!!ativa && !pausado)
  if (!ativa) return null
  const l = leituraPorId(ativa.leitura_id)
  if (!l) return null
  const seg = tempoSessao(ativa, agora)

  async function alternar() {
    vibrar()
    try {
      if (pausado) await retomar(ativa)
      else await pausar(ativa)
    } catch (e) { toast(e.message) }
  }

  return (
    <div className="reader" role="dialog" aria-label="Leitura em andamento">
      <div className="top">
        <button className="nav-btn" aria-label="Minimizar" onClick={minimizar}>
          <Icon.chev style={{ width: 22, height: 22, transform: 'rotate(90deg)' }} />
        </button>
        <button className="nav-btn right" onClick={() => novaNota(l)}>
          <Icon.quote style={{ width: 22, height: 22 }} />&nbsp;Trecho
        </button>
      </div>
      <div className="mid">
        <Cover livro={l.livro} w={120} />
        <div style={{ fontWeight: 600, fontSize: 17, marginTop: 16, textAlign: 'center' }}>{l.livro.titulo}</div>
        <div className="muted" style={{ fontSize: 15 }}>desde a página {ativa.pagina_inicial ?? l.pagina_atual}</div>
        <div className="clock" aria-live="off">{formatarCronometro(seg)}</div>
        <div className="state">{pausado ? 'Pausado' : 'Tela mantida acesa enquanto você lê'}</div>
        {outras > 0 && <div className="muted" style={{ fontSize: 13 }}>+ {outras} {outras === 1 ? 'outra leitura' : 'outras leituras'} em andamento</div>}
      </div>
      <div className="controls">
        <div>
          <button className="round pause" aria-label={pausado ? 'Retomar' : 'Pausar'} onClick={alternar}>
            {pausado ? <Icon.play /> : <Icon.pause />}
          </button>
          <div className="round-lbl">{pausado ? 'Retomar' : 'Pausar'}</div>
        </div>
        <div>
          <button className="round stop" aria-label="Finalizar" onClick={() => { vibrar(20); finalizar(ativa) }}>
            <Icon.stop />
          </button>
          <div className="round-lbl">Finalizar</div>
        </div>
      </div>
    </div>
  )
}

// Barrinhas acima das abas, uma por leitura em andamento
export function MiniPlayer({ abrir }) {
  const { ativas } = useApp()
  if (!ativas.length) return null
  return (
    <div style={{ position: 'absolute', left: 8, right: 8, bottom: 'calc(62px + var(--safe-bottom))', zIndex: 19, display: 'flex', flexDirection: 'column', gap: 6 }}>
      {ativas.slice(0, 3).map((s) => <Barra key={s.id} s={s} abrir={() => abrir(s.id)} />)}
      {ativas.length > 3 && <div className="footnote center" style={{ margin: 0 }}>+ {ativas.length - 3} em andamento</div>}
    </div>
  )
}

function Barra({ s, abrir }) {
  const { leituraPorId } = useApp()
  const agora = useAgora(1000, !s.pausado_em)
  const l = leituraPorId(s.leitura_id)
  if (!l) return null
  return (
    <button onClick={abrir} style={{
      display: 'flex', alignItems: 'center', gap: 12, padding: '8px 14px 8px 8px', borderRadius: 14,
      background: 'var(--card)', boxShadow: '0 4px 20px rgba(0,0,0,.15)',
      border: '0.5px solid var(--sep)', textAlign: 'left', width: '100%',
    }}>
      <Cover livro={l.livro} w={30} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.livro.titulo}</div>
        <div style={{ fontSize: 13, color: 'var(--label-2)' }}>{s.pausado_em ? 'Pausado' : 'Lendo agora'}</div>
      </div>
      <div style={{ fontVariantNumeric: 'tabular-nums', fontSize: 17, color: s.pausado_em ? 'var(--label-2)' : 'var(--accent)', fontWeight: 600 }}>{formatarCronometro(tempoSessao(s, agora))}</div>
    </button>
  )
}
