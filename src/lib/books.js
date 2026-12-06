// Busca de livros: Google Books, com Open Library como reserva

function limparIsbn(s) {
  return (s || '').replace(/[^0-9Xx]/g, '')
}

export function pareceIsbn(q) {
  const d = limparIsbn(q)
  return d.length === 10 || d.length === 13
}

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
  }
}

function deOpenLibrary(doc) {
  const isbn = doc.isbn?.find((i) => i.length === 13) || doc.isbn?.[0] || null
  return {
    google_id: `ol:${doc.key}`,
    isbn,
    titulo: doc.title,
    autores: (doc.author_name || []).join(', ') || null,
    capa_url: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
    paginas_padrao: doc.number_of_pages_median || null,
  }
}

async function buscarGoogle(q) {
  const termo = pareceIsbn(q) ? `isbn:${limparIsbn(q)}` : q
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(termo)}&maxResults=20&printType=books`
  const r = await fetch(url)
  if (!r.ok) throw new Error('google ' + r.status)
  const j = await r.json()
  return (j.items || []).map(deGoogle).filter((b) => b.titulo)
}

async function buscarOpenLibrary(q) {
  const param = pareceIsbn(q) ? `isbn=${limparIsbn(q)}` : `q=${encodeURIComponent(q)}`
  const r = await fetch(`https://openlibrary.org/search.json?${param}&limit=20&fields=key,title,author_name,cover_i,isbn,number_of_pages_median`)
  if (!r.ok) throw new Error('openlibrary ' + r.status)
  const j = await r.json()
  return (j.docs || []).map(deOpenLibrary)
}

export async function buscarLivros(q) {
  q = q.trim()
  if (!q) return []
  try {
    const g = await buscarGoogle(q)
    if (g.length) return g
  } catch {
    /* tenta a reserva */
  }
  try {
    return await buscarOpenLibrary(q)
  } catch {
    throw new Error('Não foi possível buscar agora. Verifique a internet ou cadastre manualmente.')
  }
}
