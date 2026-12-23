// Regras de negócio puras (sem acesso a banco)

export const CHECK_INTERVALO_SEG = 60 * 60 // pergunta "ainda está lendo?" a cada 1h
export const CHECK_RESPOSTA_SEG = 60 // 1 minuto pra responder
export const MIN_DIA_SEG = 60 // leitura mínima para o dia entrar na sequência

const t = (d) => (d ? new Date(d).getTime() : null)

// Tempo de leitura (segundos) de uma sessão, ativa ou encerrada
export function tempoSessao(s, agora = Date.now()) {
  if (s.fim && s.duracao_seg != null) return s.duracao_seg
  const fimRef = t(s.fim) ?? t(s.pausado_em) ?? agora
  const seg = Math.floor((fimRef - t(s.inicio)) / 1000) - (s.pausa_total_seg || 0)
  return Math.max(0, seg)
}

export function paginasSessao(s) {
  if (s.pagina_final == null || s.pagina_inicial == null) return 0
  return Math.max(0, s.pagina_final - s.pagina_inicial)
}

// Sessões do livro somando todas as leituras dele (a releitura aproveita o ritmo da leitura anterior)
export function sessoesDoLivro(leitura, leituras, sessoes) {
  const ids = new Set(leituras.filter((l) => l.livro_id === leitura.livro_id).map((l) => l.id))
  return sessoes.filter((s) => ids.has(s.leitura_id))
}

// Média de segundos por página — só sessões cronometradas (estimativas não contaminam).
// Sessão sem página informada: o tempo dela fica guardado e entra junto com a próxima
// que tiver páginas, porque é nela que as páginas lidas antes aparecem.
export function segundosPorPagina(sessoes) {
  let seg = 0
  let pags = 0
  const guardado = {}
  const emOrdem = sessoes.filter((s) => s.fim).sort((a, b) => t(a.inicio) - t(b.inicio))
  for (const s of emOrdem) {
    const p = paginasSessao(s)
    const d = tempoSessao(s)
    if (s.tipo !== 'cronometrada') {
      if (p > 0) guardado[s.leitura_id] = 0
    } else if (p === 0) {
      guardado[s.leitura_id] = (guardado[s.leitura_id] || 0) + d
    } else if (d > 0) {
      seg += d + (guardado[s.leitura_id] || 0)
      pags += p
      guardado[s.leitura_id] = 0
    }
  }
  return pags > 0 ? seg / pags : null
}

// Média individual do livro (só sessões cronometradas deste livro).
// Só quando o livro ainda não tem nenhum dado, usa a média dos outros livros como reserva.
export function mediaDoLivro(sessoesDoLivro, todasSessoes = []) {
  const seg = segundosPorPagina(sessoesDoLivro)
  if (seg) return { seg, origem: 'livro' }
  const geral = segundosPorPagina(todasSessoes)
  return geral ? { seg: geral, origem: 'geral' } : null
}

export function totalSegundos(sessoes) {
  return sessoes.filter((s) => s.fim).reduce((a, s) => a + tempoSessao(s), 0)
}

export function progresso(leitura) {
  if (!leitura?.paginas_total) return 0
  return Math.min(1, leitura.pagina_atual / leitura.paginas_total)
}

export function formatarDuracao(seg, curto = false) {
  seg = Math.max(0, Math.round(seg))
  const h = Math.floor(seg / 3600)
  const m = Math.floor((seg % 3600) / 60)
  if (curto) {
    if (h > 0) return `${h}h${m > 0 ? String(m).padStart(2, '0') : ''}`
    return `${m} min`
  }
  if (h > 0) return `${h} h ${m} min`
  if (m > 0) return `${m} min`
  return `${seg} s`
}

export function formatarCronometro(seg) {
  const h = Math.floor(seg / 3600)
  const m = Math.floor((seg % 3600) / 60)
  const s = seg % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export function inicioDoDia(d = new Date()) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function chaveDia(d) {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

// Soma segundos por dia (data de início da sessão)
export function segundosPorDia(sessoes) {
  const mapa = {}
  for (const s of sessoes) {
    if (!s.fim) continue
    const k = chaveDia(s.inicio)
    mapa[k] = (mapa[k] || 0) + tempoSessao(s)
  }
  return mapa
}

export function minutosHoje(sessoes, ativas = []) {
  const hoje = chaveDia(new Date())
  let seg = segundosPorDia(sessoes)[hoje] || 0
  for (const a of ativas) if (chaveDia(a.inicio) === hoje) seg += tempoSessao(a)
  return Math.floor(seg / 60)
}

// Dias seguidos com pelo menos 1 minuto de leitura no total do dia (hoje ou ontem contam como "em dia")
export function sequenciaDias(sessoes) {
  const porDia = segundosPorDia(sessoes)
  const dias = new Set(Object.keys(porDia).filter((k) => porDia[k] >= MIN_DIA_SEG))
  let d = new Date()
  if (!dias.has(chaveDia(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (dias.has(chaveDia(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export function estatisticas(sessoes, leituras, ano = new Date().getFullYear(), mes = new Date().getMonth()) {
  const doAno = sessoes.filter((s) => s.fim && new Date(s.inicio).getFullYear() === ano)
  const doMes = doAno.filter((s) => new Date(s.inicio).getMonth() === mes)
  const livrosAno = leituras.filter((l) => l.status === 'lido' && l.concluido_em && new Date(l.concluido_em).getFullYear() === ano)
  const livrosMes = livrosAno.filter((l) => new Date(l.concluido_em).getMonth() === mes)
  return {
    livrosAno: livrosAno.length,
    livrosMes: livrosMes.length,
    segAno: totalSegundos(doAno),
    segMes: totalSegundos(doMes),
    paginasMes: doMes.reduce((a, s) => a + paginasSessao(s), 0),
    paginasAno: doAno.reduce((a, s) => a + paginasSessao(s), 0),
  }
}

export function saudacao(d = new Date()) {
  const h = d.getHours()
  if (h < 5) return 'Boa noite'
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}
