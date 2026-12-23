// Aba Descobrir: recomendações a partir da estante e categorias.
// Fonte: Open Library (gratuita, sem chave). Ela mostra o interesse dos leitores, não vendas.
import { CAMPOS_OL, deOpenLibrary, norm } from './books.js'

// `busca` vai para a Open Library; `assunto` reconhece o gênero nos assuntos de cada livro
export const GENEROS = [
  { id: 'brasileira', label: 'Literatura brasileira', busca: 'subject:("Brazilian literature" OR "Brazilian fiction" OR "Ficção brasileira" OR "Literatura brasileira")', assunto: /brazilian (fiction|literature)|(ficcao|literatura) brasileira/ },
  { id: 'romance', label: 'Romance', busca: 'subject:("Love stories" OR "Romance fiction" OR "Contemporary romance")', assunto: /love stor|\bromance/ },
  { id: 'suspense', label: 'Suspense e mistério', busca: 'subject:(thrillers OR suspense OR "Detective and mystery stories")', assunto: /thriller|suspense|mystery|detective/ },
  { id: 'fantasia', label: 'Fantasia', busca: 'subject:(fantasy OR "Fantasy fiction")', assunto: /fantasy|magic/ },
  { id: 'ficcao_cientifica', label: 'Ficção científica', busca: 'subject:"Science fiction"', assunto: /science fiction|dystopia/ },
  { id: 'terror', label: 'Terror', busca: 'subject:("Horror stories" OR "Horror fiction" OR "Horror tales")', assunto: /horror/ },
  { id: 'historico', label: 'Ficção histórica', busca: 'subject:"Historical fiction"', assunto: /historical fiction|fiction historical/ },
  { id: 'classicos', label: 'Clássicos', busca: 'subject:("Classic literature" OR classics)', assunto: /classic literature|^classics$/ },
  { id: 'biografia', label: 'Biografias', busca: 'subject:(biography OR autobiography OR memoir)', assunto: /biograph|memoir/ },
  { id: 'desenvolvimento', label: 'Desenvolvimento pessoal', busca: 'subject:("Self-help" OR "Self-actualization (Psychology)" OR "Success")', assunto: /self help|self actualization|^success$|habit/ },
  { id: 'negocios', label: 'Negócios e finanças', busca: 'subject:(business OR "Personal finance" OR economics)', assunto: /business|finance|economics|investment/ },
  { id: 'filosofia', label: 'Filosofia', busca: 'subject:philosophy', assunto: /philosophy/ },
  { id: 'historia', label: 'História', busca: 'subject:"World history"', assunto: /world history|civilization/ },
]

const POPULARES = 'readinglog'

export function categorias(ano = new Date().getFullYear()) {
  return [
    { id: 'em_alta', label: 'Em alta', busca: 'readinglog_count:[5 TO *]', ordem: 'trending', nota: 'O que os leitores da Open Library, no mundo todo, estão procurando agora. Não é uma lista de vendas.' },
    { id: 'recentes', label: 'Lançamentos', busca: `first_publish_year:[${ano - 1} TO ${ano}]`, ordem: POPULARES, nota: `Livros lançados em ${ano - 1} e ${ano} que mais leitores da Open Library colocaram na estante.` },
    ...GENEROS.map((g) => ({ ...g, ordem: POPULARES, nota: 'Os mais presentes nas estantes dos leitores da Open Library.' })),
  ]
}

// ---------- Perfil de leitura ----------
// quanto cada livro da estante pesa no gosto da pessoa
export function peso(leitura) {
  if (leitura.nota) return leitura.nota - 2 // 5 estrelas = 3; 1 estrela = -1
  return { lido: 1, lendo: 1.5, quero_ler: 1 }[leitura.status] || 0
}

const primeiroAutor = (livro) => (livro?.autores || '').split(',')[0].trim()
const tituloBase = (t) => norm((t || '').split(/[:(]/)[0]) || norm(t)

export function mesmoLivro(a, b) {
  if (tituloBase(a.titulo) !== tituloBase(b.titulo)) return false
  const x = norm(a.autores), y = norm(b.autores)
  if (!x || !y) return true
  const nomes = new Set(y.split(' ').filter((p) => p.length > 2))
  return x.split(' ').some((p) => nomes.has(p))
}

export function autoresPreferidos(leituras, max = 2) {
  const soma = new Map()
  for (const l of leituras) {
    const nome = primeiroAutor(l.livro)
    if (!nome) continue
    const at = soma.get(norm(nome)) || { nome, pontos: 0 }
    at.pontos += peso(l)
    soma.set(norm(nome), at)
  }
  return [...soma.values()].filter((a) => a.pontos > 0).sort((a, b) => b.pontos - a.pontos).slice(0, max).map((a) => a.nome)
}

// docs: resposta da Open Library com os assuntos dos livros da estante
export function generosPreferidos(leituras, docs, max = 2) {
  const pontos = new Map()
  for (const l of leituras) {
    const isbn = l.livro.isbn
    const doc = docs.find((d) => isbn && d.editions?.docs?.[0]?.isbn?.includes(isbn))
      || docs.find((d) => [d.title, d.editions?.docs?.[0]?.title].some((t) => t && mesmoLivro({ titulo: t, autores: (d.author_name || []).join(', ') }, l.livro)))
    if (!doc) continue
    const assuntos = (doc.subject || []).map(norm)
    for (const g of GENEROS) if (assuntos.some((s) => g.assunto.test(s))) pontos.set(g, (pontos.get(g) || 0) + peso(l))
  }
  return [...pontos].filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]).slice(0, max).map(([g]) => g)
}

