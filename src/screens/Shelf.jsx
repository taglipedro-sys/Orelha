import { useState } from 'react'
import { useApp } from '../store.jsx'
import { Cover, Icon, Screen, Segmented } from '../ui.jsx'
import { progresso } from '../lib/calc.js'

const ABAS = [
  { value: 'lendo', label: 'Lendo' },
  { value: 'quero_ler', label: 'Quero ler' },
  { value: 'lido', label: 'Lidos' },
  { value: 'pausado', label: 'Pausados' },
]

export default function Shelf({ abrirLivro, adicionarLivro }) {
  const { leituras, carregado } = useApp()
  const [aba, setAba] = useState('lendo')
  const lista = leituras.filter((l) => l.status === aba)
  if (aba === 'lido') lista.sort((a, b) => (b.concluido_em || '').localeCompare(a.concluido_em || ''))

  function meta(l) {
    if (aba === 'lido') {
      const d = l.concluido_em ? new Date(l.concluido_em).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }) : ''
      return `${l.nota ? '★'.repeat(l.nota) + ' · ' : ''}${d}`
    }
    if (aba === 'quero_ler') return `${l.paginas_total} páginas`
    return `${Math.round(progresso(l) * 100)}% · pág. ${l.pagina_atual} de ${l.paginas_total}`
  }

  return (
    <Screen title="Estante" right={<button className="nav-btn right" aria-label="Adicionar livro" onClick={adicionarLivro}><Icon.plus style={{ width: 24, height: 24 }} /></button>}>
      <Segmented options={ABAS} value={aba} onChange={setAba} />
      {!carregado ? <div className="spinner" /> : lista.length === 0 ? (
        <div className="empty">
          <p>{{ lendo: 'Nenhum livro em andamento.', quero_ler: 'Sua lista de leituras futuras está vazia.', lido: 'Os livros que você terminar aparecem aqui.', pausado: 'Nenhum livro pausado.' }[aba]}</p>
          {aba !== 'lido' && aba !== 'pausado' && <button className="btn tinted" onClick={adicionarLivro}><Icon.plus /> Adicionar livro</button>}
        </div>
      ) : (
        <div className="section" style={{ marginTop: 16 }}>
          <div className="group">
            {lista.map((l) => (
              <button key={l.id} className="row with-cover" onClick={() => abrirLivro(l.id)}>
                <Cover livro={l.livro} w={48} />
                <div className="grow">
                  <div className="title">{l.livro.titulo}</div>
                  <div className="meta">{l.livro.autores}</div>
                  <div className="meta">{meta(l)}</div>
                </div>
                <Icon.chev className="chev" />
              </button>
            ))}
          </div>
        </div>
      )}
    </Screen>
  )
}
