import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, mock, test } from 'node:test'
import {
  chaveDia, estatisticas, formatarCronometro, formatarDuracao, inicioDoDia, mediaDoLivro, minutosHoje, paginasSessao,
  progresso, saudacao, segundosPorDia, segundosPorPagina, sequenciaDias, tempoSessao, totalSegundos,
} from './calc.js'

// Fuso e relógio fixos: o resultado não depende da máquina nem do dia em que os testes rodam
process.env.TZ = 'America/Sao_Paulo'
const fixarAgora = (d) => {
  mock.timers.reset()
  mock.timers.enable({ apis: ['Date'], now: new Date(d).getTime() })
}
beforeEach(() => fixarAgora('2026-03-10T15:00:00'))
afterEach(() => mock.timers.reset())

const iso = (local) => new Date(local).toISOString()

// Sessão ativa, no formato que vem do banco
const ativa = (inicio, extra = {}) => ({
  inicio: iso(inicio), fim: null, pausado_em: null, pausa_total_seg: 0, duracao_seg: null,
  pagina_inicial: 0, pagina_final: null, tipo: 'cronometrada', ...extra,
})
// Sessão encerrada, com duração em segundos e páginas lidas
const encerrada = (inicio, seg, paginas = 0, extra = {}) => ativa(inicio, {
  fim: new Date(new Date(inicio).getTime() + seg * 1000).toISOString(),
  duracao_seg: seg, pagina_final: paginas, ...extra,
})

describe('tempoSessao', () => {
  test('sessão encerrada usa a duração gravada', () => {
    assert.equal(tempoSessao(encerrada('2026-03-10T10:00:00', 3600, 0, { duracao_seg: 1500 })), 1500)
  })
  test('duração gravada igual a zero é respeitada', () => {
    assert.equal(tempoSessao(encerrada('2026-03-10T10:00:00', 3600, 0, { duracao_seg: 0 })), 0)
  })
  test('sem duração gravada, calcula pelo fim e desconta as pausas', () => {
    assert.equal(tempoSessao(encerrada('2026-03-10T10:00:00', 3600, 0, { duracao_seg: null, pausa_total_seg: 600 })), 3000)
  })
  test('sessão ativa conta até agora e desconta as pausas', () => {
    assert.equal(tempoSessao(ativa('2026-03-10T14:00:00', { pausa_total_seg: 300 })), 3300)
  })
  test('sessão pausada para de contar no momento da pausa', () => {
    assert.equal(tempoSessao(ativa('2026-03-10T14:00:00', { pausado_em: iso('2026-03-10T14:20:00'), pausa_total_seg: 60 })), 1140)
  })
  test('aceita o "agora" por parâmetro e descarta a fração de segundo', () => {
    const s = ativa('2026-03-10T14:00:00')
    assert.equal(tempoSessao(s, new Date(s.inicio).getTime() + 1999), 1)
  })
  test('nunca é negativo (relógio adiantado ou pausa maior que a sessão)', () => {
    assert.equal(tempoSessao(ativa('2026-03-10T15:05:00')), 0)
    assert.equal(tempoSessao(ativa('2026-03-10T14:59:00', { pausa_total_seg: 600 })), 0)
  })
  test('sessão que atravessa a meia-noite conta inteira', () => {
    assert.equal(tempoSessao(encerrada('2026-03-09T23:30:00', 3600, 0, { duracao_seg: null })), 3600)
  })
})

describe('totalSegundos', () => {
  test('soma só as sessões encerradas', () => {
    assert.equal(totalSegundos([encerrada('2026-03-09T10:00:00', 600), encerrada('2026-03-10T10:00:00', 30), ativa('2026-03-10T14:00:00')]), 630)
  })
  test('sem sessões é zero', () => assert.equal(totalSegundos([]), 0))
})

