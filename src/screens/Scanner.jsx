import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon, Sheet } from '../ui.jsx'

// Leitor de código de barras (ISBN).
// - usa o leitor nativo do navegador quando existe (Chrome no Android), senão a biblioteca ZXing
// - pede câmera em alta resolução, foco contínuo e um pouco de zoom (assim dá para afastar o livro e o foco acerta)
// - alternativa: tirar uma foto do código com a câmera do celular, que foca melhor

const isbnValido = (t) => {
  const d = (t || '').replace(/\D/g, '')
  return (d.length === 13 && (d.startsWith('978') || d.startsWith('979'))) || d.length === 10 ? d : null
}

async function detectorNativo() {
  if (!('BarcodeDetector' in window)) return null
  try {
    const formatos = await window.BarcodeDetector.getSupportedFormats()
    if (!formatos.includes('ean_13')) return null
    return new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] })
  } catch {
    return null
  }
}

async function ajustarCamera(track) {
  const cap = track.getCapabilities?.() || {}
  const adv = {}
  if (cap.focusMode?.includes('continuous')) adv.focusMode = 'continuous'
  if (cap.zoom) adv.zoom = Math.min(cap.zoom.max, Math.max(cap.zoom.min, 2))
  if (Object.keys(adv).length) {
    try { await track.applyConstraints({ advanced: [adv] }) } catch { /* ignora */ }
  }
}

export default function Scanner({ onClose, onIsbn }) {
  const video = useRef(null)
  const stream = useRef(null)
  const [erro, setErro] = useState(null)
  const [lendoFoto, setLendoFoto] = useState(false)
  const achou = useRef(false)

  const entregar = useCallback((texto) => {
    const isbn = isbnValido(texto)
    if (isbn && !achou.current) {
      achou.current = true
      navigator.vibrate?.(40)
      onIsbn(isbn)
    }
    return !!isbn
  }, [onIsbn])

  useEffect(() => {
    let parar = () => {}
    let vivo = true
    ;(async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        })
        if (!vivo) { s.getTracks().forEach((t) => t.stop()); return }
        stream.current = s
        const track = s.getVideoTracks()[0]
        await ajustarCamera(track)
        video.current.srcObject = s
        await video.current.play().catch(() => {})

        const nativo = await detectorNativo()
        if (nativo) {
          let timer
          const loop = async () => {
            if (!vivo || achou.current) return
            try {
              const r = await nativo.detect(video.current)
              if (r.some((c) => entregar(c.rawValue))) return
            } catch { /* quadro ainda não pronto */ }
            timer = setTimeout(loop, 200)
          }
          loop()
          parar = () => clearTimeout(timer)
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser')
          const leitor = new BrowserMultiFormatReader()
          const ctl = await leitor.decodeFromStream(s, video.current, (res) => { if (res) entregar(res.getText()) })
          parar = () => ctl.stop()
        }
      } catch {
        if (vivo) setErro('Não foi possível abrir a câmera. Permita o acesso à câmera, tire uma foto do código ou digite o ISBN na busca.')
      }
    })()
    return () => {
      vivo = false
      parar()
      stream.current?.getTracks().forEach((t) => t.stop())
    }
  }, [entregar])

  // toque no vídeo: pede para a câmera focar de novo
  async function refocar() {
    const track = stream.current?.getVideoTracks()[0]
    const cap = track?.getCapabilities?.() || {}
    if (!track || !cap.focusMode) return
    try {
      if (cap.focusMode.includes('single-shot')) await track.applyConstraints({ advanced: [{ focusMode: 'single-shot' }] })
      if (cap.focusMode.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] })
    } catch { /* ignora */ }
  }

  async function lerFoto(arquivo) {
    setLendoFoto(true)
    setErro(null)
    try {
      const nativo = await detectorNativo()
      let texto = null
      if (nativo) {
        const bmp = await createImageBitmap(arquivo)
        texto = (await nativo.detect(bmp)).map((c) => c.rawValue).find(isbnValido)
      }
      if (!texto) {
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        const url = URL.createObjectURL(arquivo)
        try { texto = (await new BrowserMultiFormatReader().decodeFromImageUrl(url)).getText() } catch { /* não achou */ }
        URL.revokeObjectURL(url)
      }
      if (!texto || !entregar(texto)) setErro('Não encontrei o código na foto. Tente de novo com o código bem enquadrado e iluminado.')
    } finally {
      setLendoFoto(false)
    }
  }

  return (
    <Sheet title="Código de barras" onClose={onClose} left={<button className="nav-btn" onClick={onClose}><Icon.back style={{ width: 20, height: 20 }} />Voltar</button>}>
      <div className="pad">
        <div className="scan-box" onClick={refocar}>
          <video ref={video} className="scan" playsInline muted />
          <div className="scan-mira" />
        </div>
        <p className="hint mt12">Afaste o celular uns 20 cm do livro e centralize o código. Toque na imagem para focar.</p>
        {erro && <div className="msg err mt12">{erro}</div>}
        <label className="btn tinted mt16">
          <Icon.camera /> {lendoFoto ? 'Lendo a foto…' : 'Tirar foto do código'}
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) lerFoto(f) }} />
        </label>
      </div>
    </Sheet>
  )
}
