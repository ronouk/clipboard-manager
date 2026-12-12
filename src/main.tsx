import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { AuthProvider } from './contexts/AuthContext'
import { ClipboardProvider } from './contexts/ClipboardContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Capacitor } from '@capacitor/core'

// Inside the Capacitor WebView the bundle is served from local assets, so no
// service worker is needed — and one left over from an earlier install would
// keep serving that version's cached shell after an update. Purge any
// registrations and caches an earlier build left behind.
if (Capacitor.isNativePlatform()) {
  void navigator.serviceWorker?.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => {
      void registration.unregister()
    })
  })
  if ('caches' in window) {
    void caches.keys().then((keys) => {
      keys.forEach((key) => {
        void caches.delete(key)
      })
    })
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <ThemeProvider>
        <ClipboardProvider>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </ClipboardProvider>
      </ThemeProvider>
    </AuthProvider>
  </React.StrictMode>,
)
