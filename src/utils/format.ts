export function isUrl(text: string): boolean {
  try {
    new URL(text)
    return text.startsWith('http://') || text.startsWith('https://')
  } catch {
    return false
  }
}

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