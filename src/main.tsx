import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { AuthProvider } from './contexts/AuthContext'
import { ClipboardProvider } from './contexts/ClipboardContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ErrorBoundary } from './components/ErrorBoundary'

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
