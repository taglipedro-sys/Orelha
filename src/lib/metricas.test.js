import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, mock, test } from 'node:test'
import { chaveDia } from './calc.js'
import { limitesPeriodo, previsaoLivro, resumoPeriodo, semanasPorLivro, sequencias } from './metricas.js'

// Fuso e relógio fixos: 10/03/2026 é uma terça-feira
process.env.TZ = 'America/Sao_Paulo'
const fixarAgora = (d) => {
  mock.timers.reset()
  mock.timers.enable({ apis: ['Date'], now: new Date(d).getTime() })
}
beforeEach(() => fixarAgora('2026-03-10T15:00:00'))
afterEach(() => mock.timers.reset())

const sessao = (inicio, min, paginas = 0, extra = {}) => ({
  inicio: new Date(inicio).toISOString(), fim: new Date(new Date(inicio).getTime() + min * 60000).toISOString(),
  duracao_seg: min * 60, pagina_inicial: 0, pagina_final: paginas, tipo: 'cronometrada', leitura_id: 'a', ...extra,
})
const limites = (...a) => { const { inicio, fim } = limitesPeriodo(...a); return [chaveDia(inicio), chaveDia(fim)] }

describe('limitesPeriodo', () => {
  test('semana vai de domingo a sábado', () => {
    assert.deepEqual(limites('semana'), ['2026-03-08', '2026-03-15'])
    assert.deepEqual(limites('semana', 2), ['2026-02-22', '2026-03-01'])
  })
  test('mês e ano, passando pela virada do ano', () => {
    assert.deepEqual(limites('mes', 3), ['2025-12-01', '2026-01-01'])
    assert.deepEqual(limites('ano', 1), ['2025-01-01', '2026-01-01'])
  })
})

describe('resumoPeriodo', () => {
  test('soma tempo, páginas e livros só do período', () => {
    const r = resumoPeriodo(
      [sessao('2026-03-07T23:50:00', 60, 10), sessao('2026-03-08T00:00:00', 30, 12), sessao('2026-03-10T10:00:00', 15, 6), { ...sessao('2026-03-10T14:00:00', 5), fim: null }],
      [
        { status: 'lido', concluido_em: new Date('2026-03-09T10:00:00').toISOString() },
        { status: 'lido', concluido_em: new Date('2026-03-09T11:00:00').toISOString() }, // releitura conta de novo
        { status: 'lido', concluido_em: new Date('2026-03-07T10:00:00').toISOString() },
        { status: 'lendo', concluido_em: null },
      ], 'semana')
    assert.equal(r.seg, 45 * 60)
    assert.equal(r.paginas, 18)
    assert.equal(r.paginasPorDia, 6) // domingo, segunda e terça
    assert.equal(r.livros, 2)
    assert.deepEqual(r.barras.map((b) => b.seg / 60), [30, 0, 15, 0, 0, 0, 0])
    assert.deepEqual(r.barras.map((b) => b.futuro), [false, false, false, true, true, true, true])
  })
  test('média por dia começa na primeira leitura registrada', () => {
    assert.equal(resumoPeriodo([sessao('2026-03-09T10:00:00', 30, 20)], [], 'ano').paginasPorDia, 10)
  })
  test('no ano, uma barra por mês', () => {
    const r = resumoPeriodo([sessao('2026-01-31T23:00:00', 10), sessao('2026-02-01T00:00:00', 20)], [], 'ano')
    assert.deepEqual(r.barras.slice(0, 3).map((b) => b.seg / 60), [10, 20, 0])
    assert.equal(r.barras.length, 12)
  })
  test('compara com o período anterior até o mesmo dia; período passado compara inteiro', () => {
    const s = [sessao('2026-02-23T10:00:00', 5), sessao('2026-03-03T10:00:00', 20), sessao('2026-03-04T10:00:00', 40), sessao('2026-03-10T10:00:00', 10)]
    assert.equal(resumoPeriodo(s, [], 'semana').segAnterior, 20 * 60)
    assert.equal(resumoPeriodo(s, [], 'semana', 1).segAnterior, 5 * 60)
  })
  test('dia 31 compara com o mês anterior inteiro, sem passar dele', () => {
    fixarAgora('2026-03-31T12:00:00')
    assert.equal(resumoPeriodo([sessao('2026-02-28T10:00:00', 30), sessao('2026-03-01T10:00:00', 99)], [], 'mes').segAnterior, 30 * 60)
  })
  test('sem leituras não quebra nem compara', () => {
    const r = resumoPeriodo([], [], 'mes')
    assert.equal(r.seg, 0)
    assert.equal(r.paginasPorDia, 0)
    assert.equal(r.segAnterior, null)
  })
})

