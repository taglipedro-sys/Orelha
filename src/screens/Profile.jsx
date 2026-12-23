import { useState } from 'react'
import { useApp } from '../store.jsx'
import { Alert, Icon, Screen, Segmented, Sheet } from '../ui.jsx'
import { CORES, lerAparencia, salvarAparencia } from '../lib/tema.js'

export default function Profile() {
  const { perfil, usuario, api, recarregar, toast } = useApp()
  const [editar, setEditar] = useState(null)
  const [sair, setSair] = useState(false)
  const [excluir, setExcluir] = useState(false)
  const [instalar, setInstalar] = useState(false)
  const [senha, setSenha] = useState(false)
  const [aparencia, setAparencia] = useState(lerAparencia)
  const mudar = (patch) => {
    const nova = { ...aparencia, ...patch }
    setAparencia(nova)
    salvarAparencia(nova)
  }
  const escuro = document.documentElement.hasAttribute('data-escuro')

  return (
    <Screen title="Perfil">
      <div className="section" style={{ marginTop: 8 }}>
        <div className="group">
          <button className="row" onClick={() => setEditar({ campo: 'nome', titulo: 'Nome', valor: perfil?.nome || '' })}>
            <span className="grow">Nome</span><span className="value">{perfil?.nome}</span>
          </button>
          <div className="row"><span className="grow">E-mail</span><span className="value" style={{ fontSize: 15 }}>{usuario?.email}</span></div>
        </div>
      </div>

      <div className="section">
        <p className="footnote" style={{ margin: '0 4px 6px' }}>METAS PESSOAIS</p>
        <div className="group">
          <button className="row" onClick={() => setEditar({ campo: 'meta_anual_livros', titulo: 'Livros por ano', valor: perfil?.meta_anual_livros ?? '', numero: true })}>
            <span className="grow">Livros por ano</span><span className="value">{perfil?.meta_anual_livros || 'Sem meta'}</span>
          </button>
          <button className="row" onClick={() => setEditar({ campo: 'meta_diaria_min', titulo: 'Minutos por dia', valor: perfil?.meta_diaria_min ?? '', numero: true })}>
            <span className="grow">Minutos por dia</span><span className="value">{perfil?.meta_diaria_min ? `${perfil.meta_diaria_min} min` : 'Sem meta'}</span>
          </button>
        </div>
        <p className="footnote">Metas são só para você. Opcionais, sem cobrança.</p>
      </div>

      <div className="section">
        <p className="footnote" style={{ margin: '0 4px 6px' }}>APARÊNCIA</p>
        <div className="group" style={{ padding: '12px 0 14px' }}>
          <Segmented options={[{ value: 'auto', label: 'Automático' }, { value: 'claro', label: 'Claro' }, { value: 'escuro', label: 'Escuro' }]}
            value={aparencia.modo} onChange={(modo) => mudar({ modo })} />
          <div className="cores" role="radiogroup" aria-label="Cor do app">
            {CORES.map((c) => (
              <button key={c.id} role="radio" aria-checked={aparencia.cor === c.id} aria-label={c.nome} title={c.nome}
                style={{ background: escuro ? c.escuro : c.claro }} onClick={() => mudar({ cor: c.id })}>
                {aparencia.cor === c.id && <Icon.check />}
              </button>
            ))}
          </div>
        </div>
        <p className="footnote">Automático segue o modo do seu celular.</p>
      </div>

      <div className="section">
        <div className="group">
          <button className="row accent" onClick={() => setInstalar(true)}>Instalar na tela de início</button>
          <button className="row accent" onClick={() => setSenha(true)}>Alterar senha</button>
          <button className="row accent" onClick={() => setSair(true)}>Sair</button>
        </div>
      </div>
      <div className="section">
        <div className="group"><button className="row danger" onClick={() => setExcluir(true)}>Excluir minha conta</button></div>
      </div>
      <p className="footnote center mt24">Orelha · versão 1.8</p>

      {editar && (
        <EditarCampo {...editar} onClose={() => setEditar(null)} onSalvar={async (v) => {
          try {
            await api.salvarPerfil({ [editar.campo]: editar.numero ? (parseInt(v, 10) || null) : v.trim() })
            await recarregar()
            setEditar(null)
          } catch (e) { toast(e.message) }
        }} />
      )}
      {senha && <NovaSenha onClose={() => setSenha(false)} />}
      {instalar && (
        <Sheet title="Instalar o Orelha" onClose={() => setInstalar(false)} left={<span />} right={<button className="nav-btn right" style={{ fontWeight: 600 }} onClick={() => setInstalar(false)}>OK</button>}>
          <div className="section" style={{ marginTop: 0 }}>
            <p className="footnote" style={{ margin: '0 4px 6px' }}>IPHONE (SAFARI)</p>
            <div className="group">
              <div className="row">1. Toque no botão Compartilhar (quadrado com seta)</div>
              <div className="row">2. Escolha “Adicionar à Tela de Início”</div>
              <div className="row">3. Toque em “Adicionar”</div>
            </div>
          </div>
          <div className="section">
            <p className="footnote" style={{ margin: '0 4px 6px' }}>ANDROID (CHROME)</p>
            <div className="group">
              <div className="row">1. Toque no menu ⋮ no canto superior</div>
              <div className="row">2. Escolha “Instalar app” ou “Adicionar à tela inicial”</div>
            </div>
          </div>
        </Sheet>
      )}
      {sair && (
        <Alert title="Sair da conta?" actions={[
          { label: 'Cancelar', onClick: () => setSair(false) },
          { label: 'Sair', bold: true, onClick: () => api.sair() },
        ]} />
      )}
      {excluir && (
        <Alert title="Excluir sua conta?" message="Todos os seus livros, sessões e trechos serão apagados para sempre. Não dá para desfazer."
          actions={[
            { label: 'Cancelar', bold: true, onClick: () => setExcluir(false) },
            { label: 'Excluir conta', danger: true, onClick: async () => {
              try { await api.excluirConta() } catch (e) { toast(e.message); setExcluir(false) }
            } },
          ]} />
      )}
    </Screen>
  )
}

export function EditarCampo({ titulo, valor, numero, onClose, onSalvar }) {
  const [v, setV] = useState(String(valor ?? ''))
  return (
    <Sheet title={titulo} onClose={onClose} right={<button className="nav-btn right" style={{ fontWeight: 600 }} onClick={() => onSalvar(v)}>Salvar</button>}>
      <div className="pad">
        <input className="field" autoFocus inputMode={numero ? 'numeric' : 'text'} aria-label={titulo}
          placeholder={numero ? 'Deixe vazio para não ter meta' : ''} value={v}
          onChange={(e) => setV(numero ? e.target.value.replace(/\D/g, '') : e.target.value)} />
      </div>
    </Sheet>
  )
}

export function NovaSenha({ onClose, titulo = 'Alterar senha' }) {
  const { api, toast } = useApp()
  const [s, setS] = useState('')
  return (
    <Sheet title={titulo} onClose={onClose} right={<button className="nav-btn right" style={{ fontWeight: 600 }} disabled={s.length < 6} onClick={async () => {
      try { await api.novaSenha(s); toast('Senha alterada'); onClose() } catch (e) { toast(e.message) }
    }}>Salvar</button>}>
      <div className="pad">
        <input className="field" type="password" autoComplete="new-password" autoFocus placeholder="Nova senha (mínimo 6 caracteres)" value={s} onChange={(e) => setS(e.target.value)} />
      </div>
    </Sheet>
  )
}
