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
  setDoc,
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
 * Create or overwrite a single item in Firestore under
 * users/{uid}/clipboardItems/{itemId}.
 * This is the only write path for cloud items: items are written one by one,
 * with no batching or push of the full list.
 */
export async function saveItemToCloud(uid: string, item: any): Promise<void> {
  const firestore = ensureDb()
  const docRef = doc(firestore, 'users', uid, 'clipboardItems', item.id)
  await setDoc(docRef, {
    id: item.id,
    text: item.text,
    timestamp: item.timestamp,
    source: 'synced',
    syncedAt: Date.now(),
    bookmarked: !!item.bookmarked,
    tags: item.tags || [],
  })
}

/**
 * Delete every item in the user's cloud clipboard collection.
 * Batched in chunks to stay within Firestore's 500-write limit.
 */
export async function clearItemsFromCloud(uid: string): Promise<void> {
  const firestore = ensureDb()
  const colRef = collection(firestore, 'users', uid, 'clipboardItems')
  const snap = await getDocs(colRef)
  if (snap.empty) return

  const docs = snap.docs
  for (let start = 0; start < docs.length; start += 500) {
    const batch = writeBatch(firestore)
    for (const docSnap of docs.slice(start, start + 500)) {
      batch.delete(docSnap.ref)
    }
    await batch.commit()
  }
}

/**
 * Subscribe to real-time Firestore updates for a user's clipboard items.
 * Calls the callback whenever the cloud data changes. Returns an unsubscribe function.
 */
export function subscribeToCloud(
  uid: string,
  onChange: (items: any[]) => void,
  onError?: (error: unknown) => void,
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
    onError?.(error)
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
