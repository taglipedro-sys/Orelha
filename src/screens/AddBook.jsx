import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store.jsx'
import { Cover, Icon, Segmented, Sheet } from '../ui.jsx'
import { buscarLivros } from '../lib/books.js'

// Folha para adicionar um livro: busca → confirmar edição (páginas, formato, status)
export default function AddBook({ onClose, onAdicionado }) {
  const [etapa, setEtapa] = useState('busca') // busca | scanner | manual | confirmar
  const [q, setQ] = useState('')
  const [resultados, setResultados] = useState(null)
  const [buscando, setBuscando] = useState(false)
  const [erroBusca, setErroBusca] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [escolhido, setEscolhido] = useState(null)

  async function buscar(termo = q) {
    if (!termo.trim()) return
    setBuscando(true)
    setErroBusca(null)
    try {
      const r = await buscarLivros(termo)
      setResultados(r.livros)
      setAviso(r.aviso)
    } catch (e) {
      setErroBusca(e.message)
      setResultados([])
    } finally {
      setBuscando(false)
    }
  }

  if (etapa === 'confirmar') return <Confirmar livro={escolhido} voltar={() => setEtapa('busca')} onClose={onClose} onAdicionado={onAdicionado} />
  if (etapa === 'manual') return <Manual voltar={() => setEtapa('busca')} onClose={onClose} continuar={(l) => { setEscolhido(l); setEtapa('confirmar') }} />
  if (etapa === 'scanner') {
    return (
      <Scanner onClose={() => setEtapa('busca')} onIsbn={(isbn) => { setQ(isbn); setEtapa('busca'); buscar(isbn) }} />
    )
  }

  return (
    <Sheet title="Adicionar livro" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); buscar() }} style={{ display: 'flex', alignItems: 'center', gap: 8, paddingRight: 16 }}>
        <div className="search" style={{ flex: 1, marginRight: 0 }}>
          <Icon.search />
          <input autoFocus enterKeyHint="search" placeholder="Título, autor ou ISBN" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" className="icon-btn" style={{ width: 38, height: 38, borderRadius: 10 }} aria-label="Ler código de barras" onClick={() => setEtapa('scanner')}>
          <Icon.barcode style={{ width: 22, height: 22, color: 'var(--accent)' }} />
        </button>
      </form>

      {buscando && <div className="spinner" />}
      {erroBusca && <div className="pad"><div className="msg err">{erroBusca}</div></div>}
      {aviso && !buscando && <p className="footnote" style={{ margin: '10px 20px 0' }}>{aviso}</p>}

      {resultados && !buscando && (
        <div className="section" style={{ marginTop: 16 }}>
          {resultados.length === 0 && !erroBusca && <p className="center muted">Nenhum livro encontrado.</p>}
          {resultados.length > 0 && (
            <div className="group">
              {resultados.map((b) => (
                <button key={b.google_id} className="row with-cover" onClick={() => { setEscolhido(b); setEtapa('confirmar') }}>
                  <Cover livro={b} w={44} />
                  <div className="grow">
                    <div className="title" style={{ whiteSpace: 'normal' }}>{b.titulo}</div>
                    <div className="meta">{b.autores}</div>
                    <div className="meta">{[b.editora, b.ano, b.paginas_padrao && `${b.paginas_padrao} págs.`, !b.pt && 'outro idioma'].filter(Boolean).join(' · ')}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="section">
        <button className="btn plain" onClick={() => setEtapa('manual')}>Não encontrou? Cadastrar manualmente</button>
      </div>
    </Sheet>
  )
}

function Manual({ voltar, onClose, continuar }) {
  const [titulo, setTitulo] = useState('')
  const [autores, setAutores] = useState('')
  const [capa, setCapa] = useState(null)
  return (
    <Sheet title="Cadastro manual" onClose={onClose} left={<button className="nav-btn" onClick={voltar}><Icon.back style={{ width: 20, height: 20 }} />Voltar</button>}
      right={<button className="nav-btn right" style={{ fontWeight: 600 }} disabled={!titulo.trim()}
        onClick={() => continuar({ titulo: titulo.trim(), autores: autores.trim() || null, capa_url: capa, google_id: null, isbn: null, paginas_padrao: null })}>Seguir</button>}>
      <div className="pad">
        <input className="field" placeholder="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} autoFocus />
        <input className="field" placeholder="Autor(a)" value={autores} onChange={(e) => setAutores(e.target.value)} />
        <label className="btn tinted mt16">
          <Icon.camera /> {capa ? 'Trocar foto da capa' : 'Foto da capa (opcional)'}
          <input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => {
            const f = e.target.files?.[0]
            if (f) setCapa(await miniatura(f, 360))
          }} />
        </label>
        {capa && <div className="center mt16" style={{ display: 'flex', justifyContent: 'center' }}><Cover livro={{ capa_url: capa, titulo }} w={90} /></div>}
      </div>
    </Sheet>
  )
}

// Capa manual guardada como imagem pequena (data URL) para não ocupar o storage
function miniatura(arquivo, largura) {
  return new Promise((res) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      const esc = Math.min(1, largura / img.width)
      c.width = img.width * esc
      c.height = img.height * esc
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      res(c.toDataURL('image/jpeg', 0.7))
    }
    img.src = URL.createObjectURL(arquivo)
  })
}

function Confirmar({ livro, voltar, onClose, onAdicionado }) {
  const { api, recarregar, toast } = useApp()
  const [paginas, setPaginas] = useState(livro.paginas_padrao ? String(livro.paginas_padrao) : '')
  const [formato, setFormato] = useState('fisico')
  const [status, setStatus] = useState('lendo')
  const [paginaAtual, setPaginaAtual] = useState('')
  const [salvando, setSalvando] = useState(false)
  const n = parseInt(paginas, 10)
  const pa = parseInt(paginaAtual, 10) || 0
  const valido = n > 0 && pa <= n

  async function salvar() {
    setSalvando(true)
    try {
      const { google_id, isbn, titulo, autores, capa_url } = livro
      const b = await api.garantirLivro({ google_id, isbn, titulo, autores, capa_url, paginas_padrao: livro.paginas_padrao || n })
      const l = await api.criarLeitura({
        livro_id: b.id, paginas_total: n, formato, status,
        pagina_atual: status === 'lendo' ? pa : 0,
        iniciado_em: status === 'lendo' ? new Date().toISOString() : null,
      })
      await recarregar()
      toast('Livro adicionado')
      onAdicionado?.(l)
    } catch (e) {
      toast(e.message)
      setSalvando(false)
    }
  }

  return (
    <Sheet title="Sua edição" onClose={onClose} left={<button className="nav-btn" onClick={voltar}><Icon.back style={{ width: 20, height: 20 }} />Voltar</button>}
      right={<button className="nav-btn right" style={{ fontWeight: 600 }} disabled={!valido || salvando} onClick={salvar}>Adicionar</button>}>
      <div className="book-head" style={{ paddingTop: 0 }}>
        <Cover livro={livro} w={90} />
        <h1 style={{ fontSize: 20 }}>{livro.titulo}</h1>
        <div className="author">{livro.autores}</div>
      </div>
      <div className="section">
        <div className="group">
          <label className="row">
            <span className="grow">Páginas da sua edição</span>
            <input className="inline" inputMode="numeric" placeholder="ex.: 320" value={paginas} onChange={(e) => setPaginas(e.target.value.replace(/\D/g, ''))} aria-label="Páginas da sua edição" />
          </label>
          {status === 'lendo' && (
            <label className="row">
              <span className="grow">Já estou na página</span>
              <input className="inline" inputMode="numeric" placeholder="0" value={paginaAtual} onChange={(e) => setPaginaAtual(e.target.value.replace(/\D/g, ''))} aria-label="Página atual" />
            </label>
          )}
        </div>
        <p className="footnote">Cada edição tem um número de páginas diferente. Confira no seu livro.</p>
      </div>
      <div className="section">
        <p className="footnote" style={{ margin: '0 4px 6px' }}>FORMATO</p>
        <Segmented options={[{ value: 'fisico', label: 'Livro físico' }, { value: 'ebook', label: 'E-book' }]} value={formato} onChange={setFormato} />
      </div>
      <div className="section">
        <p className="footnote" style={{ margin: '0 4px 6px' }}>ONDE COLOCAR</p>
        <Segmented options={[{ value: 'lendo', label: 'Lendo' }, { value: 'quero_ler', label: 'Quero ler' }]} value={status} onChange={setStatus} />
      </div>
    </Sheet>
  )
}

function Scanner({ onClose, onIsbn }) {
  const video = useRef(null)
  const [erro, setErro] = useState(null)
  useEffect(() => {
    let controles
    let parado = false
    ;(async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        const leitor = new BrowserMultiFormatReader()
        controles = await leitor.decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current, (res) => {
          if (res && !parado) {
            const t = res.getText().replace(/\D/g, '')
            if (t.length === 13 || t.length === 10) {
              parado = true
              controles?.stop()
              onIsbn(t)
            }
          }
        })
      } catch {
        setErro('Não foi possível abrir a câmera. Permita o acesso à câmera ou digite o ISBN.')
      }
    })()
    return () => { parado = true; controles?.stop() }
  }, [onIsbn])
  return (
    <Sheet title="Código de barras" onClose={onClose} left={<button className="nav-btn" onClick={onClose}><Icon.back style={{ width: 20, height: 20 }} />Voltar</button>}>
      <div className="pad">
        {erro ? <div className="msg err">{erro}</div> : <video ref={video} className="scan" playsInline muted />}
        <p className="hint mt12">Aponte a câmera para o código de barras na contracapa do livro.</p>
      </div>
    </Sheet>
  )
}
