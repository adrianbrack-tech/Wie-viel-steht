/// <reference types="vitest/config" />
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { apiPlugin } from './server/vite-plugin.js'

const THEME_COLOR = '#0b0e14'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    apiPlugin(),
    VitePWA({
      // Own service worker (src/sw.ts) for Web Push; Workbox still handles the offline cache.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      // Registered in src/lib/updates.ts (reloads safely after an update).
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'badge-96x96.png'],
      manifest: {
        id: '/',
        name: 'Wie viel steht? – Live-Resultate',
        short_name: 'Wie viel steht',
        description:
          'Live-Resultate, Tabellen, Aufstellungen und Statistiken der Premier League, LaLiga, Bundesliga, Super League und Liga Portugal.',
        lang: 'de-CH',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
        categories: ['sports', 'news'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Live', short_name: 'Live', url: '/live', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Tabellen', short_name: 'Tabellen', url: '/ligen', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // Long-term cacheable vendor chunks: app updates don't invalidate React & co.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'vendor', test: /node_modules[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    include: ['**/*.test.ts'],
    exclude: ['node_modules', 'dist'],
    environment: 'node',
  },
})
