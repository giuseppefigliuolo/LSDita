import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json'
import { CHANGELOG } from './src/data/changelog'

/**
 * Publishes the changelog next to index.html, so the version still running
 * can read the new one's headline in the "Nuova versione pronta" banner. Not
 * precached (globPatterns has no json) and fetched with cache: 'no-store'.
 */
const changelogJson = (): Plugin => ({
  name: 'lsdita-changelog-json',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'changelog.json', source: JSON.stringify(CHANGELOG) })
  },
})

/** A library's files in node_modules, by package name */
const libs = (...names: string[]) => new RegExp(`[\\\\/]node_modules[\\\\/](${names.join('|')})[\\\\/]`)

export default defineConfig({
  base: '/LSDita/',
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version),
  },
  build: {
    rolldownOptions: {
      output: {
        // The big libraries get chunks of their own (Rolldown's manualChunks):
        // their hashed names change only when the libraries do, so after a
        // deploy the phone downloads the app's code again, not React. The PWA
        // still precaches them with everything else (globPatterns).
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: libs('react', 'react-dom', 'scheduler'), priority: 3 },
            { name: 'vendor-router', test: libs('react-router', 'react-router-dom', 'cookie', 'set-cookie-parser'), priority: 2 },
            { name: 'vendor-motion', test: libs('framer-motion', 'motion-dom', 'motion-utils'), priority: 1 },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    changelogJson(),
    VitePWA({
      // The new service worker waits instead of taking over at once: AppUpdater
      // activates it when no session is running (see src/utils/updateGate.ts)
      registerType: 'prompt',
      // AppUpdater registers sw.js itself and follows the registration directly
      // (src/utils/swUpdates.ts), without workbox-window's update events
      injectRegister: false,
      includeAssets: ['favicon.png', 'favicon.ico', 'icons/*.png', 'sounds/*.mp3'],
      manifest: {
        name: 'LSDita - Climbing Training',
        short_name: 'LSDita',
        description:
          'App di allenamento per arrampicata con timer stile Grippy',
        theme_color: '#101018',
        background_color: '#101018',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/LSDita/',
        start_url: '/LSDita/',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        navigateFallback: 'index.html',
        globPatterns: ['**/*.{js,css,html,ico,png,svg,mp3,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            // Photos (webp) stay out of the precache, so installs stay light: one
            // is kept once seen, so it still shows offline the next time
            urlPattern: /\/assets\/.*\.webp$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'photos-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ]
})
