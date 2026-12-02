import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { ClipboardItem } from '../types'

interface ClipboardDB extends DBSchema {
  items: {
    key: string
    value: ClipboardItem
    indexes: { timestamp: number }
  }
}

const DB_NAME = 'clipboard-manager'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<ClipboardDB>> | null = null

function getDB(): Promise<IDBPDatabase<ClipboardDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ClipboardDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('items')) {
          const store = db.createObjectStore('items', { keyPath: 'id' })
          store.createIndex('timestamp', 'timestamp')
        }
      },
    })
  }
  return dbPromise
}

export async function getAllItems(): Promise<ClipboardItem[]> {
  const db = await getDB()
  const all = await db.getAll('items')
  return all.sort((a, b) => b.timestamp - a.timestamp)
}

export async function addItem(item: ClipboardItem): Promise<void> {
  const db = await getDB()
  await db.put('items', item)
}

export async function updateItem(id: string, text: string, tags?: string[]): Promise<void> {
  const db = await getDB()
  const existing = await db.get('items', id)
  if (!existing) throw new Error('Item not found')
  await db.put('items', { ...existing, text: text.trim(), tags: tags ?? existing.tags, timestamp: Date.now() })
}

export async function toggleBookmark(id: string): Promise<void> {
  const db = await getDB()
  const existing = await db.get('items', id)
  if (!existing) throw new Error('Item not found')
  await db.put('items', {
    ...existing,
    bookmarked: !existing.bookmarked,
    timestamp: Date.now(),
  })
}

export async function setTags(id: string, tags: string[]): Promise<void> {
  const db = await getDB()
  const existing = await db.get('items', id)
  if (!existing) throw new Error('Item not found')
  await db.put('items', { ...existing, tags, timestamp: Date.now() })
}

export async function deleteItem(id: string): Promise<void> {
  const db = await getDB()
  await db.delete('items', id)
}

export async function clearAllItems(): Promise<void> {
  const db = await getDB()
  await db.clear('items')
}