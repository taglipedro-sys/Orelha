// O Supabase corta cada consulta num máximo de linhas (1.000 por padrão), sem avisar.
// Busca página por página até trazer tudo, sem depender do valor desse limite.
// Avança pelo id, e não pela posição, para não pular nem repetir linhas
// se algo for criado ou apagado entre uma página e outra.
// `consulta` cria uma consulta nova com select('*', { count: 'exact' }); o resultado vem em ordem de id.
export async function buscarTudo(consulta) {
  const linhas = []
  for (;;) {
    let q = consulta().order('id')
    if (linhas.length) q = q.gt('id', linhas[linhas.length - 1].id)
    const { data, error, count } = await q
    if (error) return { data: null, error }
    linhas.push(...data)
    // count: quantas linhas ainda faltavam, contando as desta página
    if (!data.length || data.length >= count) return { data: linhas, error: null }
  }
}
