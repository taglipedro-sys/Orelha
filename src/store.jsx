import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from './lib/api.js'
import { CHECK_INTERVALO_SEG } from './lib/calc.js'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const chaveCheck = (sid) => `orelha-check-${sid}`
export function ultimaConfirmacao(s) {
  const local = Number(localStorage.getItem(chaveCheck(s.id))) || 0
  const banco = s.confirmado_em ? new Date(s.confirmado_em).getTime() : 0
  return Math.max(local, banco) || new Date(s.inicio).getTime()
}
export function confirmarAindaLendo(s) {
  localStorage.setItem(chaveCheck(s.id), String(Date.now()))
}

export function AppProvider({ children }) {
  const [usuario, setUsuario] = useState(undefined)
  const [perfil, setPerfil] = useState(null)
  const [leituras, setLeituras] = useState([])
  const [sessoes, setSessoes] = useState([])
  const [carregado, setCarregado] = useState(false)
  const [erroCarga, setErroCarga] = useState(null)
  const [social, setSocial] = useState({ amigos: [], recebidos: [], enviados: [], cartas: [], nomes: {} })
  const [toastMsg, setToastMsg] = useState(null)
  const [, setTick] = useState(0)
  // recebe todas as leituras cujo prazo já venceu: uma resposta vale para todas
  const aindaLendo = useCallback((lista) => {
    for (const s of lista) {
      confirmarAindaLendo(s)
      api.atualizarSessao(s.id, { confirmado_em: new Date().toISOString() }).catch(() => { /* fica salvo neste aparelho */ })
    }
    setTick((t) => t + 1)
  }, [])

  const toast = useCallback((m) => {
    setToastMsg(m)
    clearTimeout(window.__toastT)
    window.__toastT = setTimeout(() => setToastMsg(null), 2600)
  }, [])

  const recarregar = useCallback(async () => {
    try {
      const [p, tudo] = await Promise.all([api.perfil(), api.carregarTudo()])
      setPerfil(p)
      setLeituras(tudo.leituras)
      setSessoes(tudo.sessoes)
      setCarregado(true)
      setErroCarga(null)
    } catch (e) {
      setErroCarga(e.message || 'Erro ao carregar')
    }
  }, [toast])

  const recarregarSocial = useCallback(async () => {
    try { setSocial(await api.social()) } catch { /* tenta de novo depois */ }
  }, [])

  // amigos e cartas: carrega ao entrar, a cada minuto e quando o app volta para a frente
  useEffect(() => {
    if (!usuario) return
    recarregarSocial()
    const t = setInterval(recarregarSocial, 60000)
    const aoVoltar = () => document.visibilityState === 'visible' && recarregarSocial()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', aoVoltar) }
  }, [usuario?.id, recarregarSocial]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.usuario().then(setUsuario)
    return api.aoMudarLogin((u) => setUsuario(u))
  }, [])

  useEffect(() => {
    if (usuario) recarregar()
    else {
      setCarregado(false)
      setLeituras([])
      setSessoes([])
      setPerfil(null)
    }
  }, [usuario?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // outro aparelho pode ter mudado algo: recarrega quando o app volta para a frente
  useEffect(() => {
    if (!usuario) return
    const aoVoltar = () => document.visibilityState === 'visible' && recarregar()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
  }, [usuario?.id, recarregar]) // eslint-disable-line react-hooks/exhaustive-deps

  // leituras em andamento (pode haver várias, uma por livro)
  const ativas = useMemo(() => sessoes.filter((s) => !s.fim), [sessoes])
  const ativaDe = useCallback((leituraId) => ativas.find((s) => s.leitura_id === leituraId) || null, [ativas])
  const pendente = useMemo(
    () => sessoes.find((s) => s.fim && s.tipo === 'cronometrada' && s.pagina_final == null) || null,
    [sessoes],
  )
  const meuId = usuario?.id
  const cartasNaoLidas = social.cartas.filter((c) => c.para === meuId && !c.lida_em).length
  const avisosAmigos = cartasNaoLidas + social.recebidos.length
  const leituraPorId = useCallback((id) => leituras.find((l) => l.id === id), [leituras])

  // ---------- Ações de sessão ----------
  const iniciarSessao = useCallback(async (leitura) => {
    const s = await api.criarSessao({ leitura_id: leitura.id, pagina_inicial: leitura.pagina_atual, tipo: 'cronometrada' })
    confirmarAindaLendo(s)
    if (leitura.status !== 'lendo' || !leitura.iniciado_em) {
      await api.atualizarLeitura(leitura.id, { status: 'lendo', iniciado_em: leitura.iniciado_em || new Date().toISOString() })
    }
    await recarregar()
    return s
  }, [recarregar])

  const pausar = useCallback(async (s) => {
    await api.atualizarSessao(s.id, { pausado_em: new Date().toISOString() })
    await recarregar()
  }, [recarregar])

  const retomar = useCallback(async (s) => {
    const extra = Math.floor((Date.now() - new Date(s.pausado_em).getTime()) / 1000)
    await api.atualizarSessao(s.id, { pausado_em: null, pausa_total_seg: (s.pausa_total_seg || 0) + Math.max(0, extra), confirmado_em: new Date().toISOString() })
    confirmarAindaLendo(s)
    await recarregar()
  }, [recarregar])

  // Encerra a sessão. `fimEm` permite encerrar no momento da pergunta (encerramento automático).
  const encerrar = useCallback(async (s, { fimEm = Date.now(), paginaFinal = null, auto = false } = {}) => {
    if (auto) {
      // antes de encerrar sozinho, confere no banco se outro aparelho já confirmou, pausou ou finalizou
      const atual = await api.sessao(s.id)
      if (!atual || atual.fim || atual.pausado_em || ultimaConfirmacao(atual) > ultimaConfirmacao(s)) return recarregar()
      s = atual
    }
    let pausa = s.pausa_total_seg || 0
    if (s.pausado_em) pausa += Math.max(0, Math.floor((fimEm - new Date(s.pausado_em).getTime()) / 1000))
    const duracao = Math.max(0, Math.floor((fimEm - new Date(s.inicio).getTime()) / 1000) - pausa)
    await api.atualizarSessao(s.id, {
      fim: new Date(fimEm).toISOString(),
      pausado_em: null,
      pausa_total_seg: pausa,
      duracao_seg: duracao,
      pagina_final: paginaFinal,
      encerrada_auto: auto,
    })
    if (paginaFinal != null) await api.atualizarLeitura(s.leitura_id, { pagina_atual: paginaFinal })
    localStorage.removeItem(chaveCheck(s.id))
    await recarregar()
  }, [recarregar])

  // Informa a página de uma sessão que já terminou (ex.: encerrada sozinha)
  const informarPagina = useCallback(async (s, paginaFinal) => {
    await api.atualizarSessao(s.id, { pagina_final: paginaFinal })
    const l = leituras.find((x) => x.id === s.leitura_id)
    if (l && paginaFinal > l.pagina_atual) await api.atualizarLeitura(s.leitura_id, { pagina_atual: paginaFinal })
    await recarregar()
  }, [leituras, recarregar])

  // Verificação "ainda está lendo?" — também cobre o app fechado por muito tempo
  // cada leitura em andamento tem seu próprio prazo; vale a que vence primeiro
  const checks = ativas.filter((s) => !s.pausado_em).map((s) => ({ s, prazo: ultimaConfirmacao(s) + CHECK_INTERVALO_SEG * 1000 }))
    .sort((a, b) => a.prazo - b.prazo)
  const proximoCheck = checks[0] || null
  const vencidas = (agora) => checks.filter((c) => agora >= c.prazo).map((c) => c.s)

  const valor = {
    api, usuario, perfil, leituras, sessoes, carregado, erroCarga,
    social, recarregarSocial, cartasNaoLidas, avisosAmigos, meuId, ativas, ativaDe, pendente, proximoCheck, vencidas,
    recarregar, toast, leituraPorId,
    iniciarSessao, pausar, retomar, encerrar, informarPagina, aindaLendo,
  }
  return (
    <Ctx.Provider value={valor}>
      {children}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </Ctx.Provider>
  )
}
