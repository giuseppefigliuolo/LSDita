import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import pkg from '../../package.json'
import { CHANGELOG } from '../data/changelog'
import { SEEN_VERSION_KEY } from '../utils/whatsNew'

function makeLocalStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(initial))
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key)
    },
    setItem: (key, value) => {
      map.set(key, String(value))
    },
    ...Object.fromEntries(map),
  } as Storage
}

/** Proxy so `Object.keys(localStorage)` returns stored keys (matching browser Storage) */
function createBrowserLikeStorage(initial: Record<string, string> = {}) {
  const data: Record<string, string> = { ...initial }
  const storage = new Proxy(
    {
      getItem: (key: string) => (key in data ? data[key] : null),
      setItem: (key: string, value: string) => {
        data[key] = String(value)
      },
      removeItem: (key: string) => {
        delete data[key]
      },
      clear: () => {
        for (const k of Object.keys(data)) delete data[k]
      },
      key: (i: number) => Object.keys(data)[i] ?? null,
      get length() {
        return Object.keys(data).length
      },
    },
    {
      ownKeys: () => Object.keys(data),
      getOwnPropertyDescriptor: (_, prop) =>
        typeof prop === 'string' && prop in data
          ? { enumerable: true, configurable: true, value: data[prop] }
          : undefined,
    },
  ) as unknown as Storage
  return { storage, data }
}

describe('useWhatsNewStore', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_APP_VERSION', pkg.version)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('records seen version on first install without showing pending notes', async () => {
    const { storage, data } = createBrowserLikeStorage()
    vi.stubGlobal('localStorage', storage)

    const { useWhatsNewStore } = await import('./useWhatsNewStore')
    expect(useWhatsNewStore.getState().pending).toEqual([])
    expect(data[SEEN_VERSION_KEY]).toBe(pkg.version)
  })

  it('a first install where "Salta" was tapped is still a first install', async () => {
    const { storage, data } = createBrowserLikeStorage({ 'LSDita-auth-skipped': '2026-12-17T10:00:00Z' })
    vi.stubGlobal('localStorage', storage)

    const { useWhatsNewStore } = await import('./useWhatsNewStore')
    expect(useWhatsNewStore.getState().pending).toEqual([])
    expect(data[SEEN_VERSION_KEY]).toBe(pkg.version)
  })

  it('shows current release notes when upgrading from a pre-changelog version with user data', async () => {
    const { storage, data } = createBrowserLikeStorage({
      'LSDita-workout-store': '{"state":{},"version":0}',
    })
    vi.stubGlobal('localStorage', storage)

    const { useWhatsNewStore } = await import('./useWhatsNewStore')
    const { pending, close } = useWhatsNewStore.getState()
    expect(pending).toHaveLength(1)
    expect(pending[0].version).toBe(pkg.version)
    expect(data[SEEN_VERSION_KEY]).toBeUndefined()

    close()
    expect(useWhatsNewStore.getState().pending).toEqual([])
    expect(data[SEEN_VERSION_KEY]).toBe(pkg.version)
  })

  it('shows all notes since the previously seen version and opens full history', async () => {
    const { storage } = createBrowserLikeStorage({
      [SEEN_VERSION_KEY]: '1.14.0',
      'LSDita-settings': '{}',
    })
    vi.stubGlobal('localStorage', storage)

    const { useWhatsNewStore } = await import('./useWhatsNewStore')
    const { pending, openHistory, close } = useWhatsNewStore.getState()
    expect(pending.length).toBeGreaterThanOrEqual(2)
    expect(pending.every((e) => e.version > '1.14.0')).toBe(true)

    openHistory()
    expect(useWhatsNewStore.getState().history).toHaveLength(CHANGELOG.length)

    close()
    expect(useWhatsNewStore.getState().history).toBeNull()
  })

  it('ignores storage failures gracefully when localStorage throws', async () => {
    const broken = makeLocalStorage()
    vi.spyOn(broken, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(broken, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.stubGlobal('localStorage', broken)

    const { useWhatsNewStore } = await import('./useWhatsNewStore')
    expect(() => useWhatsNewStore.getState().close()).not.toThrow()
  })
})
