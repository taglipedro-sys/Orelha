import { useEffect, useRef, useState } from 'react'

// ---------- Ícones (traço fino, estilo SF Symbols) ----------
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
export const Icon = {
  home: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" /></svg>),
  books: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><rect x="3" y="4" width="4" height="16" rx="1" /><rect x="8.5" y="4" width="4" height="16" rx="1" /><path d="m14.5 5.2 3.8-1 3.6 14.6-3.8 1z" /></svg>),
  compass: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><circle cx="12" cy="12" r="9" /><path d="m15.8 8.2-2.3 5.3-5.3 2.3 2.3-5.3z" /></svg>),
  chart: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>),
  person: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>),
  plus: (p) => (<svg viewBox="0 0 24 24" {...P} strokeWidth="2.2" {...p}><path d="M12 5v14M5 12h14" /></svg>),
  play: (p) => (<svg viewBox="0 0 24 24" {...p}><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>),
  pause: (p) => (<svg viewBox="0 0 24 24" {...p}><rect fill="currentColor" x="6" y="5" width="4" height="14" rx="1.2" /><rect fill="currentColor" x="14" y="5" width="4" height="14" rx="1.2" /></svg>),
  stop: (p) => (<svg viewBox="0 0 24 24" {...p}><rect fill="currentColor" x="6" y="6" width="12" height="12" rx="2.5" /></svg>),
  check: (p) => (<svg viewBox="0 0 24 24" {...P} strokeWidth="2.4" {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>),
  back: (p) => (<svg viewBox="0 0 24 24" {...P} strokeWidth="2.4" {...p}><path d="M15 4.5 7.5 12l7.5 7.5" /></svg>),
  chev: (p) => (<svg viewBox="0 0 24 24" {...P} strokeWidth="2.6" {...p}><path d="m9 4.5 7.5 7.5L9 19.5" /></svg>),
  x: (p) => (<svg viewBox="0 0 24 24" {...P} strokeWidth="2.6" {...p}><path d="M6 6l12 12M18 6 6 18" /></svg>),
  search: (p) => (<svg viewBox="0 0 24 24" {...P} strokeWidth="2.2" {...p}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>),
  barcode: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" /></svg>),
  more: (p) => (<svg viewBox="0 0 24 24" {...p}><circle fill="currentColor" cx="5" cy="12" r="1.8" /><circle fill="currentColor" cx="12" cy="12" r="1.8" /><circle fill="currentColor" cx="19" cy="12" r="1.8" /></svg>),
  quote: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><path d="M4 7h16M4 12h16M4 17h10" /></svg>),
  camera: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13.5" r="3.5" /></svg>),
  image: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="1.8" /><path d="m21 16-5-5-9 9" /></svg>),
  people: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><circle cx="17" cy="9" r="2.8" /><path d="M16.5 14.1c3 .2 5 2.3 5 5.4" /></svg>),
  mail: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></svg>),
  pen: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg>),
  share: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" /></svg>),
  clock: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>),
  trash: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3" /></svg>),
  flame: (p) => (<svg viewBox="0 0 24 24" {...P} {...p}><path d="M12 21c4 0 7-2.7 7-6.6 0-3.8-2.6-6-4-8.4-.6 2-1.6 3-3 3.6C12.7 6.4 11.5 4 9 3c.3 3-3.9 5.6-3.9 11.1C5.1 18.1 8 21 12 21Z" /></svg>),
}

// ---------- Capa ----------
const tons = ['#c8582f', '#3a6ea5', '#5b8c5a', '#8a5a9e', '#b5893b', '#4f7c86', '#a34b5d']
export function Cover({ livro, w = 60 }) {
  const [falhou, setFalhou] = useState(false)
  const h = Math.round(w * 1.5)
  const cor = tons[(livro?.titulo || '').length % tons.length]
  return (
    <div className="cover" style={{ width: w, height: h }}>
      {livro?.capa_url && !falhou ? (
        <img src={livro.capa_url} alt="" loading="lazy" onError={() => setFalhou(true)} />
      ) : (
        <div className="ph" style={{ background: `linear-gradient(160deg, ${cor}, ${cor}cc)`, fontSize: Math.max(9, w / 7) }}>
          {livro?.titulo?.slice(0, 40)}
        </div>
      )}
    </div>
  )
}

