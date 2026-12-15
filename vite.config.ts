import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { privateNavigationPaths } from './src/policies/pwa.js'
import { validateHostedAuthBuild } from './src/config/hostedAuth.js'

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const env = loadEnv(mode, process.cwd(), 'VITE_')
    validateHostedAuthBuild({
      enabled: env.VITE_HOSTED_AUTH_ENABLED,
      origin: env.VITE_HOSTED_AUTH_ORIGIN,
      projectRef: env.VITE_SUPABASE_PROJECT_REF,
      url: env.VITE_SUPABASE_URL,
      publishableKey: env.VITE_SUPABASE_ANON_KEY,
    })
  }
  return {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'react-runtime', test: /node_modules[/](react|react-dom|scheduler)[/]/, priority: 30 },
              { name: 'supabase-client', test: /node_modules[/]@supabase[/]/, priority: 20 },
              { name: 'schema-validation', test: /node_modules[/]zod[/]/, priority: 20 },
              { name: 'translations', test: /node_modules[/](i18next|react-i18next)[/]/, priority: 20 },
            ],
          },
        },
      },
    },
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
  }
})
