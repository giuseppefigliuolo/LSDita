import { describe, expect, it } from 'vitest'
import type { Climb } from '../types'
import { addAttempt, closeProject, closeProjectInLogbook, pinnedProjects } from './projects'

const climb = (id: string, patch: Partial<Climb> = {}): Climb => ({
  id,
  date: '2026-11-20',
  name: id,
  grade: '7a',
  style: 'sport',
  ascentType: 'project',
  attempts: 3,
  location: 'Ferentillo',
  rating: 4,
  ...patch,
})

describe('pinnedProjects', () => {
  it('shows only pinned projects, oldest first', () => {
    const climbs = [
      climb('free'), // a project nobody pinned
      climb('late', { pinned: true, date: '2026-11-28' }),
      climb('sent', { pinned: true, ascentType: 'redpoint' }),
      climb('early', { pinned: true, date: '2026-11-02' }),
      climb('off', { pinned: false }),
    ]
    expect(pinnedProjects(climbs).map((c) => c.id)).toEqual(['early', 'late'])
  })

  it('is empty for old data without the flag', () => {
    expect(pinnedProjects([climb('a'), climb('b', { ascentType: 'flash' })])).toEqual([])
  })
})

describe('addAttempt', () => {
  it('adds one attempt', () => {
    expect(addAttempt(climb('a', { attempts: 4 }))).toEqual({ attempts: 5 })
  })
  it('starts from 1 when no attempt was counted', () => {
    expect(addAttempt(climb('a', { attempts: undefined }))).toEqual({ attempts: 1 })
  })
})

describe('closeProject', () => {
  it('turns the project into a redpoint today, keeping the attempts and dropping the pin', () => {
    const closed = closeProject(climb('a', { pinned: true, attempts: 6 }), '2026-12-04')
    expect(closed).toMatchObject({ ascentType: 'redpoint', attempts: 6, date: '2026-12-04' })
    expect(closed.pinned).toBeUndefined()
    expect(pinnedProjects([closed])).toEqual([])
  })
  it('counts at least one attempt', () => {
    expect(closeProject(climb('a', { attempts: undefined }), '2026-12-04').attempts).toBe(1)
  })
})

describe('closeProjectInLogbook', () => {
  const sent = climb('sent', { grade: '6c', ascentType: 'redpoint' })

  it('celebrates when the send beats the max', () => {
    const result = closeProjectInLogbook([sent, climb('p', { pinned: true })], 'p', '2026-12-04')
    expect(result?.newMax).toEqual({ grade: '7a', previous: '6c' })
    expect(result?.closed.ascentType).toBe('redpoint')
  })

  it('does not celebrate an easier send or the first one', () => {
    expect(
      closeProjectInLogbook([sent, climb('p', { grade: '6b', pinned: true })], 'p', '2026-12-04')?.newMax,
    ).toBeNull()
    expect(closeProjectInLogbook([climb('p', { pinned: true })], 'p', '2026-12-04')?.newMax).toBeNull()
  })

  it('ignores a climb that is gone or already sent', () => {
    expect(closeProjectInLogbook([sent], 'missing', '2026-12-04')).toBeNull()
    expect(closeProjectInLogbook([sent], 'sent', '2026-12-04')).toBeNull()
  })
})
