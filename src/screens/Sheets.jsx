import { useState } from 'react'
import { useApp } from '../store.jsx'
import { Alert, Icon, Sheet, Stepper, dataCurta } from '../ui.jsx'
import { chaveDia, formatarDuracao, mediaDoLivro, sessoesDoLivro, tempoSessao } from '../lib/calc.js'

const salvarBtn = (onClick, disabled, label = 'Salvar') => (
  <button className="nav-btn right" style={{ fontWeight: 600 }} disabled={disabled} onClick={onClick}>{label}</button>
)

// ---------- Finalizar a sessão ----------
export function Finalizar({ sessao, onClose, depois }) {
  const { leituraPorId, encerrar, toast } = useApp()
  const l = leituraPorId(sessao.leitura_id)
  const [fimEm] = useState(() => Date.now()) // o tempo para quando você toca em Finalizar
  const [pagina, setPagina] = useState(l.pagina_atual)
  const [salvando, setSalvando] = useState(false)
  const lidas = Math.max(0, (pagina || 0) - (sessao.pagina_inicial ?? l.pagina_atual))
  const terminou = pagina === l.paginas_total

  async function salvar() {
    setSalvando(true)
    try {
      await encerrar(sessao, { fimEm, paginaFinal: pagina })
      depois?.({ terminou, leitura: l })
    } catch (e) {
      toast(e.message)
      setSalvando(false)
    }
  }

  return (
    <Sheet title="Finalizar leitura" onClose={onClose} right={salvarBtn(salvar, !Number.isFinite(pagina) || salvando)}>
      <div className="big-estimate" style={{ marginTop: 0 }}>
        <div className="muted" style={{ fontSize: 15 }}>Você leu por</div>
        <div className="n">{formatarDuracao(tempoSessao(sessao, fimEm))}</div>
      </div>
      <p className="hint mt24">Em que página você parou?</p>
      <Stepper value={pagina} onChange={setPagina} max={l.paginas_total} label="Página em que parou" />
      <p className="hint">{lidas > 0 ? `${lidas} ${lidas === 1 ? 'página' : 'páginas'} nesta sessão` : `de ${l.paginas_total} páginas`}</p>
      {terminou && <p className="hint mt12" style={{ color: 'var(--accent)', fontWeight: 600 }}>Última página! Você vai poder marcar o livro como lido.</p>}
    </Sheet>
  )
}

// ---------- Sessão encerrada sozinha: perguntar a página ----------
export function PaginaPendente({ sessao }) {
  const { leituraPorId, informarPagina, toast } = useApp()
  const l = leituraPorId(sessao.leitura_id)
  const inicial = sessao.pagina_inicial ?? l?.pagina_atual ?? 0
  const [pagina, setPagina] = useState(l?.pagina_atual ?? 0)
  if (!l) return null
  const fim = new Date(sessao.fim).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const salvar = async (p) => {
    try { await informarPagina(sessao, p) } catch (e) { toast(e.message) }
  }
  return (
    <Sheet title="Leitura encerrada" onClose={() => salvar(inicial)} left={<span />}
      right={salvarBtn(() => salvar(pagina), !Number.isFinite(pagina))}>
      <p className="hint">
        A leitura de <b>{l.livro.titulo}</b> foi encerrada às {fim}, depois de {formatarDuracao(tempoSessao(sessao))}. Em que página você parou?
      </p>
      <Stepper value={pagina} onChange={setPagina} max={l.paginas_total} label="Página em que parou" />
      <button className="btn plain mt12" onClick={() => salvar(inicial)}>Não lembro agora</button>
    </Sheet>
  )
}

