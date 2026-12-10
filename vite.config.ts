import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { privateNavigationPaths } from './src/policies/pwa.js'

export default defineConfig({
  server: {
    proxy: {
      '/ollama': {
        target: 'http://127.0.0.1:11434',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ollama/, ''),
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['loveos-icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'LoveOS — Our Love. Our Rules. Our World.',
        short_name: 'LoveOS',
        description:
          'A thoughtful space for two, built around care and growing together.',
        theme_color: '#f7f5f4',
        background_color: '#f7f5f4',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        navigateFallbackDenylist: privateNavigationPaths,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
