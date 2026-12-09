import { beforeEach, describe, expect, it } from 'vitest'
import type { SetLogEntry } from '../types'
import {
  clampKg,
  describeRecord,
  detectRecord,
  estimateOneRepMax,
  formatSets,
  getBestSet,
  getTrackHistory,
  listRecords,
  RECORD_WARMUP_DAYS,
  recordsOpen,
  trackFirstDate,
  nextKgStep,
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

  it('keeps quarter kilos (a +1,25 on the bar)', () => {
    expect(formatSets([{ kg: 11.25, reps: 8 }])).toBe('11,25 kg × 8')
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

describe('nextKgStep', () => {
  it('goes 0,5 → 1 → 1,25 → 2,5 → 5 and round again', () => {
    expect([0.5, 1, 1.25, 2.5, 5].map(nextKgStep)).toEqual([1, 1.25, 2.5, 5, 0.5])
  })

  it('starts over from a step not in the list', () => {
    expect(nextKgStep(2)).toBe(0.5)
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

describe('detectRecord', () => {
  const history = [
    { kg: 80, reps: 6 },
    { kg: 80, reps: 5 },
    { kg: 70, reps: 10 },
  ]

  it('is a max record when the estimated max beats every earlier set', () => {
    // 80 × 6 → 96; 82.5 × 6 → 99
    expect(detectRecord(history, { kg: 82.5, reps: 6 })).toEqual({
      kind: 'max',
      set: { kg: 82.5, reps: 6 },
      previous: { kg: 80, reps: 6 },
    })
  })

  it('is a reps record with more kilos than ever at those reps, below the best max', () => {
    // 72.5 × 10 → 96.7: below 100 × 5 (116.7), but the most ever at 10 reps
    expect(detectRecord([...history, { kg: 100, reps: 5 }], { kg: 72.5, reps: 10 })).toEqual({
      kind: 'reps',
      set: { kg: 72.5, reps: 10 },
      previous: { kg: 70, reps: 10 },
    })
    // A rep count never done before is no record of its own
    expect(detectRecord([...history, { kg: 100, reps: 5 }], { kg: 60, reps: 12 })).toBeNull()
  })

  it('is no record when equal, lighter, the first time, or without kilos', () => {
    expect(detectRecord(history, { kg: 80, reps: 6 })).toBeNull()
    expect(detectRecord(history, { kg: 60, reps: 12 })).toBeNull()
    expect(detectRecord([], { kg: 100, reps: 5 })).toBeNull()
    expect(detectRecord(history, { kg: 0, reps: 20 })).toBeNull()
  })
})

describe('listRecords', () => {
  it('replays the log in order and lists the records newest first', () => {
    const entries = [
      entry({ runId: '3', date: '2026-12-08', sets: [{ kg: 85, reps: 6 }, { kg: 85, reps: 7 }] }),
      entry({ runId: '1', date: '2026-11-01', sets: [{ kg: 80, reps: 6 }] }),
      entry({ runId: '2', date: '2026-12-04', sets: [{ kg: 80, reps: 6 }, null, { kg: 82.5, reps: 6 }] }),
    ]
    expect(listRecords(entries).map((r) => [r.date, r.set.kg, r.set.reps, r.kind])).toEqual([
      ['2026-12-08', 85, 7, 'max'],
      ['2026-12-08', 85, 6, 'max'],
      ['2026-12-04', 82.5, 6, 'max'],
    ])
  })

  it('lists no record in the first 3 weeks of a lift: the loads are still being found', () => {
    const entries = [
      entry({ runId: '1', date: '2026-11-01', sets: [{ kg: 60, reps: 8 }] }),
      entry({ runId: '2', date: '2026-11-15', sets: [{ kg: 70, reps: 8 }] }), // day 14: too soon
      entry({ runId: '3', date: '2026-11-21', sets: [{ kg: 75, reps: 8 }] }), // day 20: too soon
      entry({ runId: '4', date: '2026-11-22', sets: [{ kg: 75, reps: 8 }, { kg: 77.5, reps: 8 }] }), // day 21
    ]
    // The early sets still count as the best to beat
    expect(listRecords(entries).map((r) => [r.date, r.set.kg, r.previous.kg])).toEqual([['2026-11-22', 77.5, 75]])
  })

  it('keeps each lift apart', () => {
    const entries = [
      entry({ track: 'panca', runId: '1', sets: [{ kg: 80, reps: 6 }] }),
      entry({ track: 'stacchi', runId: '2', sets: [{ kg: 100, reps: 6 }] }),
    ]
    expect(listRecords(entries)).toEqual([])
  })
})

describe('recordsOpen', () => {
  it('opens 21 days after the first logged set, never for a lift never logged', () => {
    expect(RECORD_WARMUP_DAYS).toBe(21)
    expect(recordsOpen('2026-11-01', '2026-11-21')).toBe(false)
    expect(recordsOpen('2026-11-01', '2026-11-22')).toBe(true)
    // Across the DST change at the end of October
    expect(recordsOpen('2026-10-20', '2026-11-10')).toBe(true)
    expect(recordsOpen(undefined, '2026-11-22')).toBe(false)
  })

  it('takes the first day a lift has a logged set', () => {
    const entries = [
      entry({ runId: '2', date: '2026-11-05', sets: [{ kg: 60, reps: 8 }] }),
      entry({ runId: '1', date: '2026-11-01', sets: [null] }), // opened, nothing logged
    ]
    expect(trackFirstDate(entries, 'panca')).toBe('2026-11-05')
    expect(trackFirstDate(entries, 'stacchi')).toBeUndefined()
  })
})

describe('describeRecord', () => {
  it('says the estimated max to the half kilo, or the reps', () => {
    expect(describeRecord({ kind: 'max', set: { kg: 85, reps: 8 } })).toBe('massimale stimato 107,5 kg')
    expect(describeRecord({ kind: 'reps', set: { kg: 72.5, reps: 10 } })).toBe('record a 10 rep')
  })
})
