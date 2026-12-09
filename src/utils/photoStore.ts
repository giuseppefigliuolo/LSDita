/**
 * Progress photos ("Corpo" in Progressi), in IndexedDB: a phone's
 * localStorage holds about 5 MB in all, a handful of photos. Each photo is
 * shrunk to a JPEG before it is stored.
 */

const DB_NAME = 'LSDita-photos'
const STORE = 'photos'

/** Longest side of a stored photo, px */
export const PHOTO_MAX_SIDE = 1080
const PHOTO_QUALITY = 0.72

export interface StoredPhoto {
  id: string
  /** Local date, YYYY-MM-DD */
  date: string
  blob: Blob
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB non disponibile'))
      return
    }
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = work(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export const putPhoto = (photo: StoredPhoto) => run('readwrite', (s) => s.put(photo)).then(() => undefined)
export const getPhoto = (id: string) => run<StoredPhoto | undefined>('readonly', (s) => s.get(id))
export const deletePhoto = (id: string) => run('readwrite', (s) => s.delete(id)).then(() => undefined)
export const listPhotos = () => run<StoredPhoto[]>('readonly', (s) => s.getAll())
export const clearPhotos = () => run('readwrite', (s) => s.clear()).then(() => undefined)

/** The size a photo is drawn at: the longest side at most `max`, never enlarged */
export function fitWithin(width: number, height: number, max = PHOTO_MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/** The picked image shrunk to a JPEG (about 100–200 KB from a 12 MP photo) */
export async function compressPhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const size = fitWithin(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, size.width, size.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Foto non leggibile'))), 'image/jpeg', PHOTO_QUALITY),
  )
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob()
}
