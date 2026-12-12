let clipboardMonitorInterval: number | null = null
let isMonitoring = false
let changeHandler: (() => void) | null = null
// Suppress clipboardchange events triggered by our own programmatic writes
// so copying an existing item back to the clipboard doesn't re-add it.
let suppressChangeUntil = 0
// Set when the clipboard changes while this document is unfocused (the user
// copied in another app). Reads are not possible while unfocused, so the
// next focused read is reported as forced: a real copy happened, even if
// the text is identical to what we last saw.
let writeWhileUnfocused = false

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
  writeWhileUnfocused = false
  await navigator.clipboard.writeText(text)
}

// The service only reports what it reads; deciding whether the text is new
// is the caller's job, since only the caller knows the current item list.
// `force` is set for real clipboardchange events, which fire on every
// copy — including re-copying text identical to the previous content.
export async function captureClipboardNow(
  onNewContent: (text: string, force?: boolean) => void,
): Promise<string> {
  try {
    const text = await readClipboard()
    if (text) {
      const force = writeWhileUnfocused
      writeWhileUnfocused = false
      onNewContent(text, force)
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
  onNewContent: (text: string, force?: boolean) => void,
  intervalMs = 1000,
): void {
  if (isMonitoring) return
  isMonitoring = true

  const handleRead = (force: boolean) => {
    void readClipboard().then((text) => {
      if (force && Date.now() < suppressChangeUntil) return // our own write
      if (force && !document.hasFocus()) writeWhileUnfocused = true
      if (!text || !text.trim()) return
      onNewContent(text, force)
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
      const force = writeWhileUnfocused
      writeWhileUnfocused = false
      onNewContent(text, force)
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
  writeWhileUnfocused = false
  isMonitoring = false
}

export { isSecureContext }