// ---------- Lançar leitura sem cronômetro (estimada) ----------
const QUANDO = [
  { v: 'agora', l: 'Agora há pouco' },
  { v: 'hoje', l: 'Hoje mais cedo' },
  { v: 'ontem', l: 'Ontem' },
  { v: 'outro', l: 'Outro dia' },
]
function horarioDe(opcao, outro) {
  const d = new Date()
  if (opcao === 'hoje') d.setHours(Math.max(0, Math.min(d.getHours() - 3, 12)), 0, 0, 0)
  if (opcao === 'ontem') { d.setDate(d.getDate() - 1); d.setHours(21, 0, 0, 0) }
  if (opcao === 'outro' && outro) return new Date(outro + 'T21:00')
  return d
}

export function Lancar({ leitura: l, onClose }) {
  const { api, leituras, sessoes, ativaDe, recarregar, toast } = useApp()
  const [pagina, setPagina] = useState(l.pagina_atual)
  const [quando, setQuando] = useState('agora')
  const [outroDia, setOutroDia] = useState('')
  const [minEditado, setMinEditado] = useState(null)
  const [salvando, setSalvando] = useState(false)

  const lidas = Math.max(0, (pagina || 0) - l.pagina_atual)
  const media = mediaDoLivro(sessoesDoLivro(l, leituras, sessoes), sessoes)
  const estimadoMin = media ? Math.max(1, Math.round((media.seg * lidas) / 60)) : null
  const minutos = minEditado ?? estimadoMin
  const valido = lidas > 0 && minutos > 0 && (quando !== 'outro' || (outroDia && outroDia <= chaveDia(new Date())))

  async function salvar() {
    if (ativaDe(l.id)) return toast('Finalize primeiro o cronômetro deste livro.')
    setSalvando(true)
    try {
      const fim = horarioDe(quando, outroDia)
      const inicio = new Date(fim.getTime() - minutos * 60000)
      const tipo = minEditado == null || minEditado === estimadoMin ? 'estimada' : 'manual'
      await api.criarSessao({
        leitura_id: l.id, inicio: inicio.toISOString(), fim: fim.toISOString(), duracao_seg: minutos * 60,
        pagina_inicial: l.pagina_atual, pagina_final: pagina, tipo: media ? tipo : 'manual',
      })
      await api.atualizarLeitura(l.id, { pagina_atual: pagina, status: l.status === 'quero_ler' || l.status === 'pausado' ? 'lendo' : l.status, iniciado_em: l.iniciado_em || inicio.toISOString() })
      await recarregar()
      toast('Leitura lançada')
      onClose()
    } catch (e) {
      toast(e.message)
      setSalvando(false)
    }
  }

  return (
    <Sheet title="Lançar leitura" onClose={onClose} right={salvarBtn(salvar, !valido || salvando)}>
      <p className="hint">Em que página você está agora?</p>
      <Stepper value={pagina} onChange={setPagina} min={l.pagina_atual} max={l.paginas_total} label="Página atual" />
      <p className="hint">{lidas > 0 ? `${lidas} ${lidas === 1 ? 'página lida' : 'páginas lidas'} desde a página ${l.pagina_atual}` : `Você estava na página ${l.pagina_atual}`}</p>

      {lidas > 0 && (
        <div className="big-estimate">
          {media ? (
            <>
              <div className="muted" style={{ fontSize: 15 }}>Estimamos</div>
              <div className="n">~{formatarDuracao((minutos || 0) * 60)}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                pela sua média {media.origem === 'livro' ? 'neste livro' : 'dos outros livros'} ({Math.round(3600 / media.seg)} págs./hora)
              </div>
            </>
          ) : (
            <div className="muted" style={{ fontSize: 15 }}>Ainda não temos nenhuma leitura cronometrada para estimar. Quanto tempo você leu?</div>
          )}
          <label className="row" style={{ background: 'var(--card-2)', borderRadius: 10, marginTop: 12 }}>
            <span className="grow" style={{ textAlign: 'left' }}>{media ? 'Ajustar minutos' : 'Minutos'}</span>
            <input className="inline" inputMode="numeric" aria-label="Minutos de leitura" placeholder="0" value={minutos ?? ''}
              onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, ''), 10); setMinEditado(Number.isFinite(n) ? n : 0) }} />
          </label>
        </div>
      )}

      <div className="section">
        <p className="footnote" style={{ margin: '0 4px 6px' }}>QUANDO VOCÊ LEU</p>
        <div className="group">
          {QUANDO.map((q) => (
            <button key={q.v} className="row" onClick={() => setQuando(q.v)}>
              <span className="grow">{q.l}</span>
              {quando === q.v && <Icon.check style={{ width: 18, height: 18, color: 'var(--accent)' }} />}
            </button>
          ))}
          {quando === 'outro' && (
            <label className="row"><span className="grow">Data</span>
              <input type="date" className="inline" style={{ width: 150 }} max={chaveDia(new Date())} value={outroDia} onChange={(e) => setOutroDia(e.target.value)} />
            </label>
          )}
        </div>
        <p className="footnote">Leituras lançadas assim entram nas suas horas, marcadas com “~”, mas não alteram sua média de velocidade.</p>
      </div>
    </Sheet>
  )
}

