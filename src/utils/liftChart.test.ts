import { describe, expect, it } from 'vitest'
import type { SetLogEntry } from '../types'
import { liftChartSessions, niceTicks } from './liftChart'

const entry = (runId: string, date: string, sets: SetLogEntry['sets']): SetLogEntry => ({
  id: `panca:${runId}`, track: 'panca', exerciseName: 'Panca piana', programId: 'chiurazzi_ottobre', weekNumber: Number(runId), date, runId, sets,
})

describe('liftChartSessions', () => {
  it('one point per session, oldest first: the heaviest set and the best estimated max', () => {
    const sessions = liftChartSessions([
      entry('2', '2026-12-09', [{ kg: 85, reps: 6 }, { kg: 80, reps: 10 }]),
      entry('1', '2026-12-02', [{ kg: 80, reps: 8 }, { kg: 80, reps: 6 }]),
      entry('3', '2026-12-16', [null]),
    ])
    expect(sessions.map((s) => [s.date, s.top, s.max])).toEqual([
      // 80 × (1 + 8/30) = 101,3 → to the half kilo
      ['2026-12-02', { kg: 80, reps: 8 }, 101.5],
      // The heaviest set is 85 × 6, the best max 80 × 10 (106,7)
      ['2026-12-09', { kg: 85, reps: 6 }, 106.5],
    ])
  })

  it('with no kilos the top set is the one with most reps, and the estimated max is 0', () => {
    const sessions = liftChartSessions([
      entry('2', '2026-12-09', [{ kg: 0, reps: 18 }, { kg: 0, reps: 20 }, { kg: 0, reps: 16 }]),
      entry('1', '2026-12-02', [{ kg: 0, reps: 16 }, { kg: 0, reps: 14 }]),
    ])
    expect(sessions.map((s) => [s.date, s.top, s.max])).toEqual([
      ['2026-12-02', { kg: 0, reps: 16 }, 0],
      ['2026-12-09', { kg: 0, reps: 20 }, 0],
    ])
  })
})

describe('niceTicks', () => {
  it('round kilos around the values, about four of them', () => {
    expect(niceTicks(80, 107)).toEqual([80, 90, 100, 110])
    expect(niceTicks(24, 33)).toEqual([20, 25, 30, 35])
    expect(niceTicks(7.5, 10)).toEqual([7, 8, 9, 10])
  })

  it('keeps a few ticks however wide the values run (a typo of 500 × 99)', () => {
    const ticks = niceTicks(80, 2150)
    expect(ticks.length).toBeLessThanOrEqual(6)
    expect(ticks[0]).toBeLessThanOrEqual(80)
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(2150)
    expect(niceTicks(0, 1000)).toEqual([0, 500, 1000])
  })

  it('gives a flat line room above and below, never under 0', () => {
    expect(niceTicks(80, 80)).toEqual([78, 80, 82])
    expect(niceTicks(0, 0)).toEqual([0, 2])
  })
})
