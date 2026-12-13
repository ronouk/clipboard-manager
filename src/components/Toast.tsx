import { AlertTriangle, CheckCircle, Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

type ToastType = 'success' | 'info' | 'danger'

interface ToastProps {
  open: boolean
  message: string
  type?: ToastType
  onClose: () => void
}

interface VisibleToast {
  message: string
  type: ToastType
  phase: 'enter' | 'exit'
  key: number
}

const EXIT_DURATION_MS = 220

export function Toast({
  open,
  message,
  type = 'success',
  onClose,
}: ToastProps): ReactNode {
  const [visible, setVisible] = useState<VisibleToast | null>(null)

  useEffect(() => {
    if (open) {
      setVisible((prev) => ({
        message,
        type,
        phase: 'enter',
        key: (prev?.key ?? 0) + 1,
      }))
    } else {
      setVisible((prev) => (prev ? { ...prev, phase: 'exit' } : null))
    }
  }, [open, message, type])

  useEffect(() => {
    if (visible?.phase !== 'exit') return
    const timeout = setTimeout(() => setVisible(null), EXIT_DURATION_MS)
    return () => clearTimeout(timeout)
  }, [visible?.phase, visible?.key])

  if (!visible) return null

  const Icon =
    visible.type === 'success' ? CheckCircle : visible.type === 'danger' ? AlertTriangle : Info

  const iconClass =
    visible.type === 'success'
      ? 'toast-icon toast-icon-success'
      : visible.type === 'danger'
        ? 'toast-icon toast-icon-danger'
        : 'toast-icon toast-icon-info'

  return (
    <div role="alert" aria-live="polite">
      <div
        key={visible.key}
        className={`toast ${visible.phase === 'enter' ? 'toast-enter' : 'toast-exit'}`}
      >
        <span className={iconClass}>
          <Icon aria-hidden="true" className="w-[18px] h-[18px]" />
        </span>
        <span className="text-sm font-medium">{visible.message}</span>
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