// ---------- Novo trecho ----------
function comprimir(arquivo, max = 1280) {
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => {
      const esc = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * esc)
      c.height = Math.round(img.height * esc)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      c.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao processar a foto'))), 'image/jpeg', 0.75)
    }
    img.onerror = () => rej(new Error('Não foi possível ler a foto'))
    img.src = URL.createObjectURL(arquivo)
  })
}

export function NovaNota({ leitura: l, onClose }) {
  const { api, toast } = useApp()
  const [texto, setTexto] = useState('')
  const [pagina, setPagina] = useState(String(l.pagina_atual || ''))
  const [foto, setFoto] = useState(null)
  const [preview, setPreview] = useState(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    setSalvando(true)
    try {
      await api.criarAnotacao({ leitura_id: l.id, pagina: parseInt(pagina, 10) || null, texto: texto.trim() || null, arquivo: foto })
      window.dispatchEvent(new Event('orelha:notas'))
      toast('Trecho salvo')
      onClose()
    } catch (e) {
      toast(e.message)
      setSalvando(false)
    }
  }

  return (
    <Sheet title="Novo trecho" onClose={onClose} right={salvarBtn(salvar, (!texto.trim() && !foto) || salvando)}>
      <div className="pad">
        <textarea className="field" placeholder="Escreva o trecho ou um pensamento…" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
        <div className="group mt12">
          <label className="row"><span className="grow">Página</span>
            <input className="inline" inputMode="numeric" value={pagina} onChange={(e) => setPagina(e.target.value.replace(/\D/g, ''))} aria-label="Página do trecho" />
          </label>
        </div>
        <label className="btn tinted mt16">
          <Icon.camera /> {foto ? 'Trocar foto' : 'Foto da página'}
          <input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              const b = await comprimir(f)
              setFoto(b)
              setPreview(URL.createObjectURL(b))
            } catch (err) { toast(err.message) }
          }} />
        </label>
        {preview && <img src={preview} alt="" style={{ width: '100%', borderRadius: 12, marginTop: 12 }} />}
      </div>
    </Sheet>
  )
}