describe('sequencias', () => {
  test('sequência atual e recorde', () => {
    const dias = ['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02', '2026-03-09', '2026-03-10']
    assert.deepEqual(sequencias(dias.map((d) => sessao(`${d}T20:00:00`, 10))), { atual: 2, recorde: 4 })
  })
  test('dia com menos de 1 minuto não conta', () => {
    assert.deepEqual(sequencias([sessao('2026-03-09T20:00:00', 10), sessao('2026-03-10T10:00:00', 0.5)]), { atual: 1, recorde: 1 })
  })
  test('sem leituras é zero', () => assert.deepEqual(sequencias([]), { atual: 0, recorde: 0 }))
})

describe('previsaoLivro', () => {
  const livro = { id: 'a', paginas_total: 200, pagina_atual: 100 }
  test('usa páginas por dia, contando os dias sem leitura', () => {
    // 40 páginas em 4 dias (7 a 10 de março): 10 por dia, faltam 10 dias
    const p = previsaoLivro(livro, [sessao('2026-03-07T10:00:00', 20, 20), sessao('2026-03-10T10:00:00', 20, 20)])
    assert.equal(chaveDia(p.data), '2026-03-20')
    assert.equal(p.pagsHora, 60)
    assert.equal(p.segFaltam, 6000)
  })
  test('hoje sem leitura ainda não derruba o ritmo', () => {
    const p = previsaoLivro(livro, [sessao('2026-03-08T10:00:00', 20, 20), sessao('2026-03-09T10:00:00', 20, 20)])
    assert.equal(chaveDia(p.data), '2026-03-15')
  })
  test('sem data com um único dia lido ou só leitura antiga', () => {
    assert.equal(previsaoLivro(livro, [sessao('2026-03-10T10:00:00', 20, 20)]).data, null)
    assert.equal(previsaoLivro(livro, [sessao('2026-01-08T10:00:00', 20, 20), sessao('2026-01-09T10:00:00', 20, 20)]).data, null)
  })
  test('livro sem dados usa o ritmo dos outros, mas não a data', () => {
    const p = previsaoLivro({ ...livro, id: 'novo' }, [sessao('2026-03-09T10:00:00', 20, 20), sessao('2026-03-10T10:00:00', 20, 20)])
    assert.deepEqual([p.pagsHora, p.origem, p.data], [60, 'geral', null])
  })
  test('releitura aproveita o ritmo anterior, mas não a data', () => {
    const releitura = { ...livro, id: 'b', livro_id: 'x' }
    const s = [sessao('2026-03-09T10:00:00', 20, 20), sessao('2026-03-10T10:00:00', 20, 20)]
    const p = previsaoLivro(releitura, s, [{ ...livro, livro_id: 'x' }, releitura])
    assert.deepEqual([p.pagsHora, p.origem, p.data], [60, 'livro', null])
  })
  test('última página: nada falta', () => {
    const p = previsaoLivro({ ...livro, pagina_atual: 200 }, [sessao('2026-03-09T10:00:00', 20, 20), sessao('2026-03-10T10:00:00', 20, 20)])
    assert.deepEqual([p.faltam, p.segFaltam, p.data], [0, null, null])
  })
})

test('semanasPorLivro', () => {
  assert.equal(semanasPorLivro(2, 12), 4) // 297 dias, 10 livros
  assert.equal(semanasPorLivro(0, 100), null)
  assert.equal(semanasPorLivro(12, 12), null)
})
