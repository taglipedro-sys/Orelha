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
  if (a.obra && a.obra === b.obra) return true
  if (!a.titulo || !b.titulo) return false
  if (tituloBase(a.titulo) !== tituloBase(b.titulo)) return false
  const x = norm(a.autores), y = norm(b.autores)
  if (!x || !y) return true
  const nomes = new Set(y.split(' ').filter((p) => p.length > 2))
  return x.split(' ').some((p) => nomes.has(p))
}

// docs: resposta da Open Library para os livros da estante
function docDe(livro, docs) {
  return docs.find((d) => livro.isbn && d.editions?.docs?.[0]?.isbn?.includes(livro.isbn))
    || docs.find((d) => [d.title, d.editions?.docs?.[0]?.title].some((t) => t && mesmoLivro({ titulo: t, autores: (d.author_name || []).join(', ') }, livro)))
}

const maiores = (pontos, max) => [...pontos.values()].filter((x) => x.pontos > 0).sort((a, b) => b.pontos - a.pontos).slice(0, max)

// O código do autor na Open Library evita perder quem lá tem outra grafia (Dostoiévski, Достоевский)
export function autoresPreferidos(leituras, docs = [], max = 2) {
  const soma = new Map()
  for (const l of leituras) {
    const nome = primeiroAutor(l.livro)
    if (!nome) continue
    const at = soma.get(norm(nome)) || { nome, codigo: null, pontos: 0 }
    at.pontos += peso(l)
    at.codigo ||= docDe(l.livro, docs)?.author_key?.[0] || null
    soma.set(norm(nome), at)
  }
  return maiores(soma, max)
}

export function generosPreferidos(leituras, docs, max = 2) {
  const soma = new Map()
  for (const l of leituras) {
    const assuntos = (docDe(l.livro, docs)?.subject || []).map(norm)
    for (const genero of GENEROS) {
      if (!assuntos.some((s) => genero.assunto.test(s))) continue
      const at = soma.get(genero.id) || { genero, pontos: 0 }
      at.pontos += peso(l)
      soma.set(genero.id, at)
    }
  }
  return maiores(soma, max).map((x) => x.genero)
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

// Alguns autores vêm no alfabeto de origem: mostra o nome usado no Brasil
const NOMES = {
  Достоевский: 'Fiódor Dostoiévski', Толстой: 'Liev Tolstói', Чехов: 'Anton Tchékhov', Гоголь: 'Nikolai Gógol',
  Тургенев: 'Ivan Turguêniev', Пушкин: 'Aleksandr Púchkin', Булгаков: 'Mikhail Bulgákov', Горький: 'Maksim Górki',
  村上春樹: 'Haruki Murakami',
}
export function nomeLatino(nome) {
  const conhecido = Object.keys(NOMES).find((k) => nome.includes(k))
  // "孙武 (Sun Tzu)" vira "Sun Tzu"
  return conhecido ? NOMES[conhecido] : nome.match(/^[^\p{Script=Latin}]+\((\p{Script=Latin}[^)]*)\)$/u)?.[1] || nome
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
    const r = await fetch(`https://openlibrary.org/search.json?${p}`, { signal: AbortSignal.timeout(20000) })
    if (!r.ok) throw new Error('openlibrary ' + r.status)
    const docs = ((await r.json()).docs || []).map((d) => ({ ...d, author_name: d.author_name?.map(nomeLatino) }))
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

const CAMPOS_ESTANTE = 'key,title,author_name,author_key,subject,editions,editions.key,editions.title,editions.isbn'

async function consultarEstante(leituras) {
  const q = buscaDaEstante(leituras)
  return q ? consultar({ q, limite: 40, campos: CAMPOS_ESTANTE }) : []
}

// A mesma obra pode ter outro título ("1984" e "Mil novecentos e oitenta e quatro"): compara também pelo código
const obrasDe = (leituras, docs) => leituras.map((l) => docDe(l.livro, docs)?.key).filter(Boolean).map((obra) => ({ obra }))

export async function buscarCategoria(cat, leituras, conhecidos) {
  const docs = await consultarEstante(leituras).catch(() => [])
  return buscarNovos(cat, [...conhecidos, ...obrasDe(leituras, docs)], 6)
}

// Chama `aoAchar(secoes)` a cada seção pronta, para a tela ir se preenchendo
export async function recomendar(leituras, conhecidos, aoAchar) {
  const secoes = []
  let falhas = 0
  const docs = await consultarEstante(leituras).catch(() => { falhas++; return [] })
  const vistos = [...conhecidos, ...obrasDe(leituras, docs)]
  const incluir = async (titulo, pedido, minimo, extras = []) => {
    try {
      const livros = (await buscarNovos(pedido, [...vistos, ...extras], minimo)).slice(0, 12)
      if (!livros.length) return
      vistos.push(...livros)
      secoes.push({ titulo, livros })
      aoAchar([...secoes])
    } catch { falhas++ }
  }

  // dentro do mesmo autor, basta o título para saber que o livro já está na estante
  const titulos = conhecidos.map(({ titulo }) => ({ titulo }))
  for (const { nome, codigo } of autoresPreferidos(leituras, docs)) {
    await incluir(`Mais de ${nome}`, { busca: codigo ? `author_key:${codigo}` : `author_name:${frase(nome)}`, ordem: POPULARES }, 1, titulos)
  }
  for (const g of generosPreferidos(leituras, docs)) {
    await incluir(`Porque você lê ${g.label.toLowerCase()}`, { busca: g.busca, ordem: POPULARES }, 6)
  }

  if (!secoes.length && falhas) throw new Error('Não foi possível buscar recomendações agora. Tente de novo em alguns minutos.')
  return secoes
}