// ---------- Editar uma sessão ----------
export function EditarSessao({ sessao: s, onClose }) {
  const { api, sessoes, recarregar, leituraPorId, toast } = useApp()
  const l = leituraPorId(s.leitura_id)
  const minAntes = String(Math.round(tempoSessao(s) / 60))
  const [min, setMin] = useState(minAntes)
  const [pi, setPi] = useState(s.pagina_inicial == null ? '' : String(s.pagina_inicial))
  const [pf, setPf] = useState(s.pagina_final == null ? '' : String(s.pagina_final))
  const [apagar, setApagar] = useState(false)
  const m = parseInt(min, 10)
  const ok = m >= 0 && (pf === '' || pi === '' || parseInt(pf, 10) >= parseInt(pi, 10))

  async function salvar() {
    try {
      const dur = min === minAntes ? tempoSessao(s) : m * 60 // sem mexer nos minutos, mantém os segundos
      const fim = new Date(new Date(s.inicio).getTime() + dur * 1000 + (s.pausa_total_seg || 0) * 1000)
      // corrigiu a página final da última sessão: a página do livro acompanha
      const ultima = sessoes.filter((x) => x.leitura_id === s.leitura_id && x.pagina_final != null)
        .sort((a, b) => b.inicio.localeCompare(a.inicio))[0]
      const acompanha = pf !== '' && ultima?.id === s.id && l?.pagina_atual === s.pagina_final
      await api.atualizarSessao(s.id, {
        duracao_seg: dur, fim: fim.toISOString(),
        pagina_inicial: pi === '' ? null : parseInt(pi, 10), pagina_final: pf === '' ? null : parseInt(pf, 10),
      })
      if (acompanha) {
        await api.atualizarLeitura(s.leitura_id, { pagina_atual: Math.min(l.paginas_total, parseInt(pf, 10)) })
      }
      await recarregar()
      onClose()
    } catch (e) { toast(e.message) }
  }

  return (
    <Sheet title="Sessão" onClose={onClose} right={salvarBtn(salvar, !ok)}>
      <p className="hint">{l?.livro.titulo} · {dataCurta(s.inicio)}{s.encerrada_auto ? ' · encerrada automaticamente' : ''}</p>
      <div className="section">
        <div className="group">
          <label className="row"><span className="grow">Duração (minutos)</span><input className="inline" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} /></label>
          <label className="row"><span className="grow">Página inicial</span><input className="inline" inputMode="numeric" value={pi} onChange={(e) => setPi(e.target.value.replace(/\D/g, ''))} /></label>
          <label className="row"><span className="grow">Página final</span><input className="inline" inputMode="numeric" value={pf} onChange={(e) => setPf(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
        <p className="footnote">Esqueceu o cronômetro ligado? Corrija a duração aqui.</p>
      </div>
      <div className="section">
        <div className="group"><button className="row danger" onClick={() => setApagar(true)}>Apagar sessão</button></div>
      </div>
      {apagar && (
        <Alert title="Apagar sessão?" message="O tempo desta sessão sai das suas estatísticas."
          actions={[
            { label: 'Cancelar', onClick: () => setApagar(false) },
            { label: 'Apagar', danger: true, bold: true, onClick: async () => { await api.apagarSessao(s.id); await recarregar(); onClose() } },
          ]} />
      )}
    </Sheet>
  )
}

// ---------- Concluir livro ----------
export function Concluir({ leitura: l, onClose }) {
  const { api, recarregar, ativaDe, encerrar, toast } = useApp()
  const [nota, setNota] = useState(0)
  async function salvar() {
    try {
      const ativa = ativaDe(l.id)
      if (ativa) await encerrar(ativa, { paginaFinal: l.paginas_total })
      await api.atualizarLeitura(l.id, { status: 'lido', concluido_em: new Date().toISOString(), pagina_atual: l.paginas_total, nota: nota || null })
      await recarregar()
      toast('Mais um livro lido!')
      onClose()
    } catch (e) { toast(e.message) }
  }
  return (
    <Sheet title="Livro concluído" onClose={onClose} right={salvarBtn(salvar, false, 'Concluir')}>
      <div className="center" style={{ padding: '8px 24px 0' }}>
        <div style={{ fontSize: 44 }}>📖</div>
        <h3 style={{ margin: '8px 0 4px' }}>{l.livro.titulo}</h3>
        <p className="muted" style={{ margin: '0 0 20px' }}>Que nota você dá para este livro?</p>
        <div className="stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className={n <= nota ? 'on' : ''} aria-label={`${n} estrelas`} onClick={() => setNota(n === nota ? 0 : n)}>★</button>
          ))}
        </div>
        <p className="footnote center mt12">A nota é opcional.</p>
      </div>
    </Sheet>
  )
}
