import { beforeEach, describe, expect, it } from 'vitest'
import { useFallStore } from './useFallStore'

describe('useFallStore', () => {
  beforeEach(() => useFallStore.setState({ sessions: [] }))

  it('keeps one session per day, oldest first', () => {
    const { saveSession } = useFallStore.getState()
    saveSession({ date: '2026-12-15', level: 3, falls: 2, anxiety: 4 })
    saveSession({ date: '2026-12-08', level: 3, falls: 3, anxiety: 2 })
    saveSession({ date: '2026-12-15', level: 4, falls: 2, anxiety: 6 })
    expect(useFallStore.getState().sessions).toEqual([
      { id: 'falls-2026-12-08', date: '2026-12-08', level: 3, falls: 3, anxiety: 2 },
      { id: 'falls-2026-12-15', date: '2026-12-15', level: 4, falls: 2, anxiety: 6 },
    ])
  })

  it('moves a corrected session to its new day, taking that day’s place', () => {
    const { saveSession } = useFallStore.getState()
    saveSession({ date: '2026-12-08', level: 2, falls: 2, anxiety: 2 })
    saveSession({ date: '2026-12-15', level: 3, falls: 2, anxiety: 4 })
    saveSession({ date: '2026-12-08', level: 3, falls: 2, anxiety: 4 }, 'falls-2026-12-15')
    expect(useFallStore.getState().sessions).toEqual([
      { id: 'falls-2026-12-08', date: '2026-12-08', level: 3, falls: 2, anxiety: 4 },
    ])
  })

  it('needs a day, and forgets a session when asked', () => {
    const { saveSession, removeSession } = useFallStore.getState()
    saveSession({ date: '', level: 3, falls: 2, anxiety: 4 })
    expect(useFallStore.getState().sessions).toEqual([])
    saveSession({ date: '2026-12-15', level: 3, falls: 2, anxiety: 4 })
    removeSession('falls-2026-12-15')
    expect(useFallStore.getState().sessions).toEqual([])
  })
})
