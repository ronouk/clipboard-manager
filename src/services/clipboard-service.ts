const STORAGE_KEY = 'clipboard-manager:lastText'

let lastClipboardText = (() => {
  if (typeof localStorage === 'undefined') return ''
  try {
    return localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
})()
let clipboardMonitorInterval: number | null = null
let isMonitoring = false
let changeHandler: (() => void) | null = null
// Suppress clipboardchange events triggered by our own programmatic writes
// so copying an existing item back to the clipboard doesn't re-add it.
let suppressChangeUntil = 0

export async function readClipboard(): Promise<string> {
  if (!navigator.clipboard) {
    throw new Error('Clipboard API not available')
  }
  try {
    const text = await navigator.clipboard.readText()
    return text
  } catch {
    return ''
  }
}

export async function writeClipboard(text: string): Promise<void> {
  if (!navigator.clipboard) {
    throw new Error('Clipboard API not available')
  }
  suppressChangeUntil = Date.now() + 800
  await navigator.clipboard.writeText(text)
}

export async function captureClipboardNow(
  onNewContent: (text: string) => void,
): Promise<string> {
  try {
    const text = await readClipboard()
    if (text && text !== lastClipboardText) {
      setLastClipboardText(text)
      onNewContent(text)
    }
    return text
  } catch {
    return ''
  }
}

function isSecureContext(): boolean {
  return typeof window === 'undefined'
    ? false
    : window.isSecureContext === true
}

export function startClipboardMonitor(
  onNewContent: (text: string) => void,
  intervalMs = 1000,
): void {
  if (isMonitoring) return
  isMonitoring = true

  const handleRead = (force: boolean) => {
    void readClipboard().then((text) => {
      if (!text || !text.trim()) return
      if (force && Date.now() < suppressChangeUntil) return // our own write
      if (text !== lastClipboardText || force) {
        setLastClipboardText(text)
        onNewContent(text)
      }
    })
  }

  // clipboardchange event (Chromium 133+): fires on every clipboard write,
  // including re-copying identical text, which polling alone cannot detect.
  changeHandler = () => handleRead(true)
  if (isSecureContext() && 'clipboard' in navigator) {
    document.addEventListener('clipboardchange', changeHandler)
  }

  clipboardMonitorInterval = window.setInterval(async () => {
    if (!document.hasFocus()) return
    await readClipboard().then((text) => {
      if (!text || !text.trim()) return
      if (text !== lastClipboardText) {
        setLastClipboardText(text)
        onNewContent(text)
      }
    }).catch(() => {
      // Ignore clipboard read errors (permission denied, insecure context, etc.)
    })
  }, intervalMs)
}

export function stopClipboardMonitor(): void {
  if (clipboardMonitorInterval !== null) {
    clearInterval(clipboardMonitorInterval)
    clipboardMonitorInterval = null
  }
  if (changeHandler && document) {
    document.removeEventListener('clipboardchange', changeHandler)
    changeHandler = null
  }
  isMonitoring = false
}

export function setLastClipboardText(text: string): void {
  lastClipboardText = text
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, text)
    } catch {
      // Ignore storage errors
    }
  }
}

export function getLastClipboardText(): string {
  return lastClipboardText
}

export { isSecureContext }
