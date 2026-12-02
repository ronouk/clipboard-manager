import { initializeApp } from 'firebase/app'
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged as firebaseOnAuthStateChanged,
  type User,
} from 'firebase/auth'
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  deleteDoc,
  writeBatch,
  query,
  orderBy,
  onSnapshot,
} from 'firebase/firestore'

// Firebase config — uses environment variables for portability (APK builds, CI, etc.).
// Falls back to defaults if env vars are not set. These are set in vite.config.ts.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAPYElqVQsJBWpsRUt84XZIpAV0LMbqp4U',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'clipboard-manager-37af0.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'clipboard-manager-37af0',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'clipboard-manager-37af0.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '752115512771',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:752115512771:web:14ea07082c963163247976',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-9092Y3QJ93',
}

let app: ReturnType<typeof initializeApp> | null = null
let db: ReturnType<typeof getFirestore> | null = null

function ensureApp() {
  if (!app) {
    app = initializeApp(firebaseConfig)
    db = getFirestore(app)
  }
  return { app, db }
}

function ensureAuth() {
  const { app } = ensureApp()
  return getAuth(app)
}

function ensureDb() {
  const { db } = ensureApp()
  if (!db) throw new Error('Firestore not initialized')
  return db
}

export async function signInWithGoogle(): Promise<User> {
  const auth = ensureAuth()
  return new Promise((resolve, reject) => {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    signInWithPopup(auth, provider)
      .then((result) => resolve(result.user))
      .catch(reject)
  })
}

export async function signOut(): Promise<void> {
  const auth = ensureAuth()
  return firebaseSignOut(auth)
}

export function onAuthStateChanged(
  callback: (user: User | null) => void,
): () => void {
  const auth = ensureAuth()
  return firebaseOnAuthStateChanged(auth, callback)
}

/**
 * Push local items to Firestore under users/{uid}/clipboardItems/{itemId}.
 * Uses a single batched write (one round trip) for speed.
 */
export async function syncItemsToCloud(
  items: any[],
  uid: string,
): Promise<void> {
  if (!items.length) return
  const firestore = ensureDb()
  const batch = writeBatch(firestore)
  const colRef = collection(firestore, 'users', uid, 'clipboardItems')

  for (const item of items) {
    const docRef = doc(colRef, item.id)
    batch.set(docRef, {
      id: item.id,
      text: item.text,
      timestamp: item.timestamp,
      source: 'synced',
      syncedAt: Date.now(),
      bookmarked: !!item.bookmarked,
      tags: item.tags || [],
    })
  }

  await batch.commit()
}

/**
 * Pull items from Firestore under users/{uid}/clipboardItems/{itemId}.
 * Returns an array of ClipboardItem-shaped objects.
 */
export async function pullItemsFromCloud(uid: string): Promise<any[]> {
  const firestore = ensureDb()
  const colRef = collection(firestore, 'users', uid, 'clipboardItems')
  const q = query(colRef, orderBy('timestamp', 'desc'))
  const snap = await getDocs(q)

  return snap.docs.map((docSnap) => {
    const data = docSnap.data()
    return {
      id: data.id || docSnap.id,
      text: data.text,
      timestamp: data.timestamp,
      source: data.source || 'synced',
      syncedAt: data.syncedAt,
      bookmarked: !!data.bookmarked,
      tags: data.tags || [],
    }
  })
}

/**
 * Subscribe to real-time Firestore updates for a user's clipboard items.
 * Calls the callback whenever the cloud data changes. Returns an unsubscribe function.
 */
export function subscribeToCloud(
  uid: string,
  onChange: (items: any[]) => void,
): () => void {
  const firestore = ensureDb()
  const colRef = collection(firestore, 'users', uid, 'clipboardItems')
  const q = query(colRef, orderBy('timestamp', 'desc'))

  const unsubscribe = onSnapshot(q, (snap) => {
    const items = snap.docs.map((docSnap) => {
      const data = docSnap.data()
      return {
        id: data.id || docSnap.id,
        text: data.text,
        timestamp: data.timestamp,
        source: data.source || 'synced',
        syncedAt: data.syncedAt,
        bookmarked: !!data.bookmarked,
        tags: data.tags || [],
      }
    })
    onChange(items)
  }, (error) => {
    // Log Firestore subscription errors (network issues, permissions, etc.)
    console.error('Firestore cloud subscription error:', error)
  })

  return unsubscribe
}

/**
 * Delete a single item from Firestore.
 */
export async function deleteItemFromCloud(uid: string, itemId: string): Promise<void> {
  const firestore = ensureDb()
  await deleteDoc(doc(firestore, 'users', uid, 'clipboardItems', itemId))
}
