import React from 'react'
import { useState, useCallback, useMemo, useEffect, useLayoutEffect, useRef } from 'react'
import {
  Copy,
  Pencil,
  LogOut,
  Moon,
  Sun,
  Info,
  Search,
  ShieldCheck,
  History,
  Cloud,
  Clock,
  Bookmark,
  Tag,
  X,
  Plus,
  MoreVertical,
  Trash2,
  Edit,
  Link,
  FileText,
  Check,
  ChevronDown,
  User,
} from 'lucide-react'
import { useClipboard } from './contexts/ClipboardContext'
import { useAuth } from './contexts/AuthContext'
import { useTheme } from './contexts/ThemeContext'
import { Toast } from './components/Toast'
import type { ClipboardItem } from './types'
import { isSecureContext } from './services/clipboard-service'
import { isUrl } from './utils/format'

type Page = 'home' | 'bookmarks' | 'about'

// ========== Pen Icon (Font Awesome pen-to-square) ==========
// Exact path data from https://fontawesome.com/icons/classic/solid/pen-to-square
// Light mode: #22c55e, Dark mode: #111827 (text-on-accent)
function PenIcon({ className, fill }: { className?: string; fill?: string }) {
  const { resolvedTheme } = useTheme()
  return (
    <svg viewBox="0 0 640 640" className={className} fill="none">
      <path
        fill={fill || (resolvedTheme === 'dark' ? '#111827' : '#22c55e')}
        d="M535.6 85.7C513.7 63.8 478.3 63.8 456.4 85.7L432 110.1L529.9 208L554.3 183.6C576.2 161.7 576.2 126.3 554.3 104.4L535.6 85.7zM236.4 305.7C230.3 311.8 225.6 319.3 222.9 327.6L193.3 416.4C190.4 425 192.7 434.5 199.1 441C205.5 447.5 215 449.7 223.7 446.8L312.5 417.2C320.7 414.5 328.2 409.8 334.4 403.7L496 241.9L398.1 144L236.4 305.7zM160 128C107 128 64 171 64 224L64 480C64 533 107 576 160 576L416 576C469 576 512 533 512 480L512 384C512 366.3 497.7 352 480 352C462.3 352 448 366.3 448 384L448 480C448 497.7 433.7 512 416 512L160 512C142.3 512 128 497.7 128 480L128 224C128 206.3 142.3 192 160 192L256 192C273.7 192 288 177.7 288 160C288 142.3 273.7 128 256 128L160 128z"
      />
    </svg>
  )
}

// ========== Tooltip Component ==========
function Tooltip({ children, label }: { children: React.ReactElement; label: string }) {
  const [visible, setVisible] = useState(false)
  const showTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  const show = () => {
    if (hideTimeout.current) clearTimeout(hideTimeout.current)
    showTimeout.current = setTimeout(() => setVisible(true), 300)
  }

  const hide = () => {
    if (showTimeout.current) clearTimeout(showTimeout.current)
    hideTimeout.current = setTimeout(() => setVisible(false), 100)
  }

  return (
    <div
      className="relative inline-block"
      onMouseEnter={show}
      onMouseLeave={hide}
    >
      {React.cloneElement(children as React.ReactElement, {
        onMouseEnter: (e: React.MouseEvent) => { show(); children.props.onMouseEnter?.(e) },
        onMouseLeave: (e: React.MouseEvent) => { hide(); children.props.onMouseLeave?.(e) },
      })}
      {visible && (
        <div className="tooltip">
          {label}
        </div>
      )}
    </div>
  )
}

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
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="add-item-title">
      <div className="dialog-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="dialog-content">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-accent-light flex items-center justify-center text-accent shrink-0">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h2 id="add-item-title" className="text-lg font-semibold text-text-primary">
                Add item manually
              </h2>
              <p className="text-sm text-text-muted">
                Type text below to save it as a new clipboard item.
              </p>
            </div>
          </div>
          <div className="textarea-wrap">
            <textarea
              className="textarea border-none bg-transparent focus:ring-0 focus:border-transparent"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              placeholder="Paste or type text here..."
              autoFocus
            />
          </div>
          {itemTags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {itemTags.map((tag) => (
                <div key={tag} className="tag">
                  #{tag}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      removeTag(tag)
                    }}
                    aria-label={`Remove tag ${tag}`}
                    className="ml-2 p-1 hover:bg-text-muted/10 rounded"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4">
            <div className="flex gap-2">
              <input
                className="input flex-1"
                value={inputTags}
                onChange={(e) => setInputTags(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addTag()
                }}
                placeholder="Add a tag and press Enter"
              />
              <button
                className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={addTag}
                disabled={!inputTags.trim() || itemTags.includes(inputTags.trim().toLowerCase())}
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
            <p className="mt-1 text-xs text-text-muted">
              Tags help you filter items later. Tap a tag on any item card to see all items with that tag.
            </p>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button
              className="btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={() => {
                if (!text.trim()) return
                onSave(text.trim(), itemTags)
                onClose()
              }}
              disabled={!text.trim()}
            >
              <Plus className="w-4 h-4" />
              <span>Add item</span>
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
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="edit-item-title">
      <div className="dialog-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="dialog-content">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-info-light flex items-center justify-center text-info shrink-0">
              <Pencil className="w-4 h-4" />
            </div>
            <div>
              <h2 id="edit-item-title" className="text-lg font-semibold text-text-primary">
                Edit item
              </h2>
            </div>
          </div>
          <div className="textarea-wrap">
            <textarea
              className="textarea border-none bg-transparent focus:ring-0 focus:border-transparent"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              autoFocus
            />
          </div>
          {itemTags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {itemTags.map((tag) => (
                <div key={tag} className="tag">
                  #{tag}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      removeTag(tag)
                    }}
                    aria-label={`Remove tag ${tag}`}
                    className="ml-2 p-1 hover:bg-text-muted/10 rounded"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4">
            <div className="flex gap-2">
              <input
                className="input flex-1"
                value={inputTags}
                onChange={(e) => setInputTags(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addTag()
                }}
                placeholder="Add a tag and press Enter"
              />
              <button
                className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={addTag}
                disabled={!inputTags.trim() || itemTags.includes(inputTags.trim().toLowerCase())}
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
            <p className="mt-1 text-xs text-text-muted">
              Tags help you filter items later. Tap a tag on any item card to see all items with that tag.
            </p>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={() => {
                if (!text.trim()) return
                onSave(text.trim(), itemTags)
                onClose()
              }}
              disabled={!text.trim()}
            >
              <Plus className="w-4 h-4" />
              <span>Save changes</span>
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
  destructive = false,
  icon: Icon = Trash2,
}: {
  open: boolean
  title: string
  message: string
  onClose: () => void
  onConfirm: () => void
  confirmLabel?: string
  destructive?: boolean
  icon?: React.ComponentType<{ className?: string }>
}) {
  if (!open) return null

  return (
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="dialog-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="dialog-content">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-danger-light flex items-center justify-center text-danger shrink-0">
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <h2 id="confirm-title" className="text-lg font-semibold text-text-primary">
                {title}
              </h2>
            </div>
          </div>
          <p className="text-sm text-text-secondary mb-6">{message}</p>
          <div className="flex justify-end gap-2">
            <button className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              className={`btn ${destructive ? 'btn-danger' : 'btn-primary'}`}
              onClick={() => { onClose(); onConfirm() }}
            >
              {confirmLabel}
            </button>
          </div>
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
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="clipboard-confirm-title">
      <div className="dialog-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="dialog-content">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-info-light flex items-center justify-center text-info shrink-0">
              <Copy className="w-4 h-4" />
            </div>
            <div>
              <h2 id="clipboard-confirm-title" className="text-lg font-semibold text-text-primary">
                Grant clipboard access?
              </h2>
            </div>
          </div>
          <p className="text-sm text-text-secondary mb-6">
            Allow Clipboard Manager to read your clipboard so copied items are captured automatically while
            the app is open. You can change this anytime in your browser settings.
          </p>
          <div className="flex justify-end gap-2">
            <button className="btn-secondary" onClick={onClose}>
              No
            </button>
            <button className="btn-primary" onClick={() => { onClose(); onConfirm() }}>
              <Copy className="w-4 h-4" />
              Grant clipboard access
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ========== About Page ==========
function AboutPage({
  goHome,
}: {
  goHome: () => void
}) {
  const features = [
    {
      icon: ShieldCheck,
      title: 'Local-first storage',
      hoverColor: 'hover:bg-blue-50 dark:hover:bg-blue-900/10',
      description:
        'Every item you copy while signed out is stored securely in your browser\'s IndexedDB — only on this device. Local items never cross into the cloud, even if you sign in later.',
    },
    {
      icon: Cloud,
      title: 'Cloud storage',
      hoverColor: 'hover:bg-green-50 dark:hover:bg-green-900/10',
      description:
        'Sign in with Google to store items in the cloud and reach them across your devices. Local items stay local and cloud items stay in the cloud — nothing crosses between them when you sign in or out.',
    },
    {
      icon: Clock,
      title: 'Auto-capture',
      hoverColor: 'hover:bg-purple-50 dark:hover:bg-purple-900/10',
      description:
        'Items you copy are captured automatically while the app is open. Just grant clipboard permission when prompted, and every copy lands in your history without you lifting a finger.',
    },
    {
      icon: Pencil,
      title: 'Add manually',
      hoverColor: 'hover:bg-orange-50 dark:hover:bg-orange-900/10',
      description:
        'Add any text to your clipboard history with a single tap — perfect for notes, links, code snippets, or anything you want to keep handy and reuse later.',
    },
    {
      icon: Bookmark,
      title: 'Bookmarks',
      hoverColor: 'hover:bg-red-50 dark:hover:bg-red-900/10',
      description:
        'Mark your most important items as bookmarks to keep them front and center. Bookmarked items stay pinned at the top so your frequently-used snippets are always one tap away.',
    },
    {
      icon: Tag,
      title: 'Tags',
      hoverColor: 'hover:bg-indigo-50 dark:hover:bg-indigo-900/10',
      description:
        'Tag items with keywords to organize your clipboard history. Click any tag to instantly see all items carrying that tag — find anything in seconds, no scrolling required.',
    },
    {
      icon: Search,
      title: 'Realtime search',
      hoverColor: 'hover:bg-pink-50 dark:hover:bg-pink-900/10',
      description:
        'Search your clipboard history in real time as you type. Instantly filter items by text, tags, or content — no waiting, no page reloads, just immediate results.',
    },
    {
      icon: History,
      title: 'Always at your fingertips',
      hoverColor: 'hover:bg-amber-50 dark:hover:bg-amber-900/10',
      description:
        'The most recently added item always appears first. Whenever you tag, bookmark, or edit an item, it instantly jumps back to the top — so whatever you\'re actively using stays front and center, exactly where you expect it.',
    },
  ]

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-8">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full border-[var(--color-accent)] bg-white dark:border-[var(--color-accent)] dark:bg-[var(--color-accent)] text-[var(--color-accent)] dark:text-[var(--color-text-inverse)] mb-4 shrink-0 transition-colors duration-200">
          <PenIcon className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-text-primary mb-2">About Clipboard Manager</h2>
        <p className="text-text-muted">
          Clipboard Manager is your local-first clipboard companion — saving every copied item
          securely in your browser so nothing ever slips away.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-2">
        {features.map((feature) => (
          <div
            key={feature.title}
            style={{ aspectRatio: 1, minHeight: 0 }}
            className={`feature-card card-hover p-3 sm:p-6 flex flex-col gap-3 group rounded-lg border border-[var(--color-border)] ${feature.hoverColor} overflow-hidden`}
          >
            <div className="w-10 h-10 rounded-lg bg-surface flex items-center justify-center transition-colors duration-200">
              <feature.icon className="w-6 h-6 text-[var(--color-accent)] group-hover:text-[var(--color-accent-hover)] transition-colors duration-200" />
            </div>
            <h3 className="font-semibold text-text-primary group-hover:text-[var(--color-accent)] transition-colors duration-200">
              {feature.title}
            </h3>
            <p className="text-sm text-text-muted leading-relaxed">
              {feature.description}
            </p>
          </div>
        ))}
      </div>

      <div className="flex justify-center pt-4">
        <button
          className="btn-secondary"
          onClick={goHome}
        >
          Back to clipboard
        </button>
      </div>
    </div>
  )
}

// ========== Item Card ==========
function ClipboardItemCard({
  item,
  onCopy,
  onEdit,
  onDelete,
  onToggleBookmark,
  onTagClick,
}: {
  item: ClipboardItem
  onCopy: (e?: React.MouseEvent) => void
  onEdit: () => void
  onDelete: () => void
  onToggleBookmark: () => void
  onTagClick: (tag: string) => void
}) {
  const [showMenu, setShowMenu] = useState(false)
  const [copied, setCopied] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const textWrapRef = useRef<HTMLDivElement>(null)
  const heightAnimPendingRef = useRef(false)
  const [textHeight, setTextHeight] = useState<number | undefined>(undefined)
  const [animateTextHeight, setAnimateTextHeight] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuPanelRef = useRef<HTMLDivElement>(null)
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [isMenuPositionedUpward, setMenuPositionedUpward] = useState(false)

  useEffect(() => {
    function handleClickOutside(e: globalThis.MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current)
    }
  }, [])

  useLayoutEffect(() => {
    if (!showMenu || !menuRef.current) return
    const panel = menuPanelRef.current
    const cardRect = menuRef.current.getBoundingClientRect()
    const menuHeight = panel ? panel.getBoundingClientRect().height : 160
    const spaceBelow = window.innerHeight - cardRect.bottom
    const shouldGoUp = spaceBelow < menuHeight + 8
    setMenuPositionedUpward(shouldGoUp)
  }, [showMenu])

  const handleCopy = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    onCopy()
    setCopied(true)
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current)
    copyTimeoutRef.current = setTimeout(() => setCopied(false), 1600)
  }

  const handleToggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsExpanded((prev) => !prev)
      return
    }
    const el = textWrapRef.current
    if (el) {
      setTextHeight(el.offsetHeight)
      setAnimateTextHeight(false)
      heightAnimPendingRef.current = true
    }
    setIsExpanded((prev) => !prev)
  }

  useLayoutEffect(() => {
    if (!heightAnimPendingRef.current) return
    heightAnimPendingRef.current = false
    const el = textWrapRef.current
    if (!el) return
    const targetHeight =
      el.firstElementChild?.getBoundingClientRect().height ?? el.scrollHeight
    const raf = requestAnimationFrame(() => {
      setAnimateTextHeight(true)
      setTextHeight(targetHeight)
    })
    const timeout = setTimeout(() => {
      setTextHeight(undefined)
      setAnimateTextHeight(false)
    }, 420)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timeout)
    }
  }, [isExpanded])

  const handleEdit = () => {
    setShowMenu(false)
    onEdit()
  }

  const handleDelete = () => {
    setShowMenu(false)
    onDelete()
  }

  const handleBookmark = () => {
    setShowMenu(false)
    onToggleBookmark()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      handleCopy()
    }
    if (e.key === 'Escape') {
      setShowMenu(false)
    }
  }

  const displayText = isExpanded ? item.text : item.text.length > 200 ? item.text.slice(0, 200) + '…' : item.text
  const hasUrl = isUrl(item.text)
  const tags = item.tags ?? []
  const isBookmarked = !!item.bookmarked

  const getTypeLabel = () => {
    if (hasUrl) return 'URL'
    return 'Text'
  }

  const typeColor = hasUrl
    ? 'text-[var(--color-info)] bg-[var(--color-info-light)] border-[var(--color-info-light)]'
    : 'text-[var(--color-accent)] bg-[var(--color-accent-light)] border-[var(--color-accent-light)]'

  return (
    <div
      ref={menuRef}
      data-item-id={item.id}
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={`relative card-hover animate-item-in p-5 group hover:bg-accent-light hover:-translate-y-0.5 cursor-pointer ${showMenu ? 'z-[51]' : ''}`}
      onClick={(e) => {
        if (showMenu) {
          setShowMenu(false)
        } else {
          handleCopy(e)
        }
      }}
    >
      <div className="flex flex-col gap-3 w-full pr-[56px]">
        {/* Content */}
        <div className="flex items-start gap-2">
          {copied ? (
            <div className="flex items-center gap-2 text-info">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span className="text-sm font-medium">Copied to clipboard</span>
            </div>
          ) : (
            <div
              ref={textWrapRef}
              className="flex-1 overflow-hidden"
              style={{
                height: textHeight,
                transition: animateTextHeight
                  ? 'height 380ms cubic-bezier(0.16, 1, 0.3, 1)'
                  : undefined,
              }}
            >
              <p className="text-sm text-text-primary leading-relaxed break-all">{displayText}</p>
            </div>
          )}
        </div>

        {item.text.length > 200 && !copied && (
          <button
            onClick={handleToggleExpand}
            aria-expanded={isExpanded}
            className="group/btn flex items-center gap-1 self-start -ml-3 -my-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-accent transition-colors hover:text-accent-hover hover:bg-[var(--color-accent-light)] active:bg-[var(--color-accent-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
          >
            {isExpanded ? 'Show less' : 'Show more'}
            <ChevronDown
              className={`w-3.5 h-3.5 motion-safe:transition-transform motion-safe:duration-300 ${isExpanded ? 'rotate-180' : ''} ${isExpanded ? 'group-hover/btn:-translate-y-0.5' : 'group-hover/btn:translate-y-0.5'}`}
            />
          </button>
        )}

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <button
                key={tag}
                onClick={(e) => {
                  e.stopPropagation()
                  onTagClick?.(tag)
                }}
                className="tag text-xs"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span>{item.text.length} chars</span>
          <span className={`badge ${typeColor}`}>
            {hasUrl ? (
              <Link className="w-3 h-3" />
            ) : (
              <FileText className="w-3 h-3" />
            )}
            {getTypeLabel()}
          </span>
          {isBookmarked && (
            <span className="badge badge-bookmarked">
              <Bookmark className="w-3 h-3" />
              Bookmarked
            </span>
          )}
        </div>
      </div>

      {/* Three-dot menu button */}
      <div className="absolute top-1/2 -translate-y-1/2 right-4 z-50">
        <button
          onClick={(e) => {
            e.stopPropagation()
            setShowMenu(!showMenu)
          }}
          aria-label="More options"
          aria-expanded={showMenu}
          className="btn-icon p-2 w-10 h-[38px] flex items-center justify-center"
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        {showMenu && (
          <div ref={menuPanelRef} className={isMenuPositionedUpward ? 'menu-dropdown-upward z-[100]' : 'menu-dropdown z-[100]'}>
            <button
              onClick={handleCopy}
              className="menu-item"
              aria-label={copied ? 'Copied!' : 'Copy'}
            >
              <Copy className="w-4 h-4" />
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <button onClick={(e) => { e.stopPropagation(); handleEdit() }} className="menu-item">
              <Edit className="w-4 h-4" />
              Edit item
            </button>
            <button onClick={(e) => { e.stopPropagation(); handleBookmark() }} className="menu-item">
              <Bookmark className="w-4 h-4" />
              {isBookmarked ? 'Remove bookmark' : 'Add to bookmark'}
            </button>
            <button onClick={(e) => { e.stopPropagation(); handleDelete() }} className="menu-item menu-item-danger">
              <Trash2 className="w-4 h-4" />
              Delete item
            </button>
          </div>
        )}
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
    clearAllBookmarks,
    toggleBookmark,
    syncError,
  } = useClipboard()
  const { user, signInWithGoogle, signOut } = useAuth()
  const { resolvedTheme, setTheme } = useTheme()

  // Issue: preserve scroll position when items reorder (e.g., toggling bookmark/tag moves item to top)
  const scrollYRef = useRef(0)

  useEffect(() => {
    const handleScroll = () => {
      scrollYRef.current = window.scrollY
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Restore scroll position after items change to prevent the page from jumping to top
  useLayoutEffect(() => {
    if (scrollYRef.current > 0) {
      window.scrollTo(0, scrollYRef.current)
    }
  }, [items])

  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [editingItemText, setEditingItemText] = useState('')
  const [editingItemTags, setEditingItemTags] = useState<string[]>([])
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'info' | 'danger' } | null>(null)
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [clipboardConfirmationOpen, setClipboardConfirmationOpen] = useState(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)
  const [clearBookmarksOpen, setClearBookmarksOpen] = useState(false)

  // Issue #9: Default page should be 'home', not 'about'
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
  const [activeFilterType, setFilterType] = useState<'text' | 'url' | null>(null)
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false)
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
    (message: string, type: 'success' | 'info' | 'danger' = 'success') => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current)
      setToast({ open: true, message, type })
      toastTimeoutRef.current = setTimeout(() => setToast(null), 3000)
    },
    [],
  )

  const handleCloseToast = useCallback(() => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current)
    setToast(null)
  }, [])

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
          showToast(`Edit failed: ${msg}`, 'danger')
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
        showToast('Item deleted', 'danger')
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        showToast(`Delete failed: ${msg}`, 'danger')
        console.error('Delete failed:', e)
      }
      setDeleteConfirmId(null)
    },
    [deleteItem, showToast],
  )

  const handleClearHistory = useCallback(() => {
    setClearConfirmOpen(true)
  }, [])

  const handleConfirmClearHistory = useCallback(async () => {
    try {
      await clearHistory()
      showToast('All history cleared', 'danger')
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      showToast(`Clear history failed: ${msg}`, 'danger')
      console.error('Clear history failed:', e)
    }
  }, [clearHistory, showToast])

  const handleClearBookmarks = useCallback(async () => {
    try {
      await clearAllBookmarks()
      showToast('All bookmarks cleared', 'danger')
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      showToast(`Clear bookmarks failed: ${msg}`, 'danger')
      console.error('Clear bookmarks failed:', e)
    }
  }, [clearAllBookmarks, showToast])

  useEffect(() => {
    if (syncError) {
      showToast(syncError, 'danger')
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
          'danger',
        )
      }
    },
    [signInWithGoogle, showToast],
  )

  const handleGrantClipboard = useCallback(async () => {
    const granted = await requestClipboardAccess()
    if (!granted) {
      showToast('Clipboard access was not granted', 'danger')
    }
  }, [requestClipboardAccess, showToast])

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return items.filter((item) => {
      if (aboutOpen === 'bookmarks' && !item.bookmarked) return false
      if (activeTag && !item.tags?.includes(activeTag)) return false
      // Issue #11: Code filter removed; only Text and URL types remain
      if (activeFilterType === 'url') {
        if (!isUrl(item.text)) return false
      } else if (activeFilterType === 'text') {
        if (isUrl(item.text)) return false
      }
      if (q && !item.text.toLowerCase().includes(q) && !item.tags?.some((t) => t.includes(q))) return false
      return true
    })
  }, [items, aboutOpen, activeTag, searchQuery, activeFilterType])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-accent-light text-accent flex items-center justify-center animate-spin">
            <Copy className="w-5 h-5" />
          </div>
          <span className="text-text-primary">Loading…</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-[60] bg-[var(--color-bg-primary)] border-b border-[var(--color-border)] backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-[15px] min-h-[64px]">
            <div className="flex items-center gap-3">
              <div
                className="flex items-center gap-2 rounded-lg p-2 min-h-[48px] transition-colors hover:bg-[var(--color-accent)] hover:text-[var(--color-text-inverse)]"
                onClick={goHome}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    goHome()
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label="Go home"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 lg:w-10 lg:h-10 rounded-lg bg-white border-[var(--color-accent)] dark:bg-[var(--color-accent)] dark:border-[var(--color-accent)] flex items-center justify-center transition-colors">
                  <PenIcon className="w-5 h-5 sm:w-6 sm:h-6 md:w-6 md:h-6" />
                </div>
                <h1 className="text-base sm:text-lg md:text-xl lg:text-xl font-bold text-text-primary tracking-tight transition-colors">
                  Clipboard Manager
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 hidden sm:flex">
              <Tooltip label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
                <button
                  onClick={() => setTheme(resolvedTheme === 'light' ? 'dark' : 'light')}
                  aria-label="Toggle theme"
                  className="btn-secondary min-h-[38px]"
                  title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                  <span className="relative flex items-center justify-center w-4 h-4">
                    <Moon
                      className={`absolute inset-0 w-full h-full transition-all duration-300 ${resolvedTheme === 'light' ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 rotate-[-90deg] scale-50'}`}
                    />
                    <Sun
                      className={`absolute inset-0 w-full h-full transition-all duration-300 ${resolvedTheme === 'dark' ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 rotate-[90deg] scale-50'}`}
                    />
                  </span>
                </button>
              </Tooltip>

              <Tooltip label={aboutOpen === 'bookmarks' ? 'Go to home' : 'View bookmarks'}>
                <button
                  onClick={() => {
                    const next = aboutOpen === 'bookmarks' ? 'home' : 'bookmarks'
                    setAboutOpen(next)
                  }}
                  aria-label="Bookmarks"
                  aria-pressed={aboutOpen === 'bookmarks'}
                  className={`btn-secondary min-h-[38px] ${aboutOpen === 'bookmarks' ? 'bg-[var(--color-accent)] text-[var(--color-text-inverse)] border-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]' : ''}`}
                >
                  <Bookmark className="w-4 h-4" />
                  <span className="ml-2 hidden sm:inline">Bookmarks</span>
                </button>
              </Tooltip>

              {user ? (
                <div className="flex items-center gap-2">
                  {user.photoURL ? (
                    <Tooltip label={user.displayName || 'User'}>
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'User'}
                        className="w-8 h-8 rounded-full object-cover border border-[var(--color-border)]"
                        onError={(e) => {
                          e.currentTarget.src = ''
                        }}
                      />
                    </Tooltip>
                  ) : (
                    <Tooltip label={user.displayName || 'User'}>
                      <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center text-[var(--color-text-inverse)] text-xs font-semibold">
                        {(user.displayName?.charAt(0) || user.email?.charAt(0) || 'U').toUpperCase()}
                      </div>
                    </Tooltip>
                  )}
                  <Tooltip label="Sign out">
                    <button
                      onClick={() => setSignOutConfirmOpen(true)}
                      title="Sign out"
                      className="btn-secondary text-danger hover:bg-danger-light hover:text-danger-hover"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </Tooltip>
                </div>
              ) : (
                <Tooltip label="Sign in with Google">
                  <button
                    onClick={handleSignIn}
                    title="Sign in with Google"
                    className="btn-secondary gap-2 min-h-[38px]"
                  >
                    <span className="w-5 h-5 rounded-full bg-transparent flex items-center justify-center">
                      <User className="w-5 h-5 text-[var(--color-text-primary)]" />
                    </span>
                    <span className="hidden sm:inline">Sign in</span>
                  </button>
                </Tooltip>
              )}
            </div>

            {/* Mobile overflow menu for header actions */}
            <div className="flex items-center gap-1 sm:hidden">
              <Tooltip label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
                <button
                  onClick={() => setTheme(resolvedTheme === 'light' ? 'dark' : 'light')}
                  aria-label="Toggle theme"
                  className="btn-icon p-2 w-10 h-[38px] flex items-center justify-center"
                  title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                  <span className="relative flex items-center justify-center w-4 h-4">
                    <Moon
                      className={`absolute inset-0 w-full h-full transition-all duration-300 ${resolvedTheme === 'light' ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 rotate-[-90deg] scale-50'}`}
                    />
                    <Sun
                      className={`absolute inset-0 w-full h-full transition-all duration-300 ${resolvedTheme === 'dark' ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 rotate-[90deg] scale-50'}`}
                    />
                  </span>
                </button>
              </Tooltip>
              <Tooltip label={aboutOpen === 'bookmarks' ? 'Go to home' : 'View bookmarks'}>
                <button
                  onClick={() => {
                    const next = aboutOpen === 'bookmarks' ? 'home' : 'bookmarks'
                    setAboutOpen(next)
                  }}
                  aria-label="Bookmarks"
                  aria-pressed={aboutOpen === 'bookmarks'}
                  className={`btn-icon p-2 w-10 h-[38px] flex items-center justify-center ${aboutOpen === 'bookmarks' ? 'bg-[var(--color-accent)] text-[var(--color-text-inverse)]' : ''}`}
                >
                  <Bookmark className="w-4 h-4" />
                </button>
              </Tooltip>
              {user ? (
                <Tooltip label="Sign out">
                  <button onClick={() => setSignOutConfirmOpen(true)} title="Sign out" className="btn-icon p-2 w-10 h-[38px] flex items-center justify-center text-danger hover:bg-danger-light hover:text-danger-hover">
                    <LogOut className="w-4 h-4" />
                  </button>
                </Tooltip>
              ) : (
                <Tooltip label="Sign in with Google">
                  <button
                    onClick={handleSignIn}
                    title="Sign in with Google"
                    className="btn-icon p-2 w-10 h-[38px] flex items-center justify-center"
                  >
                    <span className="w-5 h-5 rounded-full bg-transparent flex items-center justify-center">
                      <User className="w-5 h-5 text-[var(--color-text-muted)]" />
                    </span>
                  </button>
                </Tooltip>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Search Bar */}
      {aboutOpen !== 'about' && (
        <div className="bg-[var(--color-bg-primary)] border-b border-[var(--color-border)] px-4 sm:px-6 lg:px-8 py-5">
          <div className="max-w-xl md:max-w-3xl mx-auto">
            <div className="relative search-glow max-w-md md:max-w-none mx-auto">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                  className="w-4 h-4 text-text-muted"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21l-4.3-4.3" />
                </svg>
              </div>
              <input
                type="search"
                className="input pl-10 max-w-md md:max-w-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search clipboard history…"
              />
              {searchQuery.length > 0 && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  <span className="text-text-muted font-bold">×</span>
                </button>
              )}
              <span className="walker" aria-hidden="true">
                <svg viewBox="0 0 32 32" strokeLinecap="round" strokeLinejoin="round">
                  {/* back arm */}
                  <g className="walker-arm-b">
                    <path d="M18.6 12.8 L21.2 17.8" stroke="#27604a" strokeWidth="3" fill="none" />
                    <circle cx="21.4" cy="18.4" r="1.25" fill="#eebd93" />
                  </g>
                  {/* legs: one shared hip x (side view: hip separation is
                      depth, not along the travel axis), drawn vertical at
                      rest so both legs land identically under the symmetric
                      hip swing; hip group swings, knee group bends the shin */}
                  <g className="walker-leg-b">
                    <path d="M15.9 18.6 L15.9 23.6" stroke="#4a3525" strokeWidth="3" fill="none" />
                    <g className="walker-knee-b">
                      <path d="M15.9 23.6 L15.9 28.3 L14.9 28.3" stroke="#4a3525" strokeWidth="3" fill="none" />
                    </g>
                  </g>
                  <g className="walker-leg-a">
                    <path d="M15.9 18.6 L15.9 23.6" stroke="#4a3525" strokeWidth="3" fill="none" />
                    <g className="walker-knee-a">
                      <path d="M15.9 23.6 L15.9 28.3 L14.9 28.3" stroke="#4a3525" strokeWidth="3" fill="none" />
                    </g>
                  </g>
                  {/* coat */}
                  <path d="M12.2 10.6 L19.2 10.6 L19.8 19 L11.8 19 Z" fill="#27604a" />
                  <path d="M13.4 10.6 L15.7 13 L18 10.6 L16.8 10.6 L15.7 11.8 L14.6 10.6 Z" fill="#173e2f" />
                  <rect x="12" y="15.4" width="7.5" height="1.5" fill="#1b4636" />
                  <circle cx="15.8" cy="12.9" r="0.55" fill="#d8c690" />
                  <circle cx="15.8" cy="14.7" r="0.55" fill="#d8c690" />
                  {/* scarf */}
                  <path d="M12.9 9.6 h5.6 l-.7 2.1 h-4.2 Z" fill="#c23b2e" />
                  <path d="M17.9 11.2 L19.6 14.8 L17.6 15.2 L16.9 12 Z" fill="#a93226" />
                  {/* head, hat and magnifier arm sweep while scanning */}
                  <g className="walker-look">
                    <circle cx="15.5" cy="7" r="3.3" fill="#eebd93" />
                    <path d="M11.7 5.4 a3.8 3.8 0 0 1 7.6 0 Z" fill="#8a5a34" />
                    <ellipse cx="11.3" cy="5.6" rx="2.5" ry="1.05" fill="#75502c" />
                    <ellipse cx="19.7" cy="5.6" rx="2.3" ry="1.05" fill="#75502c" />
                    <path d="M18.9 5.8 L18.9 8.6 L17.1 8.6 L17.1 5.9 Z" fill="#8a5a34" />
                    <circle cx="13.9" cy="6.9" r="0.5" fill="#263238" />
                    <path d="M12.6 8.9 q1.4 -0.7 2.8 0 q-1.4 0.8 -2.8 0 Z" fill="#6b4423" />
                    <path d="M13.8 12.8 L9.2 18.4" stroke="#27604a" strokeWidth="3.2" fill="none" />
                    {/* handle runs from behind the hand to the rim, hand grips over it */}
                    <path d="M9.4 19.1 L6.5 16.6" stroke="#7a4a21" strokeWidth="2.8" fill="none" />
                    <circle cx="8.7" cy="18.5" r="1.35" fill="#eebd93" />
                    <circle cx="4.2" cy="14.8" r="3.1" fill="rgba(165, 215, 255, 0.35)" style={{ stroke: 'var(--color-accent)' }} strokeWidth="2.2" />
                    <path d="M2.7 14.6 A2.1 2.1 0 0 1 4.2 12.7" stroke="rgba(255, 255, 255, 0.9)" strokeWidth="1.3" fill="none" />
                    <circle cx="5.3" cy="13.5" r="0.45" fill="rgba(255, 255, 255, 0.9)" />
                  </g>
                </svg>
              </span>
            </div>

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button
                onClick={() => setFilterType(null)}
                className={`btn-sheen px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  activeFilterType === null
                    ? 'bg-[var(--color-accent)] text-[var(--color-text-inverse)] border-[var(--color-accent)] shadow-[var(--shadow-sm)]'
                    : 'bg-[var(--color-bg-surface)] text-text-primary border border-[var(--color-border)] hover:bg-[var(--color-bg-hover)]'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilterType('text')}
                className={`btn-sheen px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  activeFilterType === 'text'
                    ? 'bg-[var(--color-accent)] text-[var(--color-text-inverse)] border-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]'
                    : 'bg-[var(--color-bg-surface)] text-text-primary border border-[var(--color-border)] hover:bg-[var(--color-bg-hover)]'
                }`}
              >
                Text
              </button>
              <button
                onClick={() => setFilterType('url')}
                className={`btn-sheen px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  activeFilterType === 'url'
                    ? 'bg-[var(--color-accent)] text-[var(--color-text-inverse)] border-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]'
                    : 'bg-[var(--color-bg-surface)] text-text-primary border border-[var(--color-border)] hover:bg-[var(--color-bg-hover)]'
                }`}
              >
                URL
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 min-h-[calc(100vh-200px)]">
        {aboutOpen !== 'about' && (
          <>
            {/* Active tag filter banner */}
            {activeTag && (
              <div className="mb-4 mx-auto max-w-xl md:max-w-3xl flex items-center gap-2 px-3 py-2 rounded-lg bg-warning-light border border-[var(--color-warning)]">
                <span className="text-sm text-warning">Showing items tagged “{activeTag}”</span>
                <button
                  onClick={() => setActiveTag(null)}
                  className="ml-auto text-xs font-medium text-warning hover:underline"
                >
                  Back
                </button>
              </div>
            )}

            {/* Clipboard permission prompts */}
            {!aboutOpen && clipboardPermission !== 'granted' && insecureContext && (
              <div className="card p-4 mb-6 flex items-start gap-3">
                <Info className="w-5 h-5 text-info mt-0.5" />
                <div>
                  <h3 className="font-semibold text-text-primary mb-1">Secure origin required</h3>
                  <p className="text-sm text-text-muted">
                    Clipboard auto-capture requires a secure origin (https:// or localhost).
                    This page is served over HTTP on a LAN IP, so the browser blocks clipboard access.
                  </p>
                </div>
              </div>
            )}
            {!aboutOpen && clipboardPermission !== 'granted' && !insecureContext && (
              <div className="card p-4 mb-6 flex items-start gap-3">
                <Info className="w-5 h-5 text-info mt-0.5" />
                <div>
                  <h3 className="font-semibold text-text-primary mb-1">Enable auto-capture</h3>
                  <p className="text-sm text-text-muted">
                    Grant clipboard permission so items you copy are captured automatically while the app is open.
                  </p>
                  <button onClick={() => setClipboardConfirmationOpen(true)} className="mt-2 btn-primary">
                    <Copy className="w-4 h-4" />
                    Grant clipboard access
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* About page */}
        {aboutOpen === 'about' ? (
          <AboutPage goHome={goHome} />
        ) : (
          <>
            {/* Empty state */}
            {filteredItems.length === 0 && (
              <div className="flex flex-col items-center justify-center text-center py-16">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-16 h-16 rounded-lg bg-transparent flex items-center justify-center">
                    <PenIcon className="w-10 h-10" fill={resolvedTheme === 'dark' ? 'white' : '#22c55e'} />
                  </div>
                </div>
                <h2 className="text-xl font-bold text-text-primary mb-2">
                  {aboutOpen === 'bookmarks'
                    ? 'No bookmarked items yet'
                    : activeTag
                      ? `No items tagged "${activeTag}"`
                      : 'No clipboard history yet'}
                </h2>
                <p className="text-text-muted mb-6 max-w-sm">
                  {aboutOpen === 'bookmarks'
                    ? 'Bookmarked items will appear here automatically'
                    : activeTag
                      ? `Items tagged "${activeTag}" will appear here automatically`
                      : 'Copied items will appear here automatically while the app is open.'}
                </p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center sm:justify-start w-full sm:w-auto">
                  <button
                    onClick={() => setAddDialogOpen(true)}
                    className="w-full sm:w-auto btn-primary"
                  >
                    <Pencil className="w-4 h-4" />
                    Add item manually
                  </button>
                  <button
                    onClick={() => setAboutOpen('about')}
                    className="w-full sm:w-auto btn-secondary"
                  >
                    <Info className="w-4 h-4" />
                    About
                  </button>
                </div>
              </div>
            )}

            {/* Items list - one per line, full width */}
            {filteredItems.length > 0 && (
              <div className="max-w-xl md:max-w-3xl mx-auto flex flex-col gap-3">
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
                    onTagClick={(tag) => {
                      setActiveTag(tag)
                      setFilterType(null)
                      showToast(`Clipboard item with #${tag} tag`, 'info')
                    }}
                  />
                ))}
              </div>
            )}

            {/* Clear buttons - only on homepage with no type/tag filter active, and only when not empty */}
            {aboutOpen === 'home' && !activeFilterType && !activeTag && filteredItems.length > 0 && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={handleClearHistory}
                  className="btn-secondary min-h-[38px] border-[var(--color-danger)] text-danger hover:bg-[var(--color-danger-light)] hover:text-[var(--color-danger-hover)]"
                >
                  Clear all history
                </button>
              </div>
            )}
            {aboutOpen === 'bookmarks' && filteredItems.length > 0 && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={() => setClearBookmarksOpen(true)}
                  className="btn-secondary min-h-[38px] border-[var(--color-danger)] text-danger hover:bg-[var(--color-danger-light)] hover:text-[var(--color-danger-hover)]"
                >
                  Clear all bookmarks
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-[var(--color-bg-primary)] border-t border-[var(--color-border)] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-4 h-4 text-text-muted" />
            <span className="text-sm text-text-secondary">
              Local-first storage
              {user ? ' • Cloud sync enabled' : ' • Sign in to enable cloud sync'}
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <button
              onClick={() => setAboutOpen('about')}
              className="py-2 px-3 text-text-muted hover:text-text-primary transition-colors min-h-[44px] min-w-[44px]"
            >
              About
            </button>
            <span className="w-px h-3 bg-border mx-1" />
            <span className="text-text-muted">v1.3</span>
            <span className="w-px h-3 bg-border mx-1" />
            <span className="text-text-muted">PWA ready</span>
          </div>
        </div>
      </footer>

      {/* FAB */}
      <Tooltip label="Add item manually">
        <button
          className="fab"
          onClick={() => setAddDialogOpen(true)}
          aria-label="Add clipboard item"
          title="Add item manually"
        >
          <Plus className="w-5 h-5" />
        </button>
      </Tooltip>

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
        destructive
      />
      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear all history?"
        message={user ? "This will delete all clipboard items from the cloud. Your local clipboard history on this device will stay unchanged." : "This will delete all clipboard items from this device."}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          setClearConfirmOpen(false)
          handleConfirmClearHistory()
        }}
        confirmLabel="Clear all"
        destructive
      />
      <ConfirmDialog
        open={clearBookmarksOpen}
        title="Clear all bookmarks?"
        message={user ? "This will delete all bookmarked items from the cloud." : "This will delete all bookmarked items from this device."}
        onClose={() => setClearBookmarksOpen(false)}
        onConfirm={() => {
          setClearBookmarksOpen(false)
          handleClearBookmarks()
        }}
        confirmLabel="Clear all"
        destructive
      />
      <ConfirmDialog
        open={signOutConfirmOpen}
        title="Do you want to sign out?"
        message="Your cloud clipboard items stay in the cloud. This device will show its local clipboard history after you sign out."
        onClose={() => setSignOutConfirmOpen(false)}
        onConfirm={() => {
          setSignOutConfirmOpen(false)
          signOut()
        }}
        confirmLabel="Sign out"
        icon={LogOut}
      />
      <Toast
        open={toast !== null}
        message={toast?.message ?? ''}
        type={toast?.type ?? 'success'}
        onClose={handleCloseToast}
      />
    </div>
  )
}