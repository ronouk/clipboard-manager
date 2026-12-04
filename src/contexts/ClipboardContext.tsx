import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  ReactNode,
} from 'react'
import type { ClipboardItem, ClipboardContextType } from '../types'
import {
  getAllItems,
  addItem,
  updateItem,
  deleteItem,
  clearAllItems,
  toggleBookmark,
  setTags,
} from '../services/db'
import {
  writeClipboard,
  captureClipboardNow,
  startClipboardMonitor,
  stopClipboardMonitor,
  setLastClipboardText,
  readClipboard,
} from '../services/clipboard-service'
import {
  saveItemToCloud,
  deleteItemFromCloud,
  clearItemsFromCloud,
  subscribeToCloud,
} from '../services/firebase-auth'
import { useAuth } from './AuthContext'
import { generateClipboardID } from '../utils/format'

const PERMISSION_STORAGE_KEY = 'clipboard-manager:clipboardPermission'

const ClipboardContext = createContext<ClipboardContextType | null>(null)

export function ClipboardProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ClipboardItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [clipboardPermission, setClipboardPermission] = useState<'granted' | 'denied' | 'prompt'>(() => {
    if (typeof localStorage === 'undefined') return 'prompt'
    try {
      const saved = localStorage.getItem(PERMISSION_STORAGE_KEY)
      return (saved as 'granted' | 'denied' | 'prompt') || 'prompt'
    } catch {
      return 'prompt'
    }
  })
  const { user, isLoading: authLoading } = useAuth()

  // Mirror of `items` accessible synchronously inside clipboard callbacks.
  const itemsRef = useRef<ClipboardItem[]>([])
  useEffect(() => {
    itemsRef.current = items
  }, [items])

  // Keep the latest signed-in state available to the clipboard callback.
  const userRef = useRef(user)
  useEffect(() => {
    userRef.current = user
  }, [user])

  // Tracks whether we've seeded the clipboard baseline after mount. The first
  // focus only records the current clipboard (without adding it) so a page
  // refresh never re-adds the same item.
  const seededRef = useRef(false)

  // Persist the permission decision so the prompt isn't shown on every refresh.
  const setClipboardPermissionWithPersist = useCallback(
    (val: 'granted' | 'denied' | 'prompt') => {
      setClipboardPermission(val)
      try {
        localStorage.setItem(PERMISSION_STORAGE_KEY, val)
      } catch {
        // Ignore storage errors
      }
    },
    [],
  )

  // Upsert an item into the displayed list, keeping timestamp-desc order.
  const upsertItem = useCallback((item: ClipboardItem) => {
    setItems((prev) => {
      const exists = prev.some((i) => i.id === item.id)
      const next = exists
        ? prev.map((i) => (i.id === item.id ? item : i))
        : [item, ...prev]
      return next.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
    })
  }, [])

  // Load the active data source: IndexedDB when signed out, Firestore when signed in.
  // There is no merge and nothing is copied between the two stores.
  useEffect(() => {
    if (authLoading) return

    let cancelled = false
    let unsubscribe: (() => void) | null = null

    if (user) {
      setIsLoading(true)
      setError(null)
      setSyncError(null)
      unsubscribe = subscribeToCloud(
        user.uid,
        (cloudItems) => {
          if (cancelled) return
          setItems(cloudItems as ClipboardItem[])
          setIsLoading(false)
        },
        (err) => {
          if (cancelled) return
          const msg = err instanceof Error ? err.message : String(err)
          setSyncError(`Cloud error: ${msg}`)
          setIsLoading(false)
        },
      )
    } else {
      setIsLoading(true)
      setSyncError(null)
      getAllItems()
        .then((localItems) => {
          if (cancelled) return
          setItems(localItems)
          setError(null)
        })
        .catch((e) => {
          if (cancelled) return
          setError('Failed to load clipboard history')
          console.error(e)
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false)
        })
    }

    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [user, authLoading])

  const handleNewClipboardContent = useCallback(async (text: string) => {
    if (!text.trim()) return
    // Skip if this text is already the most recent item (avoids duplicates).
    if (itemsRef.current[0]?.text === text) return

    const newItem: ClipboardItem = {
      id: generateClipboardID(),
      text,
      timestamp: Date.now(),
      source: userRef.current ? 'synced' : 'local',
      bookmarked: false,
      tags: [],
    }

    try {
      if (userRef.current) {
        await saveItemToCloud(userRef.current.uid, newItem)
      } else {
        await addItem(newItem)
      }
      upsertItem(newItem)
    } catch (e) {
      console.error('Failed to add clipboard item:', e)
    }
  }, [upsertItem])

  // Request clipboard-read permission via a user gesture.
  const requestClipboardAccess = useCallback(async () => {
    if (!navigator.clipboard || !navigator.permissions) {
      setClipboardPermissionWithPersist('denied')
      return false
    }

    const text = await captureClipboardNow(handleNewClipboardContent)

    try {
      const status = await navigator.permissions.query({
        name: 'clipboard-read' as PermissionName,
      })
      let state = status.state
      if (text && text.trim() && state !== 'denied') {
        state = 'granted'
      }
      setClipboardPermissionWithPersist(state === 'granted' ? 'granted' : state === 'denied' ? 'denied' : 'prompt')

      if (state === 'granted') {
        seededRef.current = true
        startClipboardMonitor(handleNewClipboardContent)
        return true
      }
      return false
    } catch {
      if (text && text.trim()) {
        setClipboardPermissionWithPersist('granted')
        seededRef.current = true
        startClipboardMonitor(handleNewClipboardContent)
        return true
      }
      setClipboardPermissionWithPersist('denied')
      return false
    }
  }, [handleNewClipboardContent, setClipboardPermissionWithPersist])

  // Seed the clipboard baseline on first focus (no add), then capture changes on
  // subsequent focus/blur cycles.
  useEffect(() => {
    const handleFocus = async () => {
      if (!navigator.clipboard) return

      if (!seededRef.current) {
        try {
          const text = await readClipboard()
          if (text) setLastClipboardText(text)
        } catch {
          // Permission may not be granted yet
        }
        seededRef.current = true
        if (clipboardPermission === 'granted') {
          startClipboardMonitor(handleNewClipboardContent)
        }
        return
      }

      if (clipboardPermission === 'granted') {
        startClipboardMonitor(handleNewClipboardContent)
      } else {
        try {
          const text = await captureClipboardNow(handleNewClipboardContent)
          if (text && text.trim()) {
            setClipboardPermissionWithPersist('granted')
            startClipboardMonitor(handleNewClipboardContent)
          }
        } catch {
          // Still denied - the UI shows a prompt.
        }
      }
    }

    const handleBlur = () => {
      stopClipboardMonitor()
    }

    if (document.hasFocus()) {
      handleFocus()
    }

    window.addEventListener('focus', handleFocus)
    window.addEventListener('blur', handleBlur)

    return () => {
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('blur', handleBlur)
      stopClipboardMonitor()
    }
  }, [clipboardPermission, handleNewClipboardContent, setClipboardPermissionWithPersist])

  // Actions write to the active store only: IndexedDB when signed out,
  // Firestore when signed in.
  const addItemAction = useCallback(async (text: string, tags?: string[]) => {
    if (!text.trim()) return
    const newItem: ClipboardItem = {
      id: generateClipboardID(),
      text: text.trim(),
      timestamp: Date.now(),
      source: user ? 'synced' : 'local',
      bookmarked: false,
      tags: tags ?? [],
    }

    if (user) {
      await saveItemToCloud(user.uid, newItem)
    } else {
      await addItem(newItem)
    }
    upsertItem(newItem)
  }, [user, upsertItem])

  const updateItemAction = useCallback(async (id: string, text: string, tags?: string[]) => {
    if (!text.trim()) return
    const existing = itemsRef.current.find((i) => i.id === id)
    if (!existing) throw new Error('Item not found')
    const updated: ClipboardItem = {
      ...existing,
      text: text.trim(),
      tags: tags ?? existing.tags,
      timestamp: Date.now(),
      source: user ? 'synced' : 'local',
    }

    if (user) {
      await saveItemToCloud(user.uid, updated)
    } else {
      await updateItem(id, updated.text, updated.tags)
    }
    upsertItem(updated)
  }, [user, upsertItem])

  const deleteItemAction = useCallback(async (id: string) => {
    if (user) {
      await deleteItemFromCloud(user.uid, id)
    } else {
      await deleteItem(id)
    }
    setItems((prev) => prev.filter((item) => item.id !== id))
  }, [user])

  const copyItemAction = useCallback(async (text: string) => {
    await writeClipboard(text)
    setLastClipboardText(text)
  }, [])

  const clearHistoryAction = useCallback(async () => {
    // Snapshot the current clipboard first so the clipboard monitor (which
    // polls every second) doesn't re-add the current clipboard content after
    // we clear items but before lastClipboardText is updated.
    try {
      const text = await readClipboard()
      if (text) setLastClipboardText(text)
    } catch {
      // Ignore - clipboard permission may not be granted or insecure context.
    }

    try {
      if (user) {
        await clearItemsFromCloud(user.uid)
      } else {
        await clearAllItems()
      }
      setItems([])
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (user) {
        setSyncError(`Cloud clear failed: ${msg}`)
      } else {
        setError('Failed to clear clipboard history')
      }
      console.error('Failed to clear history:', e)
    }
  }, [user])

  const clearAllBookmarksAction = useCallback(async () => {
    // Snapshot the current clipboard first so the clipboard monitor
    // (which polls every second) doesn't re-add clipboard content
    // after we clear bookmarked items but before lastClipboardText is updated.
    try {
      const text = await readClipboard()
      if (text) setLastClipboardText(text)
    } catch {
      // Ignore - clipboard permission may not be granted or insecure context.
    }

    const bookmarked = items.filter((item) => item.bookmarked)
    try {
      for (const item of bookmarked) {
        if (user) {
          await deleteItemFromCloud(user.uid, item.id)
        } else {
          await deleteItem(item.id)
        }
      }
      setItems((prev) => prev.filter((item) => !item.bookmarked))
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (user) {
        setSyncError(`Cloud clear failed: ${msg}`)
      } else {
        setError('Failed to clear bookmarks')
      }
      console.error('Failed to clear bookmarks:', e)
    }
  }, [user, items])

  const toggleBookmarkAction = useCallback(async (id: string) => {
    const existing = itemsRef.current.find((i) => i.id === id)
    if (!existing) throw new Error('Item not found')
    const updated: ClipboardItem = {
      ...existing,
      bookmarked: !existing.bookmarked,
      timestamp: Date.now(),
      source: user ? 'synced' : 'local',
    }

    if (user) {
      await saveItemToCloud(user.uid, updated)
    } else {
      await toggleBookmark(id)
    }
    upsertItem(updated)
  }, [user, upsertItem])

  const setTagsAction = useCallback(async (id: string, tags: string[]) => {
    const existing = itemsRef.current.find((i) => i.id === id)
    if (!existing) throw new Error('Item not found')
    const updated: ClipboardItem = {
      ...existing,
      tags,
      timestamp: Date.now(),
      source: user ? 'synced' : 'local',
    }

    if (user) {
      await saveItemToCloud(user.uid, updated)
    } else {
      await setTags(id, tags)
    }
    upsertItem(updated)
  }, [user, upsertItem])

  return (
    <ClipboardContext.Provider
      value={{
        items,
        isLoading,
        error,
        syncError,
        clipboardPermission,
        requestClipboardAccess,
        addItem: addItemAction,
        updateItem: updateItemAction,
        deleteItem: deleteItemAction,
        copyItem: copyItemAction,
        clearHistory: clearHistoryAction,
        clearAllBookmarks: clearAllBookmarksAction,
        toggleBookmark: toggleBookmarkAction,
        setTags: setTagsAction,
      }}
    >
      {children}
    </ClipboardContext.Provider>
  )
}

export function useClipboard() {
  const context = useContext(ClipboardContext)
  if (!context) {
    throw new Error('useClipboard must be used within a ClipboardProvider')
  }
  return context
}
