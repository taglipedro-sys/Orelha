import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mediaDoLivro, segundosPorPagina, sessoesDoLivro } from './calc.js'

const sessao = (leitura_id, inicio, seg, de, ate, tipo = 'cronometrada') => ({
  leitura_id, tipo, inicio, fim: inicio, duracao_seg: seg, pagina_inicial: de, pagina_final: ate,
})

test('o tempo de uma sessão sem página entra junto com a próxima que tiver páginas', () => {
  // mais recente primeiro, como o app carrega: 60 min sem página e depois 30 min até a página 160
  const s = [sessao('a', '2026-12-11T10:00:00Z', 1800, 100, 160), sessao('a', '2026-12-10T10:00:00Z', 3600, 100, 100)]
  assert.equal(segundosPorPagina(s), 90)
})

test('sem sessão seguinte com páginas, o tempo guardado não muda a média', () => {
  const s = [sessao('a', '2026-12-10T10:00:00Z', 600, 0, 10), sessao('a', '2026-12-11T10:00:00Z', 3600, 10, 10)]
  assert.equal(segundosPorPagina(s), 60)
})

test('páginas lançadas sem cronômetro zeram o tempo guardado', () => {
  const s = [
    sessao('a', '2026-12-10T10:00:00Z', 3600, 0, 0),
    sessao('a', '2026-12-11T10:00:00Z', 1200, 0, 20, 'estimada'),
    sessao('a', '2026-12-12T10:00:00Z', 600, 20, 30),
  ]
  assert.equal(segundosPorPagina(s), 60)
})

test('o tempo guardado de um livro não passa para outro', () => {
  const s = [sessao('a', '2026-12-10T10:00:00Z', 3600, 0, 0), sessao('b', '2026-12-11T10:00:00Z', 600, 0, 10)]
  assert.equal(segundosPorPagina(s), 60)
})

test('a releitura usa o ritmo da leitura anterior do mesmo livro', () => {
  const leituras = [{ id: 'a', livro_id: 'x' }, { id: 'b', livro_id: 'x' }, { id: 'c', livro_id: 'y' }]
  const s = [sessao('a', '2026-12-10T10:00:00Z', 1800, 0, 10), sessao('c', '2026-12-11T10:00:00Z', 600, 0, 10)]
  assert.deepEqual(mediaDoLivro(sessoesDoLivro(leituras[1], leituras, s), s), { seg: 180, origem: 'livro' })
})
