import { describe, expect, it } from 'vitest'
import type { SetLogEntry } from '../types'
import { buildSessionReport } from './sessionReport'

/** A lift of the day, as the card writes it */
const lift = (track: string) => ({ track, equipment: 'barbell' as const })

function entry(track: string, runId: string, date: string, sets: SetLogEntry['sets']): SetLogEntry {
  return { id: `${track}:${runId}`, track, exerciseName: track, programId: 'chiurazzi_ottobre', weekNumber: 1, date, runId, sets }
}

describe('buildSessionReport', () => {
  it('sets each lift of the run against its last session, in the order of the day', () => {
    const report = buildSessionReport(
      [
        entry('panca', '10', '2026-12-02', [{ kg: 80, reps: 8 }]),
        entry('lat', '10', '2026-12-02', [{ kg: 90, reps: 6 }]),
        entry('panca', '20', '2026-12-09', [{ kg: 82.5, reps: 8 }, { kg: 82.5, reps: 6 }]),
        entry('lat', '20', '2026-12-09', [{ kg: 90, reps: 7 }]),
        entry('pullover', '20', '2026-12-09', [{ kg: 24, reps: 10 }]),
      ],
      '20',
      ['lat', 'panca', 'pullover', 'stacchi'].map(lift),
    )
    expect(report.map((l) => [l.track, l.best, l.previous, l.change.label])).toEqual([
      ['lat', { kg: 90, reps: 7 }, { kg: 90, reps: 6 }, '+1 rep'],
      ['panca', { kg: 82.5, reps: 8 }, { kg: 80, reps: 8 }, '+2,5 kg'],
      // First time ever; and a lift with nothing logged today is left out
      ['pullover', { kg: 24, reps: 10 }, null, 'nuovo'],
    ])
  })

  it('compares with the session before this one, not a later one or an empty one', () => {
    const report = buildSessionReport(
      [
        entry('panca', '1', '2026-11-25', [{ kg: 75, reps: 8 }]),
        entry('panca', '2', '2026-12-02', [null]),
        entry('panca', '3', '2026-12-09', [{ kg: 80, reps: 8 }]),
        // Logged later (a run resumed from an older day would see this one)
        entry('panca', '4', '2026-12-16', [{ kg: 90, reps: 8 }]),
      ],
      '3',
      [lift('panca')],
    )
    expect(report[0].previous).toEqual({ kg: 75, reps: 8 })
  })

  it('reads the change on the load: a record by estimated max on a lighter set is not "−10 kg"', () => {
    const days = ['2026-11-11', '2026-11-18', '2026-11-25', '2026-12-02']
    const entries = [
      ...days.map((date, i) => entry('panca', String(i + 1), date, [{ kg: 100, reps: 5 }])),
      entry('panca', '9', '2026-12-09', [{ kg: 100, reps: 5 }, { kg: 90, reps: 10 }]),
    ]
    const [panca] = buildSessionReport(entries, '9', [lift('panca')])
    expect(panca.records).toHaveLength(1)
    expect([panca.best, panca.change]).toEqual([{ kg: 100, reps: 5 }, { label: '=', tone: 'same' }])
  })

  it('lists the records set today on each lift', () => {
    const days = ['2026-11-11', '2026-11-18', '2026-11-25', '2026-12-02']
    const entries = [
      ...days.map((date, i) => entry('panca', String(i + 1), date, [{ kg: 80, reps: 8 }])),
      entry('panca', '9', '2026-12-09', [{ kg: 82.5, reps: 8 }, { kg: 85, reps: 8 }]),
    ]
    const [panca] = buildSessionReport(entries, '9', [lift('panca')])
    expect(panca.records.map((r) => r.set.kg)).toEqual([82.5, 85])
  })
})
