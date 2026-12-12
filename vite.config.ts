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

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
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
    })
  ],
  server: serverConfig,
  preview: {
    allowedHosts: true,
  },
} as UserConfig)

// Expose Firebase config for the browser, with environment variable fallback
process.env.VITE_FIREBASE_API_KEY ||= 'AIzaSyAPYElqVQsJBWpsRUt84XZIpAV0LMbqp4U'
process.env.VITE_FIREBASE_AUTH_DOMAIN ||= 'clipboard-manager-37af0.firebaseapp.com'
process.env.VITE_FIREBASE_PROJECT_ID ||= 'clipboard-manager-37af0'
process.env.VITE_FIREBASE_STORAGE_BUCKET ||= 'clipboard-manager-37af0.firebasestorage.app'
process.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||= '752115512771'
process.env.VITE_FIREBASE_APP_ID ||= '1:752115512771:web:14ea07082c963163247976'
process.env.VITE_FIREBASE_MEASUREMENT_ID ||= "G-9092Y3QJ93"
