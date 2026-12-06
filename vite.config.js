import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Caminho relativo: funciona no GitHub Pages (/orelha/) e em qualquer outro lugar
export default defineConfig({
  base: './',
  plugins: [react()],
})
