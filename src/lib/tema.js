// Aparência: cor de destaque e modo claro/escuro (salvo neste aparelho)

export const CORES = [
  { id: 'terracota', nome: 'Terracota', claro: '#c8582f', escuro: '#ff8a5c' },
  { id: 'azul', nome: 'Azul', claro: '#007aff', escuro: '#0a84ff' },
  { id: 'verde', nome: 'Verde', claro: '#248a3d', escuro: '#30d158' },
  { id: 'azul-petroleo', nome: 'Petróleo', claro: '#0e7c86', escuro: '#40c8e0' },
  { id: 'roxo', nome: 'Roxo', claro: '#8944ab', escuro: '#bf5af2' },
  { id: 'rosa', nome: 'Rosa', claro: '#d12f6b', escuro: '#ff6b9a' },
  { id: 'ambar', nome: 'Âmbar', claro: '#b25000', escuro: '#ff9f0a' },
  { id: 'grafite', nome: 'Grafite', claro: '#3a3a3c', escuro: '#98989d' },
]

const CHAVE = 'orelha-aparencia'

export function lerAparencia() {
  try {
    return { cor: 'terracota', modo: 'auto', ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }
  } catch {
    return { cor: 'terracota', modo: 'auto' }
  }
}

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

const media = window.matchMedia('(prefers-color-scheme: dark)')

export function aplicarAparencia(ap = lerAparencia()) {
  const escuro = ap.modo === 'escuro' || (ap.modo === 'auto' && media.matches)
  const raiz = document.documentElement
  raiz.toggleAttribute('data-escuro', escuro)
  raiz.style.colorScheme = escuro ? 'dark' : 'light'
  const cor = CORES.find((c) => c.id === ap.cor) || CORES[0]
  const hex = escuro ? cor.escuro : cor.claro
  raiz.style.setProperty('--accent', hex)
  raiz.style.setProperty('--accent-soft', rgba(hex, escuro ? 0.18 : 0.12))
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', escuro ? '#000000' : '#f2f2f7'))
}

export function salvarAparencia(ap) {
  localStorage.setItem(CHAVE, JSON.stringify(ap))
  aplicarAparencia(ap)
}

// acompanha a mudança do sistema quando está em "automático"
media.addEventListener?.('change', () => aplicarAparencia())
