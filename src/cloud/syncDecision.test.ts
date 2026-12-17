import { describe, expect, it } from 'vitest'
import { decideSync, hashText, summarizeBackup, type SyncMeta } from './syncDecision'

const meta: SyncMeta = { userId: 'u1', lastSyncedAt: 'T1', hash: 'h1' }
const base = { userId: 'u1', cloudUpdatedAt: 'T1', meta, localHash: 'h1', localHasData: true }

describe('decideSync', () => {
  it('uploads to an empty account when the phone has something', () => {
    expect(decideSync({ ...base, cloudUpdatedAt: null, meta: null })).toBe('push')
    expect(decideSync({ ...base, cloudUpdatedAt: null, meta: null, localHasData: false })).toBe('nothing')
  })

  it('a new phone with nothing takes the account; one with data asks', () => {
    expect(decideSync({ ...base, meta: null, localHasData: false })).toBe('pull')
    expect(decideSync({ ...base, meta: null })).toBe('ask')
  })

  it('another account on this phone counts as a first meeting', () => {
    expect(decideSync({ ...base, meta: { ...meta, userId: 'u2' } })).toBe('ask')
    expect(decideSync({ ...base, meta: { ...meta, userId: 'u2' }, localHasData: false })).toBe('pull')
  })

  it('cloud unchanged: uploads only the changes made here', () => {
    expect(decideSync(base)).toBe('nothing')
    expect(decideSync({ ...base, localHash: 'h2' })).toBe('push')
  })

  it('cloud changed elsewhere: takes it, or asks when this phone changed too', () => {
    expect(decideSync({ ...base, cloudUpdatedAt: 'T2' })).toBe('pull')
    expect(decideSync({ ...base, cloudUpdatedAt: 'T2', localHash: 'h2' })).toBe('ask')
  })
})

describe('hashText', () => {
  it('is stable and tells texts apart', () => {
    expect(hashText('abc')).toBe(hashText('abc'))
    expect(hashText('abc')).not.toBe(hashText('abd'))
  })
})

describe('summarizeBackup', () => {
  it('counts sessions and climbs and finds the last day', () => {
    expect(
      summarizeBackup({
        completedWorkouts: [{ date: '2026-12-01' }, { date: '2026-12-10' }],
        logbook: { climbs: [{ date: '2026-12-12' }] },
      }),
    ).toEqual({ sessions: 2, climbs: 1, lastDate: '2026-12-12' })
  })

  it('copes with anything', () => {
    expect(summarizeBackup(null)).toEqual({ sessions: 0, climbs: 0, lastDate: null })
  })
})
