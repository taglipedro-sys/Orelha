import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buscarTudo } from './paginar.js'

const idDe = (n) => String(n).padStart(6, '0')
const criarTabela = (total) => Array.from({ length: total }, (_, i) => ({ id: idDe(i) }))

// Imita o servidor: filtra por id, conta o que restou e corta no limite
function servidor(tabela, limite, aoResponder = () => {}) {
  const chamadas = { total: 0 }
  const consulta = () => {
    let depois = ''
    const q = {
      order: () => q,
      gt: (_coluna, v) => { depois = v; return q },
      // oxlint-disable-next-line unicorn/no-thenable -- a consulta do Supabase também é "thenable"
      then: (ok, falha) => Promise.resolve().then(() => {
        const restantes = tabela.filter((x) => x.id > depois).sort((a, b) => a.id.localeCompare(b.id))
        const r = { data: restantes.slice(0, limite), error: null, count: restantes.length }
        aoResponder(++chamadas.total)
        return r
      }).then(ok, falha),
    }
    return q
  }
  return { consulta, chamadas }
}

for (const [total, limite, paginas] of [[0, 1000, 1], [300, 1000, 1], [1000, 1000, 1], [1001, 1000, 2], [2500, 1000, 3], [2500, 400, 7]]) {
  test(`${total} linhas com limite de ${limite}: traz todas em ${paginas} consulta(s)`, async () => {
    const tabela = criarTabela(total)
    const { consulta, chamadas } = servidor(tabela, limite)
    const { data, error } = await buscarTudo(consulta)
    assert.equal(error, null)
    assert.deepEqual(data, tabela)
    assert.equal(chamadas.total, paginas)
  })
}

test('linha apagada entre as páginas não faz pular outra', async () => {
  const tabela = criarTabela(1500)
  const { consulta } = servidor(tabela, 1000, (n) => { if (n === 1) tabela.shift() })
  const { data } = await buscarTudo(consulta)
  assert.equal(data.length, 1500)
  assert.equal(new Set(data.map((x) => x.id)).size, 1500)
})

test('erro em uma página devolve o erro, e não uma lista incompleta', async () => {
  const falha = { message: 'Failed to fetch' }
  const { consulta } = servidor(criarTabela(1500), 1000)
  let n = 0
  const comFalha = () => (++n === 2 ? { order() { return this }, gt: async () => ({ data: null, error: falha, count: null }) } : consulta())
  assert.deepEqual(await buscarTudo(comFalha), { data: null, error: falha })
})
