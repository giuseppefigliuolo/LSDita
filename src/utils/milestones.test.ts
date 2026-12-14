import { describe, expect, it } from 'vitest'
import type { CompletedWorkout } from '../types'
import { countSessions, reachedMilestone } from './milestones'

const workout = (id: string, partial?: boolean): CompletedWorkout => ({
  id,
  date: '2026-12-14',
  weekNumber: 1,
  dayType: 'finger_strength',
  dayTitle: 'Forza',
  completedAt: '2026-12-14T18:00:00.000Z',
  durationSeconds: 1800,
  exercisesCompleted: 3,
  exercisesTotal: 3,
  skippedExercises: [],
  ...(partial ? { partial } : {}),
})

const sessions = (n: number) => Array.from({ length: n }, (_, i) => workout(`w${i}`))

describe('session milestones', () => {
  it('counts the finished sessions only', () => {
    expect(countSessions([...sessions(3), workout('p', true)])).toBe(3)
  })

  it('is the milestone when the run makes the count exactly 50, 100 or 200', () => {
    for (const n of [50, 100, 200]) {
      expect(reachedMilestone([...sessions(n - 1), workout('run')], 'run')).toBe(n)
    }
    expect(reachedMilestone([...sessions(50), workout('run')], 'run')).toBeNull()
    expect(reachedMilestone([...sessions(9), workout('run')], 'run')).toBeNull()
  })

  it('waits for the run to be saved as finished', () => {
    expect(reachedMilestone(sessions(50), 'run')).toBeUndefined()
    expect(reachedMilestone([...sessions(49), workout('x', true), workout('run', true)], 'run')).toBeUndefined()
    // An interrupted run elsewhere doesn't make up the count
    expect(reachedMilestone([...sessions(48), workout('x', true), workout('run')], 'run')).toBeNull()
  })
})
