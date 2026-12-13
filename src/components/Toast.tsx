import { AlertTriangle, CheckCircle, Info } from 'lucide-react'
import type { ReactNode } from 'react'

interface ToastProps {
  open: boolean
  message: string
  type?: 'success' | 'info' | 'danger'
  onClose: () => void
}

export function Toast({
  open,
  message,
  type = 'success',
  onClose,
}: ToastProps): ReactNode {
  if (!open) return null

  const Icon = type === 'success' ? CheckCircle : type === 'danger' ? AlertTriangle : Info
  const toastClass = type === 'success' ? 'toast-success' : type === 'danger' ? 'toast-danger' : 'toast-info'

  return (
    <div role="alert" aria-live="polite">
      <div className={`toast ${toastClass}`}>
        <Icon aria-hidden="true" className="w-4 h-4 shrink-0" />
        <span className="text-sm">{message}</span>
        <button onClick={onClose} aria-label="Dismiss" className="btn-icon -mr-1 shrink-0">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>
  )
}
