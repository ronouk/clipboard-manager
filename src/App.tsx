import { useState, useCallback, useMemo, useEffect } from 'react'
import {
  Copy,
  Pencil,
  LogOut,
  Moon,
  Sun,
  Info,
  ShieldCheck,
  HardDrive,
  Cloud,
  Clock,
  Bookmark,
  Search,
  Tag,
  X,
  Plus,
} from 'lucide-react'
import { useClipboard } from './contexts/ClipboardContext'
import { useAuth } from './contexts/AuthContext'
import { useTheme } from './contexts/ThemeContext'
import { ClipboardItemCard } from './components/ClipboardItemCard'
import { TagDialog } from './components/TagDialog'
import { Toast } from './components/Toast'
import type { ClipboardItem } from './types'
import { isSecureContext } from './services/clipboard-service'
import { isUrl } from './utils/format'

type Page = 'home' | 'bookmarks' | 'about'

// ========== Add Item Dialog ==========
function AddItemDialog({
  open,
  onClose,
  onSave,
}: {
  open: boolean
  onClose: () => void
  onSave: (text: string, tags: string[]) => void
}) {
  const [text, setText] = useState('')
  const [inputTags, setInputTags] = useState('')
  const [itemTags, setItemTags] = useState<string[]>([])

  const addTag = () => {
    const tag = inputTags.trim().toLowerCase()
    if (!tag || itemTags.includes(tag)) {
      setInputTags('')
      return
    }
    setItemTags([...itemTags, tag])
    setInputTags('')
  }

  const removeTag = (tag: string) => {
    setItemTags(itemTags.filter((t) => t !== tag))
  }

  if (!open) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="add-item-title">
      <div onClick={onClose} aria-hidden="true" />
      <div>
        <div>
          <h2 id="add-item-title">Add item manually</h2>
          <p>Type text below to save it as a new clipboard item.</p>
        </div>
        <div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="Paste or type text here..."
            autoFocus
          />
          {itemTags.length > 0 && (
            <div>
              {itemTags.map((tag) => (
                <div key={tag}>
                  <span>{tag}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      removeTag(tag)
                    }}
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div>
            <div>
              <input
                value={inputTags}
                onChange={(e) => setInputTags(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addTag()
                }}
                placeholder="Add a tag and press Enter"
              />
              <button
                onClick={addTag}
                disabled={!inputTags.trim() || itemTags.includes(inputTags.trim().toLowerCase())}
              >
                <Plus />
                <span>Add</span>
              </button>
            </div>
            <p>Tags help you filter items later. Tap a tag on any item card to see all items with that tag.</p>
          </div>
          <div>
            <button onClick={onClose}>Cancel</button>
            <button
              onClick={() => {
                if (!text.trim()) return
                onSave(text.trim(), itemTags)
                onClose()
              }}
            >
              <Plus /> Add item
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ========== Edit Item Dialog ==========
function EditItemDialog({
  open,
  item,
  onClose,
  onSave,
}: {
  open: boolean
  item: { id: string; text: string; tags: string[] }
  onClose: () => void
  onSave: (text: string, tags: string[]) => void
}) {
  const [text, setText] = useState(item.text)
  const [inputTags, setInputTags] = useState('')
  const [itemTags, setItemTags] = useState(item.tags)

  useEffect(() => {
    setText(item.text)
    setItemTags(item.tags)
  }, [item.text, item.tags])

  const addTag = () => {
    const tag = inputTags.trim().toLowerCase()
    if (!tag || itemTags.includes(tag)) {
      setInputTags('')
      return
    }
    setItemTags([...itemTags, tag])
    setInputTags('')
  }

  const removeTag = (tag: string) => {
    setItemTags(itemTags.filter((t) => t !== tag))
  }

  if (!open) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="edit-item-title">
      <div onClick={onClose} aria-hidden="true" />
      <div>
        <div>
          <h2 id="edit-item-title">Edit item</h2>
        </div>
        <div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            autoFocus
          />
          {itemTags.length > 0 && (
            <div>
              {itemTags.map((tag) => (
                <div key={tag}>
                  <span>{tag}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      removeTag(tag)
                    }}
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div>
            <div>
              <input
                value={inputTags}
                onChange={(e) => setInputTags(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addTag()
                }}
                placeholder="Add a tag and press Enter"
              />
              <button
                onClick={addTag}
                disabled={!inputTags.trim() || itemTags.includes(inputTags.trim().toLowerCase())}
              >
                <Plus />
                <span>Add</span>
              </button>
            </div>
            <p>Tags help you filter items later. Tap a tag on any item card to see all items with that tag.</p>
          </div>
          <div>
            <button onClick={onClose}>Cancel</button>
            <button
              onClick={() => {
                if (!text.trim()) return
                onSave(text.trim(), itemTags)
                onClose()
              }}
            >
              <Plus /> Save changes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ========== Confirm Dialog ==========
function ConfirmDialog({
  open,
  title,
  message,
  onClose,
  onConfirm,
  confirmLabel = 'Delete',
}: {
  open: boolean
  title: string
  message: string
  onClose: () => void
  onConfirm: () => void
  confirmLabel?: string
}) {
  if (!open) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div onClick={onClose} aria-hidden="true" />
      <div>
        <div>
          <h2 id="confirm-title">{title}</h2>
        </div>
        <div>
          <p>{message}</p>
        </div>
        <div>
          <button onClick={onClose}>Cancel</button>
          <button onClick={() => { onClose(); onConfirm() }}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

// ========== Clipboard Confirm Dialog ==========
function ClipboardConfirmDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  if (!open) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="clipboard-confirm-title">
      <div onClick={onClose} aria-hidden="true" />
      <div>
        <div>
          <h2 id="clipboard-confirm-title">Grant clipboard access?</h2>
        </div>
        <div>
          <p>
            Allow Clipboard Manager to read your clipboard so copied items are
            captured automatically while the app is open. You can change this
            anytime in your browser settings.
          </p>
        </div>
        <div>
          <button onClick={onClose}>No</button>
          <button onClick={() => { onClose(); onConfirm() }}>
            <Copy /> Grant clipboard access
          </button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const {
    items,
    isLoading,
    clipboardPermission,
    requestClipboardAccess,
    addItem,
    updateItem,
    deleteItem,
    copyItem,
    clearHistory,
    toggleBookmark,
    setTags,
    syncError,
  } = useClipboard()
  const { user, signInWithGoogle, signOut } = useAuth()
  const { theme, resolvedTheme, setTheme } = useTheme()

  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [editingItemText, setEditingItemText] = useState('')
  const [editingItemTags, setEditingItemTags] = useState<string[]>([])
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'info' } | null>(null)
  const [tagDialogOpen, setTagDialogOpen] = useState(false)
  const [tagDialogItemId, setTagDialogItemId] = useState('')
  const [clipboardConfirmationOpen, setClipboardConfirmationOpen] = useState(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)

  const [aboutOpen, setAboutOpen] = useState<Page>(() => {
    try {
      const saved = localStorage.getItem('clipboard-manager:page')
      if (saved === 'bookmarks' || saved === 'about' || saved === 'home') {
        return saved as Page
      }
    } catch {
      // ignore
    }
    return 'home'
  })
  const [activeTag, setActiveTag] = useState<string | null>(() => {
    try {
      return localStorage.getItem('clipboard-manager:activeTag') || null
    } catch {
      return null
    }
  })
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    try {
      return localStorage.getItem('clipboard-manager:searchQuery') || ''
    } catch {
      return ''
    }
  })
  const [activeFilterType, setFilterType] = useState<'text' | 'url' | 'code' | null>(null)
  const insecureContext = !isSecureContext()

  useEffect(() => {
    try { localStorage.setItem('clipboard-manager:page', aboutOpen) } catch {}
  }, [aboutOpen])
  useEffect(() => {
    try { localStorage.setItem('clipboard-manager:activeTag', activeTag || '') } catch {}
  }, [activeTag])
  useEffect(() => {
    try { localStorage.setItem('clipboard-manager:searchQuery', searchQuery) } catch {}
  }, [searchQuery])

  const showToast = useCallback(
    (message: string, type: 'success' | 'info' = 'success') => {
      setToast({ open: true, message, type })
      setTimeout(() => setToast(null), 3000)
    },
    [],
  )

  const goHome = useCallback(() => {
    setAboutOpen('home')
    setActiveTag(null)
    setSearchQuery('')
  }, [])

  const handleAddSave = useCallback(
    (text: string, tags: string[]) => {
      addItem(text, tags)
    },
    [addItem],
  )

  const handleEditSave = useCallback(
    (text: string, tags: string[]) => {
      if (editingItemId) {
        try {
          updateItem(editingItemId, text, tags)
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e)
          showToast(`Edit failed: ${msg}`, 'info')
          console.error('Edit failed:', e)
        }
      }
    },
    [editingItemId, updateItem, showToast],
  )

  const handleDelete = useCallback((id: string) => {
    setDeleteConfirmId(id)
  }, [])

  const handleConfirmDelete = useCallback(
    (id: string) => {
      try {
        deleteItem(id)
        showToast('Item deleted', 'info')
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        showToast(`Delete failed: ${msg}`, 'info')
        console.error('Delete failed:', e)
      }
      setDeleteConfirmId(null)
    },
    [deleteItem, showToast],
  )

  const handleClearHistory = useCallback(() => {
    setClearConfirmOpen(true)
  }, [])

  useEffect(() => {
    if (syncError) {
      showToast(syncError, 'info')
    }
  }, [syncError, showToast])

  const handleCopy = useCallback(
    async (text: string) => {
      await copyItem(text)
      showToast('Copied to clipboard', 'success')
    },
    [copyItem, showToast],
  )

  const handleSignIn = useCallback(
    async () => {
      try {
        await signInWithGoogle()
      } catch (e: any) {
        showToast(
          e?.message || 'Sign-in failed — add this domain to Firebase authorized domains.',
          'info',
        )
      }
    },
    [signInWithGoogle, showToast],
  )

  const handleGrantClipboard = useCallback(async () => {
    const granted = await requestClipboardAccess()
    if (!granted) {
      showToast('Clipboard access was not granted', 'info')
    }
  }, [requestClipboardAccess, showToast])

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return items.filter((item) => {
      if (aboutOpen === 'bookmarks' && !item.bookmarked) return false
      if (activeTag && !item.tags?.includes(activeTag)) return false
      if (activeFilterType) {
        if (activeFilterType === 'url' && !isUrl(item.text)) return false
        if (activeFilterType === 'code' && !/[\{\}\(\);=]/.test(item.text)) return false
        if (activeFilterType === 'text' && (isUrl(item.text) || /[\{\}\(\);=]/.test(item.text))) return false
      }
      if (q && !item.text.toLowerCase().includes(q) && !item.tags?.some((t) => t.includes(q))) return false
      return true
    })
  }, [items, aboutOpen, activeTag, searchQuery, activeFilterType])

  if (isLoading) {
    return (
      <div>
        <div>
          <div>
            <Moon aria-hidden="true" />
          </div>
          <span>Loading…</span>
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <header>
        <div>
          <button
            onClick={goHome}
            aria-label="Go to clipboard home"
          >
            <div>
              <Copy />
            </div>
            <div>
              <h1>Clipboard Manager</h1>
            </div>
          </button>

          <div>
            <button
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun />
              ) : (
                <Moon />
              )}
            </button>

            <button
              onClick={() => {
                const next = aboutOpen === 'bookmarks' ? 'home' : 'bookmarks'
                setAboutOpen(next)
              }}
              aria-label="Bookmarks"
              aria-pressed={aboutOpen === 'bookmarks'}
            >
              <Bookmark />
              <span>Bookmarks</span>
            </button>

            {user ? (
              <div>
                <img
                  src={user.photoURL || ''}
                  alt={user.displayName || 'User'}
                  onError={(e) => {
                    e.currentTarget.src = ''
                  }}
                />
                <button
                  onClick={signOut}
                  title="Sign out"
                >
                  <LogOut />
                </button>
              </div>
            ) : (
              <button
                onClick={handleSignIn}
                title="Sign in with Google"
              >
                <span>👤</span>
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Search Bar */}
      <div>
        <div>
          <div>
            <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search clipboard history…"
            />
            {searchQuery.length > 0 && (
              <button
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>
          <div>
            <button
              onClick={() => setFilterType(null)}
              aria-pressed={!activeFilterType}
            >
              All
            </button>
            <button
              onClick={() => setFilterType('text')}
              aria-pressed={activeFilterType === 'text'}
            >
              Text
            </button>
            <button
              onClick={() => setFilterType('url')}
              aria-pressed={activeFilterType === 'url'}
            >
              URL
            </button>
            <button
              onClick={() => setFilterType('code')}
              aria-pressed={activeFilterType === 'code'}
            >
              Code
            </button>
          </div>
        </div>
      </div>

      <main>
        {aboutOpen !== 'about' && (
          <>
            {/* Active tag filter banner */}
            {activeTag && (
              <div>
                <span>Showing items tagged “{activeTag}”</span>
                <button onClick={() => setActiveTag(null)}>Back</button>
              </div>
            )}

            {/* Clipboard permission prompts */}
            {!aboutOpen && clipboardPermission !== 'granted' && insecureContext && (
              <div>
                <Info aria-hidden="true" />
                <div>
                  <h3>Secure origin required</h3>
                  <p>
                    Clipboard auto-capture requires a secure origin (https:// or localhost).
                    This page is served over HTTP on a LAN IP, so the browser blocks clipboard access.
                  </p>
                </div>
              </div>
            )}
            {!aboutOpen && clipboardPermission !== 'granted' && !insecureContext && (
              <div>
                <Info aria-hidden="true" />
                <div>
                  <h3>Enable auto-capture</h3>
                  <p>
                    Grant clipboard permission so items you copy are captured automatically while the app is open.
                  </p>
                  <button onClick={() => setClipboardConfirmationOpen(true)}>
                    <Copy /> Grant clipboard access
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* About page */}
        {aboutOpen === 'about' ? (
          <div>
            <div>
              <HardDrive aria-hidden="true" />
            </div>
            <h2>About Clipboard Manager</h2>
            <p>
              Clipboard Manager is your local-first clipboard companion — saving every
              copied item securely in your browser so nothing ever slips away.
            </p>

            <div>
              <div>
                <div>
                  <HardDrive aria-hidden="true" />
                </div>
                <h3>Local-first storage</h3>
                <p>
                  Every copied item is stored securely in your browser's local storage. Nothing leaves your device unless you choose to sign in to enable cloud sync.
                </p>
                </div>
                <div>
                  <div>
                    <Cloud aria-hidden="true" />
                  </div>
                  <h3>Sync across devices</h3>
                  <p>
                    Sign in with Google to enable cloud sync. Your clipboard history will be securely synced across all your devices so you can access it anywhere.
                  </p>
                </div>
                <div>
                  <div>
                    <Clock aria-hidden="true" />
                  </div>
                  <h3>Auto-capture</h3>
                  <p>
                    Items you copy are captured automatically while the app is open. Grant clipboard permission when prompted to enable auto-capture.
                  </p>
                </div>
                <div>
                  <div>
                    <Pencil aria-hidden="true" />
                  </div>
                  <h3>Add manually</h3>
                  <p>
                    Add any text to your clipboard history with a single tap — perfect for notes, links, or anything you want to keep handy.
                  </p>
                </div>
                <div>
                  <div>
                    <Bookmark aria-hidden="true" />
                  </div>
                  <h3>Bookmarks</h3>
                  <p>
                    Mark your most important items as bookmarks to keep them front and center whenever you need them.
                  </p>
                </div>
                <div>
                  <div>
                    <Tag aria-hidden="true" />
                  </div>
                  <h3>Tags</h3>
                  <p>
                    Tag items with keywords to organize your clipboard history and find anything in seconds.
                  </p>
                </div>
                <div>
                  <div>
                    <Search aria-hidden="true" />
                  </div>
                  <h3>Instant search</h3>
                  <p>
                    Search your clipboard history in real time — results update as you type, so you'll never lose track of what you copied.
                  </p>
                </div>
            </div>

            <button onClick={() => setAboutOpen('home')}>
              Back to clipboard
            </button>
          </div>
        ) : (
          <>
            {/* Empty state */}
            {filteredItems.length === 0 && (
              <div>
                <div>
                  <div>
                    <Copy aria-hidden="true" />
                  </div>
                  <div>
                    <Pencil aria-hidden="true" />
                  </div>
                </div>
                <h2>
                  {aboutOpen === 'bookmarks'
                    ? 'No bookmarked items yet'
                    : activeTag
                      ? `No items tagged "${activeTag}"`
                      : 'No clipboard history yet'}
                </h2>
                <p>Copied items will appear here automatically while the app is open.</p>
                <div>
                  <button onClick={() => setAddDialogOpen(true)}>
                    <Pencil /> Add manually
                  </button>
                  <button onClick={() => setAboutOpen('about')}>
                    <Info /> About
                  </button>
                </div>
              </div>
            )}

            {/* Items list */}
            {filteredItems.length > 0 && (
              <div>
                {filteredItems.map((item) => (
                  <ClipboardItemCard
                    key={item.id}
                    item={item as ClipboardItem}
                    onCopy={(e) => {
                      if (e) e.stopPropagation()
                      handleCopy(item.text)
                    }}
                    onEdit={() => {
                      setEditingItemText(item.text)
                      setEditingItemId(item.id)
                      setEditingItemTags(item.tags ?? [])
                      setEditDialogOpen(true)
                    }}
                    onDelete={() => {
                      handleDelete(item.id)
                    }}
                    onToggleBookmark={() => toggleBookmark(item.id)}
                    onTagClick={(tag) => setActiveTag(tag)}
                  />
                ))}
              </div>
            )}

            <button onClick={handleClearHistory}>
              Clear all history
            </button>
          </>
        )}
      </main>

      {/* Footer */}
      <footer>
        <div>
          <div>
            <ShieldCheck aria-hidden="true" />
            <span>
              Local-first storage{user ? ' • Cloud sync enabled' : ' • Sign in to enable cloud sync'}
            </span>
          </div>
          <div>
            <button onClick={() => setAboutOpen('about')}>About</button>
            <span>•</span>
            <span>v1.0.0</span>
            <span>•</span>
            <span>PWA ready</span>
          </div>
        </div>
      </footer>

      {/* FAB */}
      <button
        onClick={() => setAddDialogOpen(true)}
        aria-label="Add clipboard item"
        title="Add clipboard item"
      >
        <Plus />
      </button>

      <AddItemDialog
        open={addDialogOpen}
        onClose={() => setAddDialogOpen(false)}
        onSave={handleAddSave}
      />
      <EditItemDialog
        open={editDialogOpen}
        item={{ id: editingItemId || '', text: editingItemText, tags: editingItemTags }}
        onClose={() => {
          setEditDialogOpen(false)
          setEditingItemId(null)
          setEditingItemText('')
          setEditingItemTags([])
        }}
        onSave={handleEditSave}
      />
      <TagDialog
        open={tagDialogOpen}
        currentTags={items.find((i) => i.id === tagDialogItemId)?.tags ?? []}
        onClose={() => {
          setTagDialogOpen(false)
          setTagDialogItemId('')
        }}
        onSave={(tags) => {
          setTags(tagDialogItemId, tags)
          setTagDialogOpen(false)
          setTagDialogItemId('')
        }}
      />
      <ClipboardConfirmDialog
        open={clipboardConfirmationOpen}
        onClose={() => setClipboardConfirmationOpen(false)}
        onConfirm={handleGrantClipboard}
      />
      <ConfirmDialog
        open={deleteConfirmId !== null}
        title="Delete item?"
        message="This item will be removed from your clipboard history."
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={() => {
          if (deleteConfirmId) {
            handleConfirmDelete(deleteConfirmId)
          }
          setDeleteConfirmId(null)
        }}
        confirmLabel="Delete"
      />
      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear all history?"
        message="This will delete all clipboard items from your device and the cloud."
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          setClearConfirmOpen(false)
          clearHistory()
        }}
        confirmLabel="Clear all"
      />
      {toast && (
        <Toast
          open={toast.open}
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  )
}