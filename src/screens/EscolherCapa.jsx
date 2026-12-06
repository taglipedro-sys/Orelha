import { Icon } from '../ui.jsx'
import { miniatura } from '../lib/imagem.js'

// Dois botões: câmera ou imagem do aparelho
export function BotoesCapa({ onCapa, onErro, temCapa }) {
  const escolher = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try { onCapa(await miniatura(f)) } catch (err) { onErro?.(err.message) }
  }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
      <label className="btn tinted" style={{ fontSize: 15, padding: '0 10px' }}>
        <Icon.camera /> {temCapa ? 'Nova foto' : 'Tirar foto'}
        <input type="file" accept="image/*" capture="environment" hidden onChange={escolher} />
      </label>
      <label className="btn tinted" style={{ fontSize: 15, padding: '0 10px' }}>
        <Icon.image /> Da galeria
        <input type="file" accept="image/*" hidden onChange={escolher} />
      </label>
    </div>
  )
}
