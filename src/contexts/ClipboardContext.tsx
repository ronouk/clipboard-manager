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
  syncItemsToCloud,
  pullItemsFromCloud,
  deleteItemFromCloud,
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
  const { user } = useAuth()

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

  // Signature of last item set pushed to cloud, used to skip redundant pushes.
  const lastPushSigRef = useRef<string>('')

  // Flag to skip pushing when a change came from the cloud snapshot.
  const fromCloudRef = useRef(false)

  // Flag to suppress cloud subscription merges while a full clear is in progress.
  const isClearingRef = useRef(false)

  // Persist items to IndexedDB so local db operations (toggleBookmark, setTags,
  // updateItem) can find items that originated from the cloud. Cloud items pulled
  // via pullItemsFromCloud or onSnapshot live in React state but are not written
  // to IndexedDB unless persisted here.
  const persistItemsToLocalDB = useCallback(
    async (items: ClipboardItem[]) => {
      for (const item of items) {
        try {
          await addItem(item)
        } catch {
          // Ignore individual write failures; not fatal for sync.
        }
      }
    },
    [addItem],
  )

  // Cloud-items ref for the real-time subscription.
  const cloudItemsRef = useRef<ClipboardItem[]>([])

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

  const loadItems = useCallback(async () => {
    try {
      setIsLoading(true)
      const localItems = await getAllItems()
      setItems(localItems)
      setError(null)
    } catch (e) {
      setError('Failed to load clipboard history')
      console.error(e)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadItems()
  }, [loadItems])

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
      await addItem(newItem)
      setItems((prev) => [newItem, ...prev])
    } catch (e) {
      console.error('Failed to add clipboard item:', e)
    }
  }, [])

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

  // Tracks whether we've seeded the clipboard baseline after mount. The first
  // focus only records the current clipboard (without adding it) so a page
  // refresh never re-adds the same item.
  const seededRef = useRef(false)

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
  }, [clipboardPermission, handleNewClipboardContent])

  // When the user signs in, pull cloud items and merge with local.
  useEffect(() => {
    let cancelled = false

    const handleSignIn = async () => {
      if (!user) return

      try {
        const cloudItems = await pullItemsFromCloud(user.uid)
        if (cancelled) return

        const localItems = await getAllItems()
        if (cancelled) return

        // Merge: newer timestamp wins for same id; add cloud-only items.
        const merged = [...localItems]
        for (const cloudItem of cloudItems) {
          const existing = merged.find((i) => i.id === cloudItem.id)
          if (!existing) {
            merged.push(cloudItem)
          } else if (
            cloudItem.timestamp &&
            cloudItem.timestamp > (existing.timestamp || 0)
          ) {
            const idx = merged.indexOf(existing)
            if (idx >= 0) {
              merged[idx] = { ...cloudItem, source: 'synced' }
            }
          }
        }

        merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        setItems(merged)
        // Persist merged items to IndexedDB so local db operations (toggle,
        // tags, edit) can find items that originated from the cloud.
        await persistItemsToLocalDB(merged)
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        setSyncError(`Cloud sync error: ${msg}`)
        console.error('Failed to pull cloud items:', e)
      }
    }

    handleSignIn()

    return () => {
      cancelled = true
    }
  }, [user, persistItemsToLocalDB])

  // Subscribe to real-time cloud changes so items from other devices appear
  // live instead of waiting for a manual sync. Cloud wins on timestamp.
  useEffect(() => {
    if (!user) return

    let unsubscribe: (() => void) | null = null

    const start = async () => {
      unsubscribe = subscribeToCloud(user.uid, async (cloudItems) => {
        cloudItemsRef.current = cloudItems
        fromCloudRef.current = true

        // Merge cloud items with local: cloud wins on timestamp.
        const local = itemsRef.current
        const merged = [...local]
        for (const cloudItem of cloudItems) {
          // Skip merge while clearing all items to prevent re-adding just-deleted items.
          if (isClearingRef.current) return
          const existing = merged.find((i) => i.id === cloudItem.id)
          if (!existing) {
            merged.push(cloudItem)
          } else if (
            cloudItem.timestamp &&
            cloudItem.timestamp > (existing.timestamp || 0)
          ) {
            const idx = merged.indexOf(existing)
            if (idx >= 0) {
              merged[idx] = { ...cloudItem, source: 'synced' }
            }
          }
        }
        merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        setItems(merged)
        // Persist merged items to IndexedDB so local db operations work on
        // items that originated from the cloud.
        await persistItemsToLocalDB(merged)
        // Mark this signature as already-synced so the push effect doesn't
        // echo the just-received cloud data back to the cloud (avoids a loop).
        lastPushSigRef.current = merged
          .map((i) => i.id + ':' + i.timestamp + ':' + (i.bookmarked ? '1' : '0') + ':' + (i.tags?.join(',') || ''))
          .join('|')
        fromCloudRef.current = false
      })
    }

    start()

    return () => {
      unsubscribe?.()
    }
  }, [user, persistItemsToLocalDB])

  // Push local changes to the cloud whenever items change and user is signed in.
  // Debounced + signature-checked so it doesn't block the UI or re-push unchanged data.
  useEffect(() => {
    if (!user) return
    if (items.length === 0) return
    if (fromCloudRef.current) return // Don't echo cloud changes back.

    const sig = items.map((i) => i.id + ':' + i.timestamp + ':' + (i.bookmarked ? '1' : '0') + ':' + (i.tags?.join(',') || '')).join('|')
    if (sig === lastPushSigRef.current) return

    const t = setTimeout(async () => {
      try {
        await syncItemsToCloud(items, user.uid)
        lastPushSigRef.current = sig
        setSyncError(null)
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        setSyncError(`Cloud sync error: ${msg}`)
        console.error('Failed to sync items to cloud:', e)
      }
    }, 300)

    return () => clearTimeout(t)
  }, [items, user])

  const addItemAction = async (text: string, tags?: string[]) => {
    if (!text.trim()) return

    const newItem: ClipboardItem = {
      id: generateClipboardID(),
      text: text.trim(),
      timestamp: Date.now(),
      source: user ? 'synced' : 'local',
      bookmarked: false,
      tags: tags ?? [],
    }

    await addItem(newItem)
    setItems((prev) => [newItem, ...prev])
  }

  const updateItemAction = async (id: string, text: string, tags?: string[]) => {
    if (!text.trim()) return
    await updateItem(id, text.trim(), tags)
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, text: text.trim(), tags: tags ?? item.tags, timestamp: Date.now() }
          : item,
      ),
    )
  }

  const deleteItemAction = async (id: string) => {
    await deleteItem(id)
    if (user) {
      try {
        await deleteItemFromCloud(user.uid, id)
      } catch (e) {
        console.error('Failed to delete item from cloud:', e)
      }
    }
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  const copyItemAction = async (text: string) => {
    await writeClipboard(text)
    setLastClipboardText(text)
  }

  const clearHistoryAction = async () => {
    // Suppress cloud subscription merges while clearing, so just-deleted
    // cloud items don't get re-added to state/IndexedDB.
    isClearingRef.current = true
    try {
      // Snapshot the current clipboard first so the clipboard monitor (which
      // polls every second) doesn't re-add the current clipboard content after
      // we clear items but before lastClipboardText is updated.
      try {
        const text = await readClipboard()
        if (text) setLastClipboardText(text)
      } catch {
        // Ignore - clipboard permission may not be granted or insecure context.
      }

      await clearAllItems()
      setItems([])
      if (user) {
        try {
          // Delete all cloud items for this user.
          const firestoreItems = await pullItemsFromCloud(user.uid)
          for (const item of firestoreItems) {
            await deleteItemFromCloud(user.uid, item.id)
          }
        } catch (e) {
          console.error('Failed to clear cloud items:', e)
        }
      }
    } finally {
      isClearingRef.current = false
    }
  }

  const clearAllBookmarksAction = async () => {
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
    for (const item of bookmarked) {
      await deleteItem(item.id)
      if (user) {
        try {
          await deleteItemFromCloud(user.uid, item.id)
        } catch (e) {
          console.error('Failed to delete bookmarked item from cloud:', e)
        }
      }
    }
    setItems((prev) => prev.filter((item) => !item.bookmarked))
  }

  const toggleBookmarkAction = async (id: string) => {
    await toggleBookmark(id)
    // Use functional update to avoid stale closure issues.
    setItems((prev) => {
      return prev.map((item) =>
        item.id === id
          ? { ...item, bookmarked: !item.bookmarked, timestamp: Date.now() }
          : item,
      )
    })
    // Cloud push is handled by the debounced items effect (same path as addItem),
    // which always syncs the current state with fresh timestamps. Refreshing
    // timestamp here keeps React state in sync with IndexedDB (db.ts sets
    // timestamp: Date.now()) so the pushed item wins the timestamp merge on
    // other devices instead of being rejected as stale.
  }

  const setTagsAction = async (id: string, tags: string[]) => {
    await setTags(id, tags)
    // Use functional update to avoid stale closure issues.
    setItems((prev) => {
      return prev.map((item) =>
        item.id === id ? { ...item, tags, timestamp: Date.now() } : item,
      )
    })
    // Cloud push is handled by the debounced items effect (same path as addItem),
    // which always syncs the current state with fresh timestamps. Refreshing
    // timestamp here keeps React state in sync with IndexedDB (db.ts sets
    // timestamp: Date.now()) so the pushed item wins the timestamp merge on
    // other devices instead of being rejected as stale.
  }

  const syncNowAction = async () => {
    if (!user) return
    try {
      setSyncError(null)
      // Push local -> cloud
      await syncItemsToCloud(itemsRef.current, user.uid)
      lastPushSigRef.current = itemsRef.current.map((i) => i.id + ':' + i.timestamp + ':' + (i.bookmarked ? '1' : '0') + ':' + (i.tags?.join(',') || '')).join('|')
      // Pull cloud -> local (merge)
      const cloudItems = await pullItemsFromCloud(user.uid)
      const localItems = await getAllItems()
      const merged = [...localItems]
      for (const cloudItem of cloudItems) {
        const existing = merged.find((i) => i.id === cloudItem.id)
        if (!existing) {
          merged.push(cloudItem)
        } else if (
          cloudItem.timestamp &&
          cloudItem.timestamp > (existing.timestamp || 0)
        ) {
          const idx = merged.indexOf(existing)
          if (idx >= 0) {
            merged[idx] = { ...cloudItem, source: 'synced' }
          }
        }
      }
      merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      setItems(merged)
      // Persist merged items to IndexedDB so local db operations work on
      // items that originated from the cloud.
      await persistItemsToLocalDB(merged)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setSyncError(`Cloud sync error: ${msg}`)
      console.error('Manual sync failed:', e)
    }
  }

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
        syncNow: syncNowAction,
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
