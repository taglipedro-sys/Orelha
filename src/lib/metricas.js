// Contas da tela de Estatísticas: períodos, sequência de dias e previsão de término (sem acesso a banco)
import { chaveDia, inicioDoDia, mediaDoLivro, paginasSessao, segundosPorDia, sequenciaDias, sessoesDoLivro, totalSegundos } from './calc.js'

const MIN_DIA_SEG = 60 // o dia só entra na sequência com pelo menos 1 minuto lido
const JANELA_DIAS = 14 // a previsão de término usa o ritmo dos últimos 14 dias

const somarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
// diferença em dias de calendário (o arredondamento absorve o horário de verão)
const diasEntre = (a, b) => Math.round((inicioDoDia(b) - inicioDoDia(a)) / 86400000)
const paginas = (sessoes) => sessoes.reduce((a, s) => a + paginasSessao(s), 0)
const entre = (data, inicio, fim) => { const x = new Date(data); return x >= inicio && x < fim }

// ---------- Períodos: 'semana' (domingo a sábado), 'mes' ou 'ano' ----------
function mover(d, tipo, n) {
  if (tipo === 'semana') return somarDias(d, 7 * n)
  if (tipo === 'mes') return new Date(d.getFullYear(), d.getMonth() + n, d.getDate())
  return new Date(d.getFullYear() + n, d.getMonth(), d.getDate())
}

// recuo 0 = período atual, 1 = o anterior, e assim por diante. O fim não faz parte do período.
export function limitesPeriodo(tipo, recuo = 0, hoje = new Date()) {
  let inicio
  if (tipo === 'semana') inicio = somarDias(hoje, -hoje.getDay())
  else if (tipo === 'mes') inicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
  else inicio = new Date(hoje.getFullYear(), 0, 1)
  inicio = mover(inicio, tipo, -recuo)
  return { inicio, fim: mover(inicio, tipo, 1) }
}

function primeiroDia(sessoes) {
  let menor = null
  for (const s of sessoes) if (s.fim && (!menor || new Date(s.inicio) < menor)) menor = new Date(s.inicio)
  return menor && inicioDoDia(menor)
}

export function resumoPeriodo(sessoes, leituras, tipo, recuo = 0, hoje = new Date()) {
  const { inicio, fim } = limitesPeriodo(tipo, recuo, hoje)
  const amanha = somarDias(hoje, 1)
  const encerradas = sessoes.filter((s) => s.fim)
  const doPeriodo = encerradas.filter((s) => entre(s.inicio, inicio, fim))
  const primeiro = primeiroDia(encerradas)

  // uma barra por dia; no ano, uma por mês
  const barras = []
  for (let d = inicio; d < fim;) {
    const prox = tipo === 'ano' ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : somarDias(d, 1)
    const de = d
    const lista = doPeriodo.filter((s) => entre(s.inicio, de, prox))
    barras.push({ data: d, seg: totalSegundos(lista), paginas: paginas(lista), futuro: d >= amanha })
    d = prox
  }

  // média por dia: só dias que já passaram, a partir da primeira leitura registrada no app
  const de = primeiro && primeiro > inicio ? primeiro : inicio
  const ate = amanha < fim ? amanha : fim
  const dias = diasEntre(de, ate)
  const pags = paginas(doPeriodo)

  // período em andamento é comparado com o anterior até o mesmo ponto, e não com ele inteiro
  const ant = limitesPeriodo(tipo, recuo + 1, hoje)
  const mesmoPonto = mover(amanha, tipo, -1)
  const fimAnt = recuo === 0 && mesmoPonto < ant.fim ? mesmoPonto : ant.fim
  const temAnterior = !!primeiro && primeiro < ant.fim

  return {
    inicio, fim, barras,
    seg: totalSegundos(doPeriodo),
    paginas: pags,
    paginasPorDia: dias > 0 ? pags / dias : 0,
    livros: leituras.filter((l) => l.status === 'lido' && l.concluido_em && entre(l.concluido_em, inicio, fim)).length,
    segAnterior: temAnterior ? totalSegundos(encerradas.filter((s) => entre(s.inicio, ant.inicio, fimAnt))) : null,
    temAnterior,
  }
}

// ---------- Sequência de dias: a atual e a maior de todas ----------
export function sequencias(sessoes) {
  const porDia = segundosPorDia(sessoes)
  const vale = (k) => porDia[k] >= MIN_DIA_SEG
  let recorde = 0
  let n = 0
  let anterior = null
  for (const k of Object.keys(porDia).filter(vale).sort()) {
    const d = new Date(`${k}T00:00`)
    n = anterior && diasEntre(anterior, d) === 1 ? n + 1 : 1
    recorde = Math.max(recorde, n)
    anterior = d
  }
  return { atual: sequenciaDias(sessoes.filter((s) => vale(chaveDia(s.inicio)))), recorde }
}

// ---------- Ritmo e previsão de término de um livro ----------
// O ritmo aproveita leituras anteriores do mesmo livro; a data usa só a leitura atual.
export function previsaoLivro(leitura, sessoes, leituras = [leitura], hoje = new Date()) {
  const doLivro = sessoes.filter((s) => s.leitura_id === leitura.id && s.fim)
  const media = mediaDoLivro(sessoesDoLivro(leitura, leituras, sessoes), sessoes)
  const faltam = Math.max(0, leitura.paginas_total - leitura.pagina_atual)
  const r = {
    faltam,
    pagsHora: media ? Math.round(3600 / media.seg) : null,
    origem: media?.origem ?? null,
    segFaltam: media && faltam ? media.seg * faltam : null,
    data: null,
  }

  // a data depende de quantas páginas deste livro são lidas por dia, contando os dias sem leitura
  const inicioJanela = somarDias(hoje, 1 - JANELA_DIAS)
  const recentes = doLivro.filter((s) => paginasSessao(s) > 0 && entre(s.inicio, inicioJanela, somarDias(hoje, 1)))
  const diasLidos = new Set(recentes.map((s) => chaveDia(s.inicio)))
  if (!faltam || diasLidos.size < 2) return r
  const comeco = primeiroDia(doLivro)
  const de = comeco > inicioJanela ? comeco : inicioJanela
  // hoje só entra na conta se já houve leitura hoje
  const dias = diasEntre(de, hoje) + (diasLidos.has(chaveDia(hoje)) ? 1 : 0)
  r.data = somarDias(hoje, Math.ceil(faltam / (paginas(recentes) / dias)))
  return r
}

// ---------- Meta anual ----------
// Quantas semanas há, em média, para cada livro que falta (null quando não faz sentido mostrar)
export function semanasPorLivro(feitos, meta, hoje = new Date()) {
  const faltam = meta - feitos
  if (faltam <= 0) return null
  return Math.floor(diasEntre(hoje, new Date(hoje.getFullYear() + 1, 0, 1)) / 7 / faltam) || null
}
