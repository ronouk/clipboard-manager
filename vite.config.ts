import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import type { UserConfig, ServerOptions } from 'vite'

// Local SSL certs (mkcert). Follows CLAUDE.md section 7 — certs live outside the repo.
// Falls back cleanly on CI/other machines when no local certs are present.
const certDir = path.join(os.homedir(), 'AppData', 'Local', 'Local-SSL-Certificates')
const keyPath = path.join(certDir, 'localhost+2-key.pem')
const certPath = path.join(certDir, 'localhost+2.pem')
const hasCerts = fs.existsSync(keyPath) && fs.existsSync(certPath)

// Default dev server: HTTPS on port 4175 (your reserved ngrok domain forwards here).
// No env vars or flags needed — just run `npm run dev`.
const serverConfig: ServerOptions = {
  port: 4175,
  host: true,
  allowedHosts: true,
  ...(hasCerts && {
    https: {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
    },
  }),
}

// Base path priority: BASE_PATH (Capacitor/Android release uses './' for relative assets)
// > PAGES_BASE_PATH (GitHub Pages CI) > default project path.
const base = process.env.BASE_PATH || process.env.PAGES_BASE_PATH || '/clipboard-manager/'

// Capacitor builds skip the PWA plugin: assets are bundled inside the APK and
// served locally, so a service worker adds nothing but stale-shell risk — an
// updated APK can keep serving the previous version's cached index and assets.
const isCapacitorBuild = process.env.BUILD_TARGET === 'capacitor'

export default defineConfig({
  base,
  plugins: [
    react(),
    ...(isCapacitorBuild ? [] : [VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Clipboard Manager',
        short_name: 'Clipboard',
        description: 'Local-first clipboard history with optional Google cloud sync',
        theme_color: '#0f172a',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: base,
        start_url: base,
        icons: [
          {
            src: 'pwa-192x192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: 'pwa-512x512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })]),
  ],
  server: serverConfig,
  preview: {
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      output: {
        // Split stable vendor code into long-lived chunks so an app update
        // does not force re-download of the Firebase/React code.
        manualChunks(id) {
          if (id.includes('@firebase') || id.includes('node_modules/firebase')) return 'firebase'
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react'
        },
      },
    },
  },
} as UserConfig)
