import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js'
import { criarApiDemo } from './apiDemo.js'
import { buscarTudo } from './paginar.js'

function erro(e) {
  if (!e) return
  const msg = e.message || String(e)
  const traducoes = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'User already registered': 'Já existe uma conta com esse e-mail.',
    'Email not confirmed': 'Confirme seu e-mail antes de entrar.',
    'Password should be at least 6 characters': 'A senha precisa ter pelo menos 6 caracteres.',
    'Failed to fetch': 'Sem conexão. Tente de novo quando estiver online.',
  }
  for (const [k, v] of Object.entries(traducoes)) if (msg.includes(k)) throw new Error(v)
  throw new Error(msg)
}

// capa escolhida pela pessoa substitui a do catálogo
export const comCapa = (l) => ({ ...l, livro: { ...l.livro, capa_original: l.livro?.capa_url, capa_url: l.capa_url || l.livro?.capa_url } })

function criarApiSupabase() {
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  let uid = null

  const api = {
    demo: false,
    get meuId() { return uid },

    async usuario() {
      const { data } = await sb.auth.getSession()
      uid = data.session?.user?.id || null
      return data.session?.user || null
    },
    aoMudarLogin(cb) {
      const { data } = sb.auth.onAuthStateChange((_ev, session) => {
        uid = session?.user?.id || null
        cb(session?.user || null)
      })
      return () => data.subscription.unsubscribe()
    },
    async entrar(email, senha) {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha })
      erro(error)
    },
    async cadastrar(nome, email, senha) {
      const { data, error } = await sb.auth.signUp({
        email,
        password: senha,
        options: { data: { nome }, emailRedirectTo: window.location.origin + window.location.pathname },
      })
      erro(error)
      return { precisaConfirmar: !data.session }
    },
    async recuperarSenha(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname,
      })
      erro(error)
    },
    async sair() {
      await sb.auth.signOut()
    },
    async novaSenha(senha) {
      const { error } = await sb.auth.updateUser({ password: senha })
      erro(error)
    },

    async perfil() {
      const { data, error } = await sb.from('profiles').select('*').eq('id', uid).single()
      erro(error)
      return data
    },
    async salvarPerfil(patch) {
      const { error } = await sb.from('profiles').update(patch).eq('id', uid)
      erro(error)
    },

    async carregarTudo() {
      const [l, s] = await Promise.all([
        sb.from('leituras').select('*, livro:livros(*)').neq('status', 'removido').order('updated_at', { ascending: false }),
        buscarTudo(() => sb.from('sessoes').select('*', { count: 'exact' })),
      ])
      erro(l.error)
      erro(s.error)
      // mais recentes primeiro
      const sessoes = s.data.sort((a, b) => new Date(b.inicio) - new Date(a.inicio))
      return { leituras: l.data.map(comCapa), sessoes }
    },

    // livros tirados da estante: servem para não voltarem como recomendação
    async livrosRemovidos() {
      const { data, error } = await sb.from('leituras').select('livro:livros(titulo, autores)').eq('status', 'removido')
      erro(error)
      return data.map((l) => l.livro).filter(Boolean)
    },

    async garantirLivro(dados) {
      if (dados.google_id) {
        const { data } = await sb.from('livros').select('*').eq('google_id', dados.google_id).maybeSingle()
        if (data) return data
      }
      const { data, error } = await sb.from('livros').insert({ ...dados, criado_por: uid }).select().single()
      erro(error)
      return data
    },
    async criarLeitura(obj) {
      const { data, error } = await sb.from('leituras').insert(obj).select('*, livro:livros(*)').single()
      erro(error)
      return data
    },
    async atualizarLeitura(id, patch) {
      const { error } = await sb.from('leituras').update(patch).eq('id', id)
      erro(error)
    },

    async criarSessao(obj) {
      const { data, error } = await sb.from('sessoes').insert(obj).select().single()
      if (error?.code === '23505') throw new Error('Este livro já tem uma leitura em andamento.')
      erro(error)
      return data
    },
    async sessao(id) {
      const { data, error } = await sb.from('sessoes').select('*').eq('id', id).maybeSingle()
      erro(error)
      return data
    },
    async atualizarSessao(id, patch) {
      const { error } = await sb.from('sessoes').update(patch).eq('id', id)
      erro(error)
    },
    async apagarSessao(id) {
      const { error } = await sb.from('sessoes').delete().eq('id', id)
      erro(error)
    },

    async anotacoes(leituraId) {
      const { data, error } = await sb.from('anotacoes').select('*').eq('leitura_id', leituraId).order('created_at', { ascending: false })
      erro(error)
      const comFoto = data.filter((a) => a.foto_path)
      if (comFoto.length) {
        const { data: urls } = await sb.storage.from('anotacoes').createSignedUrls(comFoto.map((a) => a.foto_path), 3600)
        const mapa = Object.fromEntries((urls || []).map((u) => [u.path, u.signedUrl]))
        for (const a of data) if (a.foto_path) a.foto_url = mapa[a.foto_path]
      }
      return data
    },
    async criarAnotacao({ leitura_id, pagina, texto, arquivo }) {
      let foto_path = null
      if (arquivo) {
        foto_path = `${uid}/${crypto.randomUUID()}.jpg`
        const { error } = await sb.storage.from('anotacoes').upload(foto_path, arquivo, { contentType: 'image/jpeg' })
        erro(error)
      }
      const { error } = await sb.from('anotacoes').insert({ leitura_id, pagina, texto, foto_path })
      erro(error)
    },
    async apagarAnotacao(a) {
      if (a.foto_path) await sb.storage.from('anotacoes').remove([a.foto_path])
      const { error } = await sb.from('anotacoes').delete().eq('id', a.id)
      erro(error)
    },

    // ---------- Amigos ----------
    async social() {
      const [a, c] = await Promise.all([
        sb.from('amizades').select('*'),
        sb.from('cartas').select('*').order('created_at', { ascending: false }).limit(300),
      ])
      erro(a.error)
      erro(c.error)
      const ids = [...new Set(a.data.map((x) => (x.solicitante === uid ? x.destinatario : x.solicitante)))]
      let nomes = {}
      if (ids.length) {
        const { data, error } = await sb.from('profiles').select('id, nome').in('id', ids)
        erro(error)
        nomes = Object.fromEntries(data.map((p) => [p.id, p.nome]))
      }
      const pessoa = (x) => {
        const id = x.solicitante === uid ? x.destinatario : x.solicitante
        return { id, nome: nomes[id] || 'Leitor', amizadeId: x.id, desde: x.created_at }
      }
      return {
        amigos: a.data.filter((x) => x.status === 'aceita').map(pessoa).sort((p, q) => p.nome.localeCompare(q.nome)),
        recebidos: a.data.filter((x) => x.status === 'pendente' && x.destinatario === uid).map(pessoa),
        enviados: a.data.filter((x) => x.status === 'pendente' && x.solicitante === uid).map(pessoa),
        cartas: c.data,
        nomes,
      }
    },
    async pedirAmizade(codigo) {
      const { data, error } = await sb.rpc('pedir_amizade', { p_codigo: codigo })
      erro(error)
      return data
    },
    async aceitarAmizade(id) {
      const { error } = await sb.from('amizades').update({ status: 'aceita' }).eq('id', id)
      erro(error)
    },
    async removerAmizade(id) {
      const { error } = await sb.from('amizades').delete().eq('id', id)
      erro(error)
    },
    async perfilAmigo(id) {
      const { data, error } = await sb.rpc('perfil_amigo', { p_id: id })
      erro(error)
      return data
    },
    async enviarCarta(para, texto) {
      const { error } = await sb.from('cartas').insert({ para, texto })
      erro(error)
    },
    async marcarCartaLida(id) {
      const { error } = await sb.from('cartas').update({ lida_em: new Date().toISOString() }).eq('id', id)
      erro(error)
    },

    async excluirConta() {
      const { data: arquivos } = await sb.storage.from('anotacoes').list(uid, { limit: 1000 })
      if (arquivos?.length) await sb.storage.from('anotacoes').remove(arquivos.map((f) => `${uid}/${f.name}`))
      const { error } = await sb.rpc('excluir_minha_conta')
      erro(error)
      await sb.auth.signOut()
    },
  }
  return api
}

// capturado antes do Supabase limpar a URL
export const veioDeRecuperacao = window.location.hash.includes('type=recovery')

const modoDemo = new URLSearchParams(window.location.search).has('demo')
export const api = modoDemo ? criarApiDemo() : criarApiSupabase()