describe('paginasSessao', () => {
  test('diferença entre a página final e a inicial', () => {
    assert.equal(paginasSessao({ pagina_inicial: 10, pagina_final: 35 }), 25)
  })
  test('página inicial zero é válida', () => {
    assert.equal(paginasSessao({ pagina_inicial: 0, pagina_final: 5 }), 5)
  })
  test('sem página informada, ou voltando páginas, é zero', () => {
    assert.equal(paginasSessao({ pagina_inicial: 10, pagina_final: null }), 0)
    assert.equal(paginasSessao({ pagina_inicial: null, pagina_final: 10 }), 0)
    assert.equal(paginasSessao({ pagina_inicial: 35, pagina_final: 10 }), 0)
  })
})

describe('segundosPorPagina', () => {
  test('é ponderada pelas páginas, não a média das médias', () => {
    // 60 s/pág. em 10 páginas e 120 s/pág. em 30 páginas
    assert.equal(segundosPorPagina([encerrada('2026-03-09T10:00:00', 600, 10), encerrada('2026-03-10T10:00:00', 3600, 30)]), 105)
  })
  test('ignora estimadas, manuais e ativas', () => {
    assert.equal(segundosPorPagina([
      encerrada('2026-03-08T10:00:00', 600, 10),
      encerrada('2026-03-09T10:00:00', 9000, 10, { tipo: 'estimada' }),
      encerrada('2026-03-09T12:00:00', 9000, 10, { tipo: 'manual' }),
      ativa('2026-03-10T14:00:00', { pagina_final: 10 }),
    ]), 60)
  })
  test('ignora sessões sem páginas ou sem tempo', () => {
    assert.equal(segundosPorPagina([
      encerrada('2026-03-08T10:00:00', 600, 10), encerrada('2026-03-09T10:00:00', 3600, 0), encerrada('2026-03-10T10:00:00', 0, 50),
    ]), 60)
  })
  test('sem dados é null, sem dividir por zero', () => {
    assert.equal(segundosPorPagina([]), null)
    assert.equal(segundosPorPagina([encerrada('2026-03-10T10:00:00', 600, 0)]), null)
  })
})

describe('mediaDoLivro', () => {
  const doLivro = encerrada('2026-03-09T10:00:00', 600, 10)
  const outro = encerrada('2026-03-08T10:00:00', 3000, 10)
  test('usa só as sessões do livro quando há dados', () => {
    assert.deepEqual(mediaDoLivro([doLivro], [doLivro, outro]), { seg: 60, origem: 'livro' })
  })
  test('usa a média geral como reserva quando o livro não tem dados', () => {
    assert.deepEqual(mediaDoLivro([], [outro]), { seg: 300, origem: 'geral' })
    assert.deepEqual(mediaDoLivro([encerrada('2026-03-09T10:00:00', 600, 10, { tipo: 'manual' })], [outro]), { seg: 300, origem: 'geral' })
  })
  test('sem dado nenhum é null', () => {
    assert.equal(mediaDoLivro([]), null)
    assert.equal(mediaDoLivro([], []), null)
  })
})

describe('progresso', () => {
  test('é a fração lida, limitada a 1', () => {
    assert.equal(progresso({ pagina_atual: 50, paginas_total: 200 }), 0.25)
    assert.equal(progresso({ pagina_atual: 0, paginas_total: 200 }), 0)
    assert.equal(progresso({ pagina_atual: 250, paginas_total: 200 }), 1)
  })
  test('sem leitura ou sem total de páginas é zero', () => {
    assert.equal(progresso(null), 0)
    assert.equal(progresso({ pagina_atual: 5, paginas_total: 0 }), 0)
  })
})

