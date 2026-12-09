import { beforeEach, describe, expect, it } from 'vitest'
import type { SetLogEntry } from '../types'
import {
  clampKg,
  estimateOneRepMax,
  formatSets,
  getBestSet,
  getTrackHistory,
  setsThisWeek,
  suggestSet,
} from './setLog'
import { useSetLogStore } from '../store/useSetLogStore'

function entry(partial: Partial<SetLogEntry>): SetLogEntry {
  const track = partial.track ?? 'panca'
  const runId = partial.runId ?? '1'
  return {
    id: `${track}:${runId}`,
    track,
    exerciseName: 'Panca piana',
    programId: 'chiurazzi_ottobre',
    weekNumber: 1,
    date: '2026-12-01',
    runId,
    sets: [],
    ...partial,
  }
}

describe('formatSets', () => {
  it('writes the weight once when every set has it', () => {
    expect(formatSets([{ kg: 85, reps: 8 }, { kg: 85, reps: 8 }, { kg: 85, reps: 6 }])).toBe(
      '85 kg × 8 · 8 · 6',
    )
  })

  it('writes each set when the weight changes, with a decimal comma', () => {
    expect(formatSets([{ kg: 7.5, reps: 10 }, null, { kg: 10, reps: 8 }])).toBe(
      '7,5 kg × 10 · 10 kg × 8',
    )
  })

  it('shows a dash with nothing logged', () => {
    expect(formatSets([null])).toBe('—')
  })
})

describe('getTrackHistory', () => {
  it('keeps the lift, newest first, without the run under way or empty entries', () => {
    const list = [
      entry({ runId: '10', date: '2026-12-01', sets: [{ kg: 80, reps: 6 }] }),
      entry({ runId: '30', date: '2026-12-08', sets: [{ kg: 85, reps: 6 }] }),
      entry({ runId: '20', date: '2026-12-08', sets: [{ kg: 85, reps: 5 }] }),
      entry({ runId: '40', date: '2026-12-09', sets: [null] }),
      entry({ track: 'lat', runId: '50', date: '2026-12-10', sets: [{ kg: 90, reps: 5 }] }),
      entry({ runId: '60', date: '2026-12-11', sets: [{ kg: 90, reps: 5 }] }),
    ]
    expect(getTrackHistory(list, 'panca', '60').map((e) => e.runId)).toEqual(['30', '20', '10'])
  })
})

describe('suggestSet', () => {
  const exercise = { targetKg: 85, repsPerSet: 8 }

  it('starts from the planned load and reps', () => {
    expect(suggestSet(exercise, 1, undefined, undefined)).toEqual({ kg: 85, reps: 8 })
  })

  it('keeps the kilos of the previous set of this run', () => {
    const run = entry({ sets: [{ kg: 82.5, reps: 8 }] })
    expect(suggestSet(exercise, 2, run, undefined)).toEqual({ kg: 82.5, reps: 8 })
  })

  it('falls back to last time when the program has no load', () => {
    const last = entry({ sets: [{ kg: 20, reps: 10 }, { kg: 22.5, reps: 8 }] })
    expect(suggestSet({ repsPerSet: 10 }, 2, undefined, last)).toEqual({ kg: 22.5, reps: 10 })
    expect(suggestSet({ repsPerSet: 10 }, 3, undefined, last)).toEqual({ kg: 22.5, reps: 10 })
    expect(suggestSet({ repsPerSet: 10 }, 1, undefined, undefined)).toEqual({ kg: 0, reps: 10 })
  })
})

describe('best set', () => {
  it('compares sets of different reps by estimated max', () => {
    expect(estimateOneRepMax({ kg: 100, reps: 1 })).toBe(100)
    expect(estimateOneRepMax({ kg: 80, reps: 10 })).toBeCloseTo(106.67, 1)
    const best = getBestSet([
      entry({ runId: '1', sets: [{ kg: 85, reps: 6 }] }),
      entry({ runId: '2', sets: [{ kg: 80, reps: 10 }] }),
    ])
    expect(best?.set).toEqual({ kg: 80, reps: 10 })
    expect(best?.entry.runId).toBe('2')
    expect(getBestSet([])).toBeNull()
  })
})

describe('clampKg', () => {
  it('keeps kilos sane', () => {
    expect(clampKg(-3)).toBe(0)
    expect(clampKg(Number.NaN)).toBe(0)
    expect(clampKg(9999)).toBe(500)
    expect(clampKg(22.4)).toBe(22.5)
  })
})

describe('useSetLogStore.logSet', () => {
  beforeEach(() => useSetLogStore.setState({ entries: [] }))

  const meta = {
    track: 'panca',
    exerciseName: 'Panca piana',
    programId: 'chiurazzi_ottobre' as const,
    weekNumber: 2,
    date: '2026-12-08',
    runId: '123',
  }

  it('fills one entry per run, set by set, and overwrites a set logged again', () => {
    const { logSet } = useSetLogStore.getState()
    logSet(meta, 1, { kg: 80, reps: 8 })
    logSet(meta, 3, { kg: 80, reps: 6 })
    logSet(meta, 1, { kg: 80, reps: 7 })
    const { entries } = useSetLogStore.getState()
    expect(entries).toHaveLength(1)
    expect(entries[0].id).toBe('panca:123')
    expect(entries[0].sets).toEqual([{ kg: 80, reps: 7 }, null, { kg: 80, reps: 6 }])
  })

  it('starts a new entry for another run', () => {
    const { logSet } = useSetLogStore.getState()
    logSet(meta, 1, { kg: 80, reps: 8 })
    logSet({ ...meta, runId: '456' }, 1, { kg: 82.5, reps: 8 })
    expect(useSetLogStore.getState().entries.map((e) => e.id)).toEqual(['panca:123', 'panca:456'])
  })
})

describe('setsThisWeek', () => {
  it('counts the sets logged Monday to Sunday of this week, holes left out', () => {
    const now = new Date(2026, 11, 9) // Wednesday
    const at = (date: string, sets: SetLogEntry['sets']): SetLogEntry => ({
      id: `p:${date}`, track: 'p', exerciseName: 'Panca', programId: 'chiurazzi_ottobre',
      weekNumber: 1, date, runId: date, sets,
    })
    expect(
      setsThisWeek(
        [
          at('2026-12-07', [{ kg: 80, reps: 6 }, null, { kg: 80, reps: 5 }]),
          at('2026-12-13', [{ kg: 80, reps: 6 }]),
          at('2026-12-06', [{ kg: 80, reps: 6 }]),
        ],
        now,
      ),
    ).toBe(3)
  })
})
