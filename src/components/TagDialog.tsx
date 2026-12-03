import { Plus, X } from 'lucide-react'
import { useState, useEffect } from 'react'

interface TagDialogProps {
  open: boolean
  currentTags: string[]
  onClose: () => void
  onSave: (tags: string[]) => void
}

export function TagDialog({
  open,
  currentTags,
  onClose,
  onSave,
}: TagDialogProps) {
  const [input, setInput] = useState('')
  const [tags, setTags] = useState(currentTags)

  useEffect(() => {
    setInput('')
    setTags(currentTags)
  }, [open, currentTags])

  const addTag = () => {
    const tag = input.trim().toLowerCase()
    if (!tag || tags.includes(tag)) {
      setInput('')
      return
    }
    setTags([...tags, tag])
    setInput('')
  }

  const removeTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag))
  }

  if (!open) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="tag-dialog-title">
      <div onClick={onClose} aria-hidden="true" />
      <div>
        <div>
          <h2 id="tag-dialog-title">Add tags</h2>
          <button onClick={onClose} aria-label="Close">
            <X aria-hidden="true" />
          </button>
        </div>
        <div>
          <div>
            <div>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addTag()
                }}
                placeholder="Type a tag and press Enter"
                autoFocus
              />
              <button
                onClick={addTag}
                disabled={!input.trim() || tags.includes(input.trim().toLowerCase())}
              >
                <Plus aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
            <p>Tags help you filter items later. Tap a tag on any item to show all items with that tag.</p>
            <div>
              {tags.map((tag) => (
                <div key={tag}>
                  <span>#{tag}</span>
                  <button
                    onClick={() => removeTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div>
          <button onClick={onClose}>Cancel</button>
          <button onClick={() => { onSave(tags); onClose() }}>
            Save tags
          </button>
        </div>
      </div>
    </div>
  )
}