import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Sem registerType: a versão nova só assume quando o app é fechado, nunca recarrega no meio da partida.
    VitePWA({
      manifest: {
        name: 'Bingou',
        short_name: 'Bingou',
        description: 'Você joga. A gente confere!',
        lang: 'pt-BR',
        display: 'standalone',
        theme_color: '#12573a',
        background_color: '#12573a',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Inclui o OCR (worker, WASM e dicionário) para cadastrar cartelas sem internet.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,gz}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
})