export function filtrarNovos(livros, conhecidos) {
  const saida = []
  for (const b of livros) if (b.titulo && ![...conhecidos, ...saida].some((c) => mesmoLivro(b, c))) saida.push(b)
  return saida
}

// ---------- Open Library ----------
const frase = (s) => `"${s.replace(/["\\]/g, ' ').trim()}"`

export function buscaDaEstante(leituras) {
  return leituras.filter((l) => l.livro?.titulo).slice(0, 25).map(({ livro }) => {
    if (livro.isbn) return `isbn:${livro.isbn.replace(/[^0-9Xx]/g, '')}`
    const autor = primeiroAutor(livro)
    const titulo = `title:${frase(livro.titulo.split(':')[0])}`
    return autor ? `(${titulo} AND author_name:${frase(autor)})` : titulo
  }).join(' OR ')
}

const DIA = 24 * 3600 * 1000
const PREFIXO = 'orelha-descobrir:'

function lerCache(chave) {
  try {
    const c = JSON.parse(localStorage.getItem(PREFIXO + chave))
    return c && Date.now() - c.em < DIA ? c.docs : null
  } catch { return null }
}

function gravarCache(chave, docs) {
  try {
    // joga fora o que venceu, para não acumular no aparelho
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIXO) && !lerCache(k.slice(PREFIXO.length))) localStorage.removeItem(k)
    }
    localStorage.setItem(PREFIXO + chave, JSON.stringify({ em: Date.now(), docs }))
  } catch { /* sem espaço: segue sem guardar */ }
}

// A Open Library aceita 1 consulta por segundo: as consultas saem em fila, com intervalo
const INTERVALO = 1100
let fila = Promise.resolve()
function naFila(fn) {
  const r = fila.then(fn)
  fila = r.catch(() => {}).then(() => new Promise((ok) => setTimeout(ok, INTERVALO)))
  return r
}

async function consultar({ q, ordem, limite = 30, campos = CAMPOS_OL }) {
  const p = new URLSearchParams({ q, lang: 'por', limit: String(limite), fields: campos })
  if (ordem) p.set('sort', ordem)
  const chave = p.toString()
  const guardado = lerCache(chave)
  if (guardado) return guardado
  return naFila(async () => {
    // outra busca igual pode ter terminado enquanto esta esperava
    const pronto = lerCache(chave)
    if (pronto) return pronto
    const r = await fetch(`https://openlibrary.org/search.json?${p}`)
    if (!r.ok) throw new Error('openlibrary ' + r.status)
    const docs = (await r.json()).docs || []
    if (docs.length) gravarCache(chave, docs)
    return docs
  })
}

// Livros com edição em português; se houver poucos, completa com outros idiomas
async function buscarNovos({ busca, ordem }, conhecidos, minimo) {
  const pt = filtrarNovos((await consultar({ q: `${busca} AND language:por`, ordem })).map(deOpenLibrary), conhecidos)
  if (pt.length >= minimo) return pt
  const outros = await consultar({ q: busca, ordem }).catch((e) => { if (pt.length) return []; throw e })
  return [...pt, ...filtrarNovos(outros.map(deOpenLibrary), [...conhecidos, ...pt])]
}

export const buscarCategoria = (cat, conhecidos) => buscarNovos(cat, conhecidos, 6)

// Chama `aoAchar(secoes)` a cada seção pronta, para a tela ir se preenchendo
export async function recomendar(leituras, conhecidos, aoAchar) {
  const secoes = []
  const vistos = [...conhecidos]
  let falhas = 0
  const incluir = async (titulo, pedido, minimo) => {
    try {
      const livros = (await buscarNovos(pedido, vistos, minimo)).slice(0, 12)
      if (!livros.length) return
      vistos.push(...livros)
      secoes.push({ titulo, livros })
      aoAchar([...secoes])
    } catch { falhas++ }
  }

  for (const autor of autoresPreferidos(leituras)) {
    await incluir(`Mais de ${autor}`, { busca: `author_name:${frase(autor)}`, ordem: POPULARES }, 1)
  }
  // livros mal avaliados também entram, para descontar pontos do gênero
  const base = leituras.filter((l) => peso(l) !== 0)
  let generos = []
  if (base.length) {
    try {
      const campos = 'key,title,author_name,subject,editions,editions.key,editions.title,editions.isbn'
      generos = generosPreferidos(base, await consultar({ q: buscaDaEstante(base), limite: 40, campos }))
    } catch { falhas++ }
  }
  for (const g of generos) await incluir(`Porque você lê ${g.label.toLowerCase()}`, { busca: g.busca, ordem: POPULARES }, 6)

  if (!secoes.length && falhas) throw new Error('Não foi possível buscar recomendações agora. Tente de novo em alguns minutos.')
  return secoes
}
