import { describe, expect, it, vi } from 'vitest'
import {
  PERSIST_DENIED_KEY,
  PERSIST_RETRY_MS,
  readStorageProtection,
  requestStorageProtection,
} from './persistentStorage'

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

function storage({ persisted = false, grant = true } = {}) {
  let kept = persisted
  return {
    persisted: vi.fn(async () => kept),
    persist: vi.fn(async () => {
      if (grant) kept = true
      return kept
    }),
  }
}

const NOW = Date.parse('2026-12-04T10:00:00Z')

describe('readStorageProtection', () => {
  it('reads what the browser says', async () => {
    expect(await readStorageProtection(storage({ persisted: true }))).toBe('protected')
    expect(await readStorageProtection(storage())).toBe('unprotected')
  })

  it('treats a missing or failing API as unsupported', async () => {
    expect(await readStorageProtection(undefined)).toBe('unsupported')
    expect(await readStorageProtection({})).toBe('unsupported')
    expect(await readStorageProtection({ persisted: () => Promise.reject(new Error('no')) })).toBe('unsupported')
  })
})

describe('requestStorageProtection', () => {
  it('asks nothing while there is no data', async () => {
    const api = storage()
    expect(await requestStorageProtection({ api, hasData: false, memory: memory(), now: NOW })).toBe('unprotected')
    expect(api.persist).not.toHaveBeenCalled()
  })

  it('asks nothing when the data is already kept', async () => {
    const api = storage({ persisted: true })
    expect(await requestStorageProtection({ api, hasData: true, memory: memory(), now: NOW })).toBe('protected')
    expect(api.persist).not.toHaveBeenCalled()
  })

  it('asks once there is data, and reports the grant', async () => {
    const api = storage()
    const mem = memory({ [PERSIST_DENIED_KEY]: String(NOW - PERSIST_RETRY_MS) })
    expect(await requestStorageProtection({ api, hasData: true, memory: mem, now: NOW })).toBe('protected')
    expect(api.persist).toHaveBeenCalledTimes(1)
    expect(mem.data.has(PERSIST_DENIED_KEY)).toBe(false)
  })

  it('remembers a refusal and does not ask again for a week', async () => {
    const api = storage({ grant: false })
    const mem = memory()
    expect(await requestStorageProtection({ api, hasData: true, memory: mem, now: NOW })).toBe('unprotected')
    expect(mem.data.get(PERSIST_DENIED_KEY)).toBe(String(NOW))

    await requestStorageProtection({ api, hasData: true, memory: mem, now: NOW + 60_000 })
    await requestStorageProtection({ api, hasData: true, memory: mem, now: NOW + PERSIST_RETRY_MS - 1 })
    expect(api.persist).toHaveBeenCalledTimes(1)

    await requestStorageProtection({ api, hasData: true, memory: mem, now: NOW + PERSIST_RETRY_MS })
    expect(api.persist).toHaveBeenCalledTimes(2)
  })

  it('is quiet where the API is missing or throws', async () => {
    expect(await requestStorageProtection({ api: undefined, hasData: true, now: NOW })).toBe('unsupported')
    const api = { persisted: async () => false, persist: () => Promise.reject(new Error('blocked')) }
    expect(await requestStorageProtection({ api, hasData: true, memory: memory(), now: NOW })).toBe('unprotected')
  })

  it('survives storage that throws', async () => {
    const broken = {
      getItem: () => { throw new Error('denied') },
      setItem: () => { throw new Error('denied') },
      removeItem: () => { throw new Error('denied') },
    }
    expect(await requestStorageProtection({ api: storage(), hasData: true, memory: broken, now: NOW })).toBe('protected')
  })
})