export function ProgressBar({ valor }) {
  return (
    <div className="progress"><div style={{ width: `${Math.round(valor * 100)}%` }} /></div>
  )
}

export function Ring({ valor, size = 56, stroke = 7, children }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, valor))} style={{ transition: 'stroke-dashoffset .6s' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
    </div>
  )
}

// ---------- Tela com título grande que encolhe ao rolar ----------
export function Screen({ title, left, right, children, noTabs, compactAlways }) {
  const [solid, setSolid] = useState(!!compactAlways)
  return (
    <div className={`screen ${noTabs ? 'no-tabs' : ''}`} onScroll={(e) => !compactAlways && setSolid(e.currentTarget.scrollTop > 36)}>
      <div className={`navbar ${solid ? 'solid' : ''}`}>
        <div>{left}</div>
        <div className="compact-title">{title}</div>
        <div>{right}</div>
      </div>
      {!compactAlways && title && <h1 className="large-title">{title}</h1>}
      {children}
    </div>
  )
}

// ---------- Folha que sobe de baixo ----------
export function Sheet({ title, onClose, left, right, children }) {
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={title}>
        <div className="grabber" />
        <div className="sheet-head">
          <div>{left ?? <button className="nav-btn" onClick={onClose}>Cancelar</button>}</div>
          <h3>{title}</h3>
          <div>{right}</div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  )
}

export function Alert({ title, message, actions, vertical, children }) {
  return (
    <div className="alert-wrap">
      <div className="alert" role="alertdialog">
        <div className="c">
          <h4>{title}</h4>
          {message && <p>{message}</p>}
          {children}
        </div>
        <div className={`acts ${vertical || actions.length > 2 ? 'v' : ''}`}>
          {actions.map((a) => (
            <button key={a.label} className={`${a.bold ? 'b' : ''} ${a.danger ? 'd' : ''}`} onClick={a.onClick}>{a.label}</button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export function Stepper({ value, onChange, min = 0, max = 99999, label }) {
  const v = Number.isFinite(value) ? value : ''
  return (
    <div className="stepper">
      <button aria-label="menos" onClick={() => onChange(Math.max(min, (value || 0) - 1))}>−</button>
      <input inputMode="numeric" aria-label={label} value={v}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10)
          onChange(Number.isFinite(n) ? Math.min(max, n) : NaN)
        }}
        onFocus={(e) => e.target.select()} />
      <button aria-label="mais" onClick={() => onChange(Math.min(max, (value || 0) + 1))}>+</button>
    </div>
  )
}

export function useAgora(intervalo = 1000, ativo = true) {
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => {
    if (!ativo) return
    const id = setInterval(() => setAgora(Date.now()), intervalo)
    return () => clearInterval(id)
  }, [intervalo, ativo])
  return agora
}

// Mantém a tela acesa (Wake Lock API) enquanto `ativo`
export function useTelaAcesa(ativo) {
  const lock = useRef(null)
  useEffect(() => {
    if (!ativo || !('wakeLock' in navigator)) return
    let cancelado = false
    const pedir = async () => {
      try {
        lock.current = await navigator.wakeLock.request('screen')
      } catch { /* sem suporte ou negado */ }
    }
    const aoVoltar = () => document.visibilityState === 'visible' && !cancelado && pedir()
    pedir()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      cancelado = true
      document.removeEventListener('visibilitychange', aoVoltar)
      lock.current?.release?.().catch(() => {})
      lock.current = null
    }
  }, [ativo])
}

export function vibrar(ms = 10) {
  try { navigator.vibrate?.(ms) } catch { /* iOS não suporta */ }
}

export function dataCurta(d) {
  const x = new Date(d)
  const hoje = new Date()
  const ontem = new Date(); ontem.setDate(hoje.getDate() - 1)
  const hora = x.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (x.toDateString() === hoje.toDateString()) return `Hoje, ${hora}`
  if (x.toDateString() === ontem.toDateString()) return `Ontem, ${hora}`
  return `${x.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}, ${hora}`
}
