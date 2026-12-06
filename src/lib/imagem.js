// Reduz uma imagem para usar como capa (data URL pequena, ~20–40 KB)
export function miniatura(arquivo, largura = 400) {
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      const esc = Math.min(1, largura / img.width)
      c.width = Math.round(img.width * esc)
      c.height = Math.round(img.height * esc)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      res(c.toDataURL('image/jpeg', 0.72))
    }
    img.onerror = () => rej(new Error('Não foi possível ler essa imagem.'))
    img.src = URL.createObjectURL(arquivo)
  })
}
