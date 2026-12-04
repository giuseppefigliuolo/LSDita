import { beforeEach, describe, expect, it } from 'vitest'
import {
  resumableSession,
  useSessionProgressStore,
  type SessionSnapshot,
} from './useSessionProgressStore'

const snapshot: SessionSnapshot = {
  exerciseIds: ['a', 'b', 'c'],
  exerciseIndex: 1,
  currentSet: 2,
  overrides: {},
  skippedExercises: [],
  completedExercises: 1,
  elapsedSeconds: 300,
  startedAt: 1_000,
  dateStr: '2026-12-03',
  updatedAt: '2026-12-03T10:05:00.000Z',
}

describe('resumableSession', () => {
  it('resumes a snapshot that matches the day', () => {
    expect(resumableSession(snapshot, ['a', 'b', 'c'])).toBe(snapshot)
  })

  it('drops a snapshot taken before the day was edited', () => {
    expect(resumableSession(snapshot, ['a', 'c', 'b'])).toBeNull()
    expect(resumableSession(snapshot, ['a', 'b'])).toBeNull()
  })

  it('resumes the run that was on screen', () => {
    expect(resumableSession(snapshot, ['a', 'b', 'c'], 1_000)).toBe(snapshot)
  })

  it("never resumes an older run's snapshot for a fresh run", () => {
    expect(resumableSession(snapshot, ['a', 'b', 'c'], 2_000)).toBeNull()
  })

  it('has nothing to resume without a snapshot', () => {
    expect(resumableSession(undefined, ['a'])).toBeNull()
  })

  it('drops a snapshot whose exerciseIndex points past the day length', () => {
    expect(resumableSession({ ...snapshot, exerciseIndex: 3 }, ['a', 'b', 'c'])).toBeNull()
  })
})

describe('useSessionProgressStore', () => {
  beforeEach(() => {
    useSessionProgressStore.setState({ sessions: {} })
  })

  it('saves and clears snapshots by session key without disturbing others', () => {
    const store = useSessionProgressStore.getState()
    store.saveSession('lead:2:monday', snapshot)
    store.saveSession('lead:2:thursday', { ...snapshot, exerciseIndex: 0 })

    expect(Object.keys(useSessionProgressStore.getState().sessions)).toEqual([
      'lead:2:monday',
      'lead:2:thursday',
    ])

    store.clearSession('lead:2:monday')
    expect(useSessionProgressStore.getState().sessions).toEqual({
      'lead:2:thursday': { ...snapshot, exerciseIndex: 0 },
    })

    // Clearing an absent key leaves state intact
    const before = useSessionProgressStore.getState().sessions
    store.clearSession('missing-key')
    expect(useSessionProgressStore.getState().sessions).toBe(before)
  })
})
