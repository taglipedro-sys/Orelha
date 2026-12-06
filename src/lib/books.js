// Busca de livros, priorizando edições em português.
// Fontes em paralelo: Google Books (só português + geral) e Open Library (edição em português).
import { GOOGLE_BOOKS_KEY } from '../config.js'

function limparIsbn(s) {
  return (s || '').replace(/[^0-9Xx]/g, '')
}

export function pareceIsbn(q) {
  const d = limparIsbn(q)
  return d.length === 10 || d.length === 13
}

const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

function deGoogle(item) {
  const v = item.volumeInfo || {}
  const ids = v.industryIdentifiers || []
  const isbn = (ids.find((i) => i.type === 'ISBN_13') || ids.find((i) => i.type === 'ISBN_10'))?.identifier
  let capa = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || null
  if (capa) capa = capa.replace('http://', 'https://').replace('&edge=curl', '')
  return {
    google_id: `g:${item.id}`,
    isbn: isbn || null,
    titulo: v.title + (v.subtitle ? `: ${v.subtitle}` : ''),
    autores: (v.authors || []).join(', ') || null,
    capa_url: capa,
    paginas_padrao: v.pageCount || null,
    editora: v.publisher || null,
    ano: v.publishedDate?.slice(0, 4) || null,
    pt: v.language === 'pt' || v.language === 'pt-BR',
  }
}

function deOpenLibrary(doc) {
  // com lang=por, `editions` traz a edição em português quando existe
  const ed = doc.editions?.docs?.[0]
  const pt = ed?.language?.includes('por') || false
  const cover = ed?.cover_i || doc.cover_i
  const isbn = ed?.isbn?.find((i) => i.length === 13) || ed?.isbn?.[0] || null
  return {
    google_id: `ol:${ed?.key || doc.key}`,
    isbn,
    titulo: (pt && ed?.title) || doc.title,
    autores: (doc.author_name || []).join(', ') || null,
    capa_url: cover ? `https://covers.openlibrary.org/b/id/${cover}-M.jpg` : null,
    paginas_padrao: ed?.number_of_pages || doc.number_of_pages_median || null,
    editora: ed?.publisher?.[0] || null,
    ano: ed?.publish_date?.[0]?.match(/\d{4}/)?.[0] || null,
    pt,
  }
}

async function google(q, soPortugues) {
  const termo = pareceIsbn(q) ? `isbn:${limparIsbn(q)}` : q
  const p = new URLSearchParams({ q: termo, maxResults: '20', printType: 'books' })
  if (soPortugues) p.set('langRestrict', 'pt')
  if (GOOGLE_BOOKS_KEY) p.set('key', GOOGLE_BOOKS_KEY)
  const r = await fetch(`https://www.googleapis.com/books/v1/volumes?${p}`)
  if (!r.ok) throw new Error('google ' + r.status)
  const j = await r.json()
  return (j.items || []).map(deGoogle).filter((b) => b.titulo)
}

async function openLibrary(q) {
  const campos = 'key,title,author_name,cover_i,number_of_pages_median,editions,editions.key,editions.title,editions.language,editions.cover_i,editions.isbn,editions.number_of_pages,editions.publisher,editions.publish_date'
  const busca = pareceIsbn(q) ? `isbn=${limparIsbn(q)}` : `q=${encodeURIComponent(q)}`
  const r = await fetch(`https://openlibrary.org/search.json?${busca}&lang=por&limit=20&fields=${campos}`)
  if (!r.ok) throw new Error('openlibrary ' + r.status)
  const j = await r.json()
  return (j.docs || []).map(deOpenLibrary)
}

// Devolve { livros, aviso }
export async function buscarLivros(q) {
  q = q.trim()
  if (!q) return { livros: [], aviso: null }
  const [gPt, gTodos, ol] = await Promise.allSettled([google(q, true), google(q, false), openLibrary(q)])
  const ok = (r) => (r.status === 'fulfilled' ? r.value : [])
  const googleFalhou = gPt.status === 'rejected' && gTodos.status === 'rejected'
  if (googleFalhou && ol.status === 'rejected') {
    throw new Error('Não foi possível buscar agora. Verifique a internet ou cadastre manualmente.')
  }

  // junta tudo, remove repetidos (mesmo título + autor), português primeiro
  const vistos = new Set()
  const todos = []
  for (const b of [...ok(gPt), ...ok(gTodos), ...ok(ol)]) {
    const k = `${norm(b.titulo)}|${norm(b.autores).split(' ')[0] || ''}|${b.paginas_padrao || ''}`
    if (vistos.has(k)) continue
    vistos.add(k)
    todos.push(b)
  }
  const livros = [...todos.filter((b) => b.pt), ...todos.filter((b) => !b.pt)].slice(0, 30)
  return {
    livros,
    aviso: googleFalhou ? 'A busca do Google Livros não respondeu agora; mostrando resultados de outra base, com menos edições brasileiras.' : null,
  }
}
