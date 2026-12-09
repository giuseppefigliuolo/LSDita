/**
 * Asking the browser to keep LSDita's data (all in localStorage) instead of
 * clearing it when the device runs low on space, or after weeks without a
 * visit (Safari). Chrome answers on its own, Firefox may show its prompt:
 * so the request is made only once there is something worth keeping, and a
 * refusal is not asked again for a week.
 */

/** What the browser says about the app's data */
export type StorageProtection = 'protected' | 'unprotected' | 'unsupported'

/** The part of `navigator.storage` this uses; injectable for tests */
export interface PersistentStorageApi {
  persisted?: () => Promise<boolean>
  persist?: () => Promise<boolean>
}

/** Where the last refusal is remembered, so the request doesn't nag */
export const PERSIST_DENIED_KEY = 'LSDita-persist-denied-at'
/** A refused request is tried again after this long */
export const PERSIST_RETRY_MS = 7 * 24 * 60 * 60 * 1000

interface KeyValue {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

/** The real `navigator.storage`, or undefined where there is none */
export function browserStorageApi(): PersistentStorageApi | undefined {
  return typeof navigator !== 'undefined' ? navigator.storage : undefined
}

/** Whether the data is already kept, without asking for anything */
export async function readStorageProtection(
  api: PersistentStorageApi | undefined,
): Promise<StorageProtection> {
  if (!api || typeof api.persisted !== 'function') return 'unsupported'
  try {
    return (await api.persisted()) ? 'protected' : 'unprotected'
  } catch {
    return 'unsupported'
  }
}

/**
 * Asks for persistent storage if there is data and it isn't kept yet, at most
 * once a week after a refusal. Never throws.
 */
export async function requestStorageProtection({
  api,
  hasData,
  memory,
  now = Date.now(),
}: {
  api: PersistentStorageApi | undefined
  hasData: boolean
  memory?: KeyValue
  now?: number
}): Promise<StorageProtection> {
  const current = await readStorageProtection(api)
  if (current !== 'unprotected' || !hasData || typeof api?.persist !== 'function') {
    return current
  }

  const deniedAt = Number(safe(() => memory?.getItem(PERSIST_DENIED_KEY)) ?? NaN)
  if (Number.isFinite(deniedAt) && now - deniedAt < PERSIST_RETRY_MS) return 'unprotected'

  let granted = false
  try {
    granted = await api.persist()
  } catch {
    granted = false
  }
  safe(() =>
    granted
      ? memory?.removeItem(PERSIST_DENIED_KEY)
      : memory?.setItem(PERSIST_DENIED_KEY, String(now)),
  )
  return granted ? 'protected' : 'unprotected'
}

function safe<T>(fn: () => T): T | undefined {
  try {
    return fn()
  } catch {
    return undefined
  }
}
