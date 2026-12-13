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

  // Last clipboard text we have handled, kept in memory only. It must not be
  // persisted: a stored value survives item deletion, and the dedup check
  // would then silently swallow a genuine re-copy of the same text.
  const lastSeenTextRef = useRef('')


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

  const handleNewClipboardContent = useCallback(async (
    text: string,
    force = false,
  ) => {
    if (!text.trim()) return
    // Polling reports the current clipboard every tick — ignore unchanged
    // text. A forced report comes from a real clipboardchange event (the
    // user copied again), so identical text must go through: the item may
    // have been deleted from the list since we last saw that text. A
    // deleted current item no longer matches here because deleting it
    // cleared the clipboard (see deleteItemAction).
    if (!force && text === lastSeenTextRef.current) return
    lastSeenTextRef.current = text

    // Text already in the list: don't add a duplicate. Bring the existing
    // item back to the front by refreshing its timestamp. Bookmark and
    // tags stay as they are.
    const existingIndex = itemsRef.current.findIndex((i) => i.text === text)
    if (existingIndex === 0) return
    if (existingIndex > 0) {
      const existing = itemsRef.current[existingIndex]
      const bumped: ClipboardItem = { ...existing, timestamp: Date.now() }
      try {
        if (userRef.current) {
          await saveItemToCloud(userRef.current.uid, bumped)
        } else {
          await updateItem(bumped.id, bumped.text, bumped.tags)
        }
        upsertItem(bumped)
      } catch (e) {
        console.error('Failed to refresh clipboard item:', e)
      }
      return
    }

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
          if (text) lastSeenTextRef.current = text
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
        // Check immediately on return instead of waiting for the next poll
        // tick. One retry covers a read that races the focus transition.
        const text = await captureClipboardNow(handleNewClipboardContent)
        if (!text) {
          await new Promise((resolve) => setTimeout(resolve, 250))
          await captureClipboardNow(handleNewClipboardContent)
        }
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

    if (document.hasFocus()) {
      handleFocus()
    }

    // No blur handler: the monitor stays alive while unfocused so
    // clipboardchange stays registered. Polling skips unfocused reads
    // on its own.
    window.addEventListener('focus', handleFocus)

    return () => {
      window.removeEventListener('focus', handleFocus)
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
    const existing = itemsRef.current.find((i) => i.id === id)
    if (user) {
      await deleteItemFromCloud(user.uid, id)
    } else {
      await deleteItem(id)
    }
    setItems((prev) => prev.filter((item) => item.id !== id))
    // If the deleted text is what's on the clipboard right now, clear the
    // clipboard too. Polling then reads empty after a plain leave-and-
    // return (nothing resurrects), while a genuine re-copy in the source
    // app differs from the cleared state and is captured — even across a
    // page refresh, because the cleared clipboard seeds as empty.
    if (existing) {
      const clip =
        existing.text === lastSeenTextRef.current
          ? existing.text
          : await readClipboard()
      if (existing.text === clip) {
        await writeClipboard('')
        lastSeenTextRef.current = ''
      }
    }
  }, [user])

  const copyItemAction = useCallback(async (text: string) => {
    await writeClipboard(text)
    lastSeenTextRef.current = text
  }, [])

  const clearHistoryAction = useCallback(async () => {
    // Record the current clipboard text first so the clipboard monitor
    // (which polls every second) doesn't re-add it right after we clear.
    try {
      const text = await readClipboard()
      if (text) lastSeenTextRef.current = text
    } catch {
      // Ignore - clipboard permission may not be granted or insecure context.
    }

    if (
      lastSeenTextRef.current &&
      itemsRef.current.some((i) => i.text === lastSeenTextRef.current)
    ) {
      await writeClipboard('')
      lastSeenTextRef.current = ''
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
      throw e
    }
  }, [user])

  const clearAllBookmarksAction = useCallback(async () => {
    // Record the current clipboard text first so the clipboard monitor
    // (which polls every second) doesn't re-add it right after we clear.
    try {
      const text = await readClipboard()
      if (text) lastSeenTextRef.current = text
    } catch {
      // Ignore - clipboard permission may not be granted or insecure context.
    }

    const bookmarked = items.filter((item) => item.bookmarked)
    if (bookmarked.some((i) => i.text === lastSeenTextRef.current)) {
      await writeClipboard('')
      lastSeenTextRef.current = ''
    }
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
