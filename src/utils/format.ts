export function formatRelativeTime(timestamp: number): string {
  const now = Date.now()
  const diff = now - timestamp
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (seconds < 10) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`

  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: new Date(timestamp).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  })
}

export function truncateText(text: string, maxLength = 160): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength) + '…'
}

export function getCharCount(text: string): string {
  if (text.length < 1000) return `${text.length} chars`
  return `${(text.length / 1000).toFixed(1)}k chars`
}

export function isUrl(text: string): boolean {
  try {
    new URL(text)
    return text.startsWith('http://') || text.startsWith('https://')
  } catch {
    return false
  }
}

export function isEmail(text: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(text)
}

// Generate a UUID v4 with fallback for non-secure contexts.
// On HTTP/insecure contexts, crypto.randomUUID() may throw, so we use a
// deterministic fallback based on timestamp and random pool.
export function generateClipboardID(): string {
  try {
    // This will throw on insecure contexts (HTTP) in some browsers.
    // Fall back to a timestamp-based ID if that happens.
    return crypto.randomUUID()
  } catch {
    // Deterministic fallback: hash of timestamp + Math.random
    const hash = `${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 18)}`
    return hash.substring(0, 32)
  }
}