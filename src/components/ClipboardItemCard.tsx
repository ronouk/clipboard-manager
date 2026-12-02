import {
  Bookmark,
  Copy,
  Edit,
  Trash2,
  MoreVertical,
  Check,
  Tag,
  Link,
  Mail,
  Cloud,
} from 'lucide-react'
import { useState, useRef, useEffect, type KeyboardEvent } from 'react'
import type { ClipboardItem } from '../types'
import { formatRelativeTime, truncateText, getCharCount, isUrl, isEmail } from '../utils/format'

interface ClipboardItemCardProps {
  item: ClipboardItem
  onCopy: (e?: React.MouseEvent) => void
  onEdit: () => void
  onDelete: () => void
  onToggleBookmark: () => void
  onTagClick: (tag: string) => void
}

export function ClipboardItemCard({
  item,
  onCopy,
  onEdit,
  onDelete,
  onToggleBookmark,
  onTagClick,
}: ClipboardItemCardProps) {
  const [showMenu, setShowMenu] = useState(false)
  const [copied, setCopied] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  const handleCopy = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    onCopy()
    setCopied(true)
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current)
    copyTimeoutRef.current = setTimeout(() => setCopied(false), 1600)
  }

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

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      handleCopy()
    }
    if (e.key === 'Escape') {
      setShowMenu(false)
    }
  }

  const displayText = isExpanded ? item.text : truncateText(item.text)
  const hasUrl = isUrl(item.text)
  const hasEmail = isEmail(item.text)
  const tags = item.tags ?? []

  return (
    <div
      ref={menuRef}
      data-item-id={item.id}
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Copy item"
      onClick={(e) => {
        if (showMenu) {
          setShowMenu(false)
        } else {
          handleCopy(e)
        }
      }}
    >
      <div>
        {copied ? (
          <div>
            <Check aria-hidden="true" />
            <span>Copied to clipboard</span>
          </div>
        ) : (
          <p>{displayText}</p>
        )}

        {item.text.length > 160 && !copied && (
          <button onClick={(e) => {
            e.stopPropagation()
            setIsExpanded(!isExpanded)
          }}>
            {isExpanded ? 'Show less' : 'Show more'}
          </button>
        )}

        {tags.length > 0 && (
          <div>
            {tags.map((tag) => (
              <button
                key={tag}
                onClick={(e) => {
                  e.stopPropagation()
                  onTagClick(tag)
                }}
                aria-label={`Filter by tag: ${tag}`}
              >
                <Tag aria-hidden="true" /> {tag}
              </button>
            ))}
          </div>
        )}

        <div>
          <span>Copied at {formatRelativeTime(item.timestamp)}</span>
          <span>{getCharCount(item.text)}</span>
          {hasUrl && (
            <span>
              <Link aria-hidden="true" /> URL
            </span>
          )}
          {hasEmail && (
            <span>
              <Mail aria-hidden="true" /> Email
            </span>
          )}
          {item.source === 'synced' && (
            <span>
              <Cloud aria-hidden="true" /> Synced
            </span>
          )}
          {item.bookmarked && (
            <span>
              <Bookmark aria-hidden="true" /> Bookmarked
            </span>
          )}
        </div>
      </div>

      <div>
        <button
          onClick={(e) => {
            e.stopPropagation()
            setShowMenu(!showMenu)
          }}
          aria-label="More options"
          aria-expanded={showMenu}
        >
          <MoreVertical aria-hidden="true" />
        </button>

        {showMenu && (
          <>
            <div onClick={() => setShowMenu(false)} aria-hidden="true" />
            <div>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleCopy()
                }}
                aria-label={copied ? 'Copied!' : 'Copy'}
              >
                <Copy aria-hidden="true" />
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={handleEdit}>
                <Edit aria-hidden="true" /> Edit
              </button>
              <button onClick={handleBookmark}>
                <Bookmark aria-hidden="true" />
                {item.bookmarked ? 'Remove bookmark' : 'Bookmark'}
              </button>
              <div></div>
              <button onClick={handleDelete}>
                <Trash2 aria-hidden="true" /> Delete
              </button>
            </div>
          </>
        )}
      </div>

      {copied && (
        <div aria-hidden="true" />
      )}
    </div>
  )
}