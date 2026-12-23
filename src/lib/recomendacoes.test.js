import assert from 'node:assert/strict'
import { test } from 'node:test'
import { autoresPreferidos, buscaDaEstante, filtrarNovos, generosPreferidos, mesmoLivro, nomeLatino, peso } from './recomendacoes.js'

const leitura = (titulo, autores, extra = {}, isbn = null) => ({ status: 'lido', nota: null, livro: { titulo, autores, isbn }, ...extra })

test('nota alta pesa mais e nota baixa desconta', () => {
  assert.equal(peso({ status: 'lido', nota: 5 }), 3)
  assert.equal(peso({ status: 'lido', nota: 1 }), -1)
  assert.equal(peso({ status: 'pausado' }), 0)
})

test('autores preferidos somam os livros e ignoram os mal avaliados', () => {
  const l = [
    leitura('A', 'Ana Souza', { nota: 1 }),
    leitura('B', 'Clarice Lispector', { nota: 4 }),
    leitura('C', 'Clarice Lispector', { status: 'lendo' }),
    leitura('D', 'Jorge Amado', { nota: 5 }),
    leitura('E', null, { nota: 5 }),
  ]
  assert.deepEqual(autoresPreferidos(l).map((a) => a.nome), ['Clarice Lispector', 'Jorge Amado'])
})

test('usa o código do autor quando a Open Library escreve o nome de outro jeito', () => {
  const docs = [{ title: 'Преступление', author_name: ['Достоевский'], author_key: ['OL22242A'], editions: { docs: [{ title: 'Crime e Castigo', isbn: ['9788588808850'] }] } }]
  assert.equal(autoresPreferidos([leitura('Crime e Castigo', 'Fiódor Dostoievski', {}, '9788588808850')], docs)[0].codigo, 'OL22242A')
})

test('reconhece a mesma obra com outro título', () => {
  const [a, b] = [{ obra: '/works/OL1W', titulo: 'Mil novecentos e oitenta e quatro' }, { obra: '/works/OL2W', titulo: 'Outro' }]
  assert.deepEqual(filtrarNovos([a, b], [{ titulo: '1984' }, { obra: '/works/OL1W' }]), [b])
})

test('reconhece o mesmo livro com subtítulo, acento e só o sobrenome do autor', () => {
  assert.ok(mesmoLivro({ titulo: 'Sapiens: Uma breve história', autores: 'Yuval Noah Harari' }, { titulo: 'SAPIENS', autores: 'Harari' }))
  assert.ok(!mesmoLivro({ titulo: 'Emma', autores: 'Jane Austen' }, { titulo: 'Emma', autores: 'Alexander McCall Smith' }))
})

test('não recomenda o que já está na estante nem repete', () => {
  const r = filtrarNovos([{ titulo: 'Duna', autores: 'Frank Herbert' }, { titulo: 'Emma', autores: 'Jane Austen' }, { titulo: 'Emma', autores: 'Jane Austen' }], [{ titulo: 'Duna', autores: 'Frank Herbert' }])
  assert.deepEqual(r.map((b) => b.titulo), ['Emma'])
})

test('gêneros vêm dos assuntos, pelo ISBN ou pelo título', () => {
  const docs = [
    { title: 'Dune', author_name: ['Frank Herbert'], subject: ['Science fiction'], editions: { docs: [{ title: 'Duna', isbn: ['9788576573135'] }] } },
    { title: 'It', author_name: ['Stephen King'], subject: ['Horror tales'], editions: { docs: [{ title: 'It: A Coisa' }] } },
  ]
  const l = [leitura('Duna (nova edição)', null, { nota: 5 }, '9788576573135'), leitura('It: a coisa', 'Stephen King', { nota: 1 })]
  assert.deepEqual(generosPreferidos(l, docs).map((g) => g.id), ['ficcao_cientifica'])
})

test('a busca da estante usa o ISBN e, sem ele, título e autor', () => {
  assert.equal(buscaDaEstante([leitura('X', 'Y', {}, '978-85'), leitura('O "Z": sub', 'Ana, Bia')]), 'isbn:97885 OR (title:"O  Z" AND author_name:"Ana")')
})

test('mostra o nome do autor em letras latinas', () => {
  assert.equal(nomeLatino('Фёдор Достоевский'), 'Fiódor Dostoiévski')
  assert.equal(nomeLatino('孙武 (Sun Tzu)'), 'Sun Tzu')
  assert.equal(nomeLatino('Emily Brontë'), 'Emily Brontë')
})
