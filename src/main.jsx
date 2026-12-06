import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { aplicarAparencia } from './lib/tema.js'

aplicarAparencia()
import App from './App.jsx'
import { AppProvider } from './store.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <div className="app">
      <AppProvider>
        <App />
      </AppProvider>
    </div>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}))
}
