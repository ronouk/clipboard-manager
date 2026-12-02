import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AuthProvider } from './contexts/AuthContext'
import { ClipboardProvider } from './contexts/ClipboardContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'

// Aggressively unregister any stale service worker from earlier builds so the
// browser always loads the current code. Without this, an old cached service
// worker keeps serving previous bundles even after changes are deployed.
if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => {
      registration.unregister()
    })
  })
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
