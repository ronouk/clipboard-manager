export interface ClipboardItem {
  id: string
  text: string
  timestamp: number
  source: 'local' | 'synced'
  syncedAt?: number
  bookmarked?: boolean
  tags?: string[]
}

export interface User {
  uid: string
  email: string | null
  displayName: string | null
  photoURL: string | null
}

export interface SyncStatus {
  status: 'idle' | 'syncing' | 'synced' | 'error'
  lastSync: number | null
  error: string | null
}

export interface ClipboardContextType {
  items: ClipboardItem[]
  isLoading: boolean
  error: string | null
  syncError: string | null
  clipboardPermission: 'granted' | 'denied' | 'prompt'
  requestClipboardAccess: () => Promise<boolean>
  addItem: (text: string, tags?: string[]) => Promise<void>
  updateItem: (id: string, text: string, tags?: string[]) => Promise<void>
  deleteItem: (id: string) => Promise<void>
  copyItem: (text: string) => Promise<void>
  clearHistory: () => Promise<void>
  clearAllBookmarks: () => Promise<void>
  syncNow: () => Promise<void>
  toggleBookmark: (id: string) => Promise<void>
  setTags: (id: string, tags: string[]) => Promise<void>
}

export interface AuthContextType {
  user: User | null
  isLoading: boolean
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
}