describe('formatação', () => {
  test('formatarDuracao por extenso', () => {
    for (const [seg, texto] of [[-5, '0 s'], [0, '0 s'], [59, '59 s'], [59.6, '1 min'], [60, '1 min'], [3599, '59 min'], [3600, '1 h 0 min'], [5430, '1 h 30 min']]) {
      assert.equal(formatarDuracao(seg), texto, `${seg} s`)
    }
  })
  test('formatarDuracao curta', () => {
    for (const [seg, texto] of [[0, '0 min'], [60, '1 min'], [3600, '1h'], [3900, '1h05'], [5400, '1h30'], [90000, '25h']]) {
      assert.equal(formatarDuracao(seg, true), texto, `${seg} s`)
    }
  })
  test('formatarCronometro', () => {
    for (const [seg, texto] of [[0, '00:00'], [65, '01:05'], [3599, '59:59'], [3600, '1:00:00'], [36061, '10:01:01']]) {
      assert.equal(formatarCronometro(seg), texto, `${seg} s`)
    }
  })
  test('saudacao muda às 5h, 12h e 18h', () => {
    for (const [hora, texto] of [['04:59', 'Boa noite'], ['05:00', 'Bom dia'], ['11:59', 'Bom dia'], ['12:00', 'Boa tarde'], ['17:59', 'Boa tarde'], ['18:00', 'Boa noite']]) {
      assert.equal(saudacao(new Date(`2026-03-10T${hora}:00`)), texto, hora)
    }
  })
})

describe('dias', () => {
  test('chaveDia usa o dia local, não o UTC', () => {
    assert.equal(chaveDia('2026-03-11T01:30:00Z'), '2026-03-10') // 22h30 em São Paulo
    assert.equal(chaveDia('2026-03-11T03:00:00Z'), '2026-03-11') // meia-noite em São Paulo
  })
  test('inicioDoDia zera a hora sem alterar a data recebida', () => {
    const d = new Date('2026-03-10T15:42:10')
    assert.equal(inicioDoDia(d).getTime(), new Date('2026-03-10T00:00:00').getTime())
    assert.equal(d.getHours(), 15)
  })
  test('segundosPorDia soma por dia de início e ignora ativas', () => {
    assert.deepEqual(segundosPorDia([
      encerrada('2026-03-09T10:00:00', 600), encerrada('2026-03-09T20:00:00', 300),
      encerrada('2026-03-10T10:00:00', 60), ativa('2026-03-10T14:00:00'),
    ]), { '2026-03-09': 900, '2026-03-10': 60 })
  })
  test('sessão que atravessa a meia-noite fica toda no dia em que começou', () => {
    assert.deepEqual(segundosPorDia([encerrada('2026-03-09T23:30:00', 3600)]), { '2026-03-09': 3600 })
  })
})

describe('minutosHoje', () => {
  test('soma encerradas e ativas de hoje, com minutos completos', () => {
    assert.equal(minutosHoje([encerrada('2026-03-10T10:00:00', 90), encerrada('2026-03-09T10:00:00', 6000)], [ativa('2026-03-10T14:50:00')]), 11)
  })
  test('soma os segundos antes de arredondar', () => {
    assert.equal(minutosHoje([encerrada('2026-03-10T10:00:00', 30), encerrada('2026-03-10T11:00:00', 30)]), 1)
  })
  test('sessão ativa que começou ontem não conta hoje', () => {
    fixarAgora('2026-03-10T00:30:00')
    assert.equal(minutosHoje([], [ativa('2026-03-09T23:30:00')]), 0)
  })
  test('sem sessões é zero', () => assert.equal(minutosHoje([]), 0))
})

describe('sequenciaDias', () => {
  const em = (...dias) => dias.map((d) => encerrada(`${d}T10:00:00`, 600, 10))

  test('sem sessões é zero', () => assert.equal(sequenciaDias([]), 0))
  test('conta os dias seguidos até hoje', () => {
    assert.equal(sequenciaDias(em('2026-03-10', '2026-03-09', '2026-03-08')), 3)
  })
  test('sem leitura hoje, a sequência até ontem continua valendo', () => {
    assert.equal(sequenciaDias(em('2026-03-09', '2026-03-08')), 2)
  })
  test('última leitura anteontem zera a sequência', () => {
    assert.equal(sequenciaDias(em('2026-03-08', '2026-03-07')), 0)
  })
  test('para no primeiro dia sem leitura', () => {
    assert.equal(sequenciaDias(em('2026-03-10', '2026-03-09', '2026-03-07')), 2)
  })
  test('várias sessões no mesmo dia contam uma vez, em qualquer ordem', () => {
    assert.equal(sequenciaDias(em('2026-03-09', '2026-03-10', '2026-03-10')), 2)
  })
  test('sessão ativa ainda não conta', () => {
    assert.equal(sequenciaDias([ativa('2026-03-10T14:00:00')]), 0)
  })
  test('atravessa mês, ano e 29 de fevereiro', () => {
    fixarAgora('2026-01-01T12:00:00')
    assert.equal(sequenciaDias(em('2026-01-01', '2025-12-31', '2025-12-30')), 3)
    fixarAgora('2028-03-01T12:00:00')
    assert.equal(sequenciaDias(em('2028-03-01', '2028-02-29', '2028-02-28')), 3)
  })
  test('atravessa a entrada e a saída do horário de verão', () => {
    fixarAgora('2018-11-05T00:30:00') // em 04/11/2018 a meia-noite não existiu
    assert.equal(sequenciaDias(em('2018-11-05', '2018-11-04', '2018-11-03')), 3)
    fixarAgora('2018-02-18T23:30:00') // a última hora de 17/02/2018 se repetiu
    assert.equal(sequenciaDias(em('2018-02-18', '2018-02-17', '2018-02-16')), 3)
  })
  test('o dia precisa de pelo menos 1 minuto de leitura', () => {
    for (const [seg, dias] of [[0, 1], [59, 1], [60, 2]]) {
      assert.equal(sequenciaDias([encerrada('2026-03-10T10:00:00', seg), ...em('2026-03-09')]), dias, `${seg} s`)
    }
  })
  test('sessões curtas do mesmo dia somam para chegar a 1 minuto', () => {
    assert.equal(sequenciaDias([encerrada('2026-03-10T10:00:00', 30), encerrada('2026-03-10T11:00:00', 30)]), 1)
  })
  test('um dia com menos de 1 minuto interrompe a sequência', () => {
    assert.equal(sequenciaDias([encerrada('2026-03-09T10:00:00', 10), ...em('2026-03-10', '2026-03-08')]), 1)
  })
})

describe('estatisticas', () => {
  const sessoes = [
    encerrada('2026-03-01T00:00:00', 600, 10),
    encerrada('2026-02-28T23:59:59', 300, 5),
    encerrada('2025-12-31T23:30:00', 3600, 40), // termina em 2026, mas começou em 2025
    ativa('2026-03-10T14:00:00', { pagina_final: 99 }),
  ]
  const leituras = [
    { status: 'lido', concluido_em: iso('2026-03-05T12:00:00') },
    { status: 'lido', concluido_em: iso('2026-01-05T12:00:00') },
    { status: 'lido', concluido_em: iso('2025-03-05T12:00:00') },
    { status: 'lido', concluido_em: null },
    { status: 'lendo', concluido_em: iso('2026-03-05T12:00:00') },
  ]
  test('separa mês e ano atuais', () => {
    assert.deepEqual(estatisticas(sessoes, leituras), {
      livrosAno: 2, livrosMes: 1, segAno: 900, segMes: 600, paginasMes: 10, paginasAno: 15,
    })
  })
  test('aceita outro ano e mês (janeiro é 0)', () => {
    assert.deepEqual(estatisticas(sessoes, leituras, 2025, 11), {
      livrosAno: 1, livrosMes: 0, segAno: 3600, segMes: 3600, paginasMes: 40, paginasAno: 40,
    })
    assert.equal(estatisticas(sessoes, leituras, 2026, 0).livrosMes, 1)
  })
  test('sem dados é tudo zero', () => {
    assert.deepEqual(estatisticas([], []), { livrosAno: 0, livrosMes: 0, segAno: 0, segMes: 0, paginasMes: 0, paginasAno: 0 })
  })
})
