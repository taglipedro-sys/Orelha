// Modo demonstração (?demo): mesma interface da API real, dados só neste navegador.
// Usado para testar o app sem servidor.

const CHAVE = 'orelha-demo'

export function criarApiDemo() {
  let db
  try {
    db = JSON.parse(localStorage.getItem(CHAVE))
  } catch {
    db = null
  }
  if (!db) db = { usuario: null, perfil: null, livros: [], leituras: [], sessoes: [], anotacoes: [] }
  const salvar = () => localStorage.setItem(CHAVE, JSON.stringify(db))
  const ouvintes = new Set()
  const avisar = () => ouvintes.forEach((cb) => cb(db.usuario))
  const id = () => crypto.randomUUID()
  const agora = () => new Date().toISOString()
  const comLivro = (l) => {
    const livro = db.livros.find((b) => b.id === l.livro_id)
    return { ...l, livro: { ...livro, capa_original: livro?.capa_url, capa_url: l.capa_url || livro?.capa_url } }
  }
  const espera = () => new Promise((r) => setTimeout(r, 30))

  return {
    demo: true,
    async usuario() {
      return db.usuario
    },
    aoMudarLogin(cb) {
      ouvintes.add(cb)
      return () => ouvintes.delete(cb)
    },
    async entrar(email, senha) {
      await espera()
      if (!db.conta || db.conta.email !== email || db.conta.senha !== senha) throw new Error('E-mail ou senha incorretos.')
      db.usuario = { id: db.conta.id, email }
      salvar()
      avisar()
    },
    async cadastrar(nome, email, senha) {
      await espera()
      if (senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.')
      const uid = id()
      db = { conta: { id: uid, email, senha }, usuario: { id: uid, email }, perfil: { id: uid, nome, codigo: 'PEDRO7', meta_anual_livros: null, meta_diaria_min: null }, livros: [], leituras: [], sessoes: [], anotacoes: [] }
      salvar()
      avisar()
      return { precisaConfirmar: false }
    },
    async recuperarSenha() {},
    async novaSenha(senha) {
      db.conta.senha = senha
      salvar()
    },
    async sair() {
      db.usuario = null
      salvar()
      avisar()
    },
    async perfil() {
      return { ...db.perfil }
    },
    async salvarPerfil(patch) {
      Object.assign(db.perfil, patch)
      salvar()
    },
    async carregarTudo() {
      await espera()
      return {
        leituras: db.leituras.filter((l) => l.status !== 'removido').map(comLivro).sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
        sessoes: [...db.sessoes].sort((a, b) => b.inicio.localeCompare(a.inicio)),
      }
    },
    async livrosRemovidos() {
      return db.leituras.filter((l) => l.status === 'removido').map((l) => comLivro(l).livro)
    },
    async garantirLivro(dados) {
      const ex = dados.google_id && db.livros.find((b) => b.google_id === dados.google_id)
      if (ex) return ex
      const l = { id: id(), ...dados }
      db.livros.push(l)
      salvar()
      return l
    },
    async criarLeitura(obj) {
      const l = { id: id(), status: 'lendo', formato: 'fisico', pagina_atual: 0, nota: null, iniciado_em: null, concluido_em: null, created_at: agora(), updated_at: agora(), ...obj }
      db.leituras.push(l)
      salvar()
      return comLivro(l)
    },
    async atualizarLeitura(lid, patch) {
      const l = db.leituras.find((x) => x.id === lid)
      Object.assign(l, patch, { updated_at: agora() })
      salvar()
    },
    async criarSessao(obj) {
      if ((obj.fim == null) && db.sessoes.some((s) => !s.fim && s.leitura_id === obj.leitura_id)) throw new Error('Este livro já tem uma leitura em andamento.')
      const s = { id: id(), inicio: agora(), fim: null, pausado_em: null, pausa_total_seg: 0, duracao_seg: null, pagina_inicial: null, pagina_final: null, tipo: 'cronometrada', encerrada_auto: false, ...obj }
      db.sessoes.push(s)
      salvar()
      return s
    },
    async sessao(sid) {
      return db.sessoes.find((s) => s.id === sid) || null
    },
    async atualizarSessao(sid, patch) {
      Object.assign(db.sessoes.find((s) => s.id === sid), patch)
      salvar()
    },
    async apagarSessao(sid) {
      db.sessoes = db.sessoes.filter((s) => s.id !== sid)
      salvar()
    },
    async anotacoes(lid) {
      return db.anotacoes.filter((a) => a.leitura_id === lid).sort((a, b) => b.created_at.localeCompare(a.created_at))
    },
    async criarAnotacao({ leitura_id, pagina, texto, arquivo }) {
      let foto_url = null
      if (arquivo) {
        foto_url = await new Promise((res) => {
          const r = new FileReader()
          r.onload = () => res(r.result)
          r.readAsDataURL(arquivo)
        })
      }
      db.anotacoes.push({ id: id(), leitura_id, pagina, texto, foto_path: foto_url ? 'demo' : null, foto_url, created_at: agora() })
      salvar()
    },
    async apagarAnotacao(a) {
      db.anotacoes = db.anotacoes.filter((x) => x.id !== a.id)
      salvar()
    },
    // ---------- Amigos (simulados: use o código MARINA) ----------
    get meuId() { return db.usuario?.id },
    async social() {
      const so = db.social || { amigos: [], recebidos: [], enviados: [], cartas: [] }
      const nomes = Object.fromEntries(so.amigos.map((a) => [a.id, a.nome]))
      return { ...so, cartas: [...so.cartas].sort((a, b) => b.created_at.localeCompare(a.created_at)), nomes }
    },
    async pedirAmizade(codigo) {
      await espera()
      if (codigo.trim().toUpperCase() !== 'MARINA') throw new Error('Nenhuma pessoa com esse código.')
      db.social = db.social || { amigos: [], recebidos: [], enviados: [], cartas: [] }
      if (db.social.amigos.length) return { nome: 'Marina', resultado: 'ja_amigos' }
      db.social.amigos.push({ id: 'marina', nome: 'Marina', amizadeId: 'am1', desde: agora() })
      db.social.cartas.push({ id: id(), de: 'marina', para: db.usuario.id, texto: `Querido ${db.perfil.nome.split(' ')[0]},\n\nQue bom ter você por aqui! Terminei O Pequeno Príncipe ontem e fiquei pensando em você.\n\nMe conta o que está lendo?\n\nCom carinho,\nMarina`, created_at: agora(), lida_em: null })
      salvar()
      return { nome: 'Marina', resultado: 'aceita' }
    },
    async aceitarAmizade() {},
    async removerAmizade() {
      db.social.amigos = []
      salvar()
    },
    async perfilAmigo() {
      return {
        nome: 'Marina', livros_ano: 7, segundos_ano: 52 * 3600, livros_total: 31,
        lendo: [{ titulo: 'Torto Arado', autores: 'Itamar Vieira Junior', capa_url: null, pagina_atual: 112, paginas_total: 264 }],
        lidos: [{ titulo: 'O Pequeno Príncipe', autores: 'Antoine de Saint-Exupéry', capa_url: null, nota: 5, concluido_em: agora() }],
        quero_ler: [{ titulo: 'Cem Anos de Solidão', autores: 'Gabriel García Márquez', capa_url: null }],
      }
    },
    async enviarCarta(para, texto) {
      db.social.cartas.push({ id: id(), de: db.usuario.id, para, texto, created_at: agora(), lida_em: null })
      salvar()
    },
    async marcarCartaLida(cid) {
      const c = db.social.cartas.find((x) => x.id === cid)
      if (c) c.lida_em = agora()
      salvar()
    },

    async excluirConta() {
      localStorage.removeItem(CHAVE)
      db = { usuario: null, perfil: null, livros: [], leituras: [], sessoes: [], anotacoes: [] }
      avisar()
    },
  }
}
