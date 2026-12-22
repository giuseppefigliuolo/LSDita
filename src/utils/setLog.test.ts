import { beforeEach, describe, expect, it } from 'vitest'
import type { SetLogEntry } from '../types'
import {
  clampKg,
  readyToGoUp,
  detectStall,
  STALL_SESSIONS,
  describeRecord,
  detectRecord,
  estimateOneRepMax,
  formatSets,
  formatVolume,
  getBestSet,
  hasRepsPerSet,
  liftSetText,
  parseRepsRange,
  repsGoal,
  setLogTotals,
  getTrackHistory,
  listRecords,
  RECORD_WARMUP_SESSIONS,
  recordHistory,
  recordsOpen,
  repsForSet,
  nextKgStep,
  setsInWeek,
  suggestSet,
  topSet,
  warmupKgText,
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

  it('reads sets with no kilos as reps, never "0 kg"', () => {
    expect(formatSets([{ kg: 0, reps: 12 }, { kg: 0, reps: 12 }, { kg: 0, reps: 10 }], { equipment: 'dumbbells' })).toBe(
      '12 · 12 · 10 ripetizioni',
    )
    expect(formatSets([{ kg: 0, reps: 1 }], { equipment: 'bodyweight' })).toBe('1 ripetizione')
  })

  it('keeps bodyweight pull-ups as corpo libero, not as reps alone', () => {
    expect(formatSets([{ kg: 0, reps: 8 }, { kg: 0, reps: 8 }], { equipment: 'pull_up_bar' })).toBe('corpo libero × 8 · 8')
  })
})

describe('warmupKgText', () => {
  it('writes the kilos with a decimal comma, quarter kilos kept', () => {
    expect(warmupKgText({ equipment: 'barbell' }, 50)).toBe('50 kg')
    expect(warmupKgText({ equipment: 'dumbbells' }, 7.5)).toBe('7,5 kg')
    expect(warmupKgText({ equipment: 'machine' }, 11.25)).toBe('11,25 kg')
  })

  it('writes the ballast of pull-ups with a plus, and none as corpo libero', () => {
    expect(warmupKgText({ equipment: 'pull_up_bar' }, 5)).toBe('+5 kg')
    expect(warmupKgText({ equipment: 'pull_up_bar' }, 2.5)).toBe('+2,5 kg')
    expect(warmupKgText({ equipment: 'pull_up_bar' }, 0)).toBe('corpo libero')
  })

  it('reads the kilos plain for a lift the card no longer has (no equipment known)', () => {
    expect(warmupKgText({}, 40)).toBe('40 kg')
  })
})

describe('liftSetText', () => {
  it('writes one set as kilos × reps', () => {
    expect(liftSetText({ equipment: 'barbell' }, 80, 8)).toBe('80 kg × 8')
    expect(liftSetText({ equipment: 'dumbbells' }, 7.5, 10)).toBe('7,5 kg × 10')
    expect(liftSetText({}, 90, 5)).toBe('90 kg × 5')
  })

  it('takes the reps as the card writes them: a range, the reps of every set', () => {
    expect(liftSetText({ equipment: 'dumbbells' }, 24, '8–10')).toBe('24 kg × 8–10')
    expect(liftSetText({ equipment: 'barbell' }, 85, '8 · 8 · 6')).toBe('85 kg × 8 · 8 · 6')
  })

  it('writes pull-ups with their ballast, or corpo libero, never the reps alone', () => {
    expect(liftSetText({ equipment: 'pull_up_bar' }, 5, 8)).toBe('+5 kg × 8')
    expect(liftSetText({ equipment: 'pull_up_bar' }, 0, 8)).toBe('corpo libero × 8')
    expect(liftSetText({ equipment: 'pull_up_bar' }, 0, 1)).toBe('corpo libero × 1')
  })

  it('with no kilos writes the reps alone, never "0 kg", one rep singular', () => {
    expect(liftSetText({ equipment: 'dumbbells' }, 0, 12)).toBe('12 ripetizioni')
    expect(liftSetText({ equipment: 'bodyweight' }, 0, 20)).toBe('20 ripetizioni')
    expect(liftSetText({ equipment: 'bodyweight' }, 0, 1)).toBe('1 ripetizione')
    expect(liftSetText({ equipment: 'bodyweight' }, 0, '1')).toBe('1 ripetizione')
    expect(liftSetText({ equipment: 'dumbbells' }, 0, '12 · 12 · 10')).toBe('12 · 12 · 10 ripetizioni')
    // A lift the card no longer has: no "0 kg" either
    expect(liftSetText({}, 0, 20)).toBe('20 ripetizioni')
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

  it('starts from the planned load and reps the first time', () => {
    expect(suggestSet(exercise, 1, undefined, undefined)).toEqual({ kg: 85, reps: 8 })
  })

  it('keeps the kilos of the previous set of this run', () => {
    const run = entry({ sets: [{ kg: 82.5, reps: 8 }] })
    expect(suggestSet(exercise, 2, run, undefined)).toEqual({ kg: 82.5, reps: 8 })
    // Even when last time went another way
    const last = entry({ sets: [{ kg: 90, reps: 8 }, { kg: 90, reps: 8 }] })
    expect(suggestSet(exercise, 2, run, last, 85)).toEqual({ kg: 82.5, reps: 8 })
  })

  it('starts from what you lifted last time, not the card, while the card stays the same', () => {
    const spinte = { targetKg: 20, repsPerSet: 10 }
    const last = entry({ sets: [{ kg: 24, reps: 10 }, { kg: 24, reps: 9 }, { kg: 22, reps: 8 }] })
    expect(suggestSet(spinte, 1, undefined, last, 20)).toEqual({ kg: 24, reps: 10 })
    expect(suggestSet(spinte, 3, undefined, last, 20)).toEqual({ kg: 22, reps: 10 })
    // A 4th set nobody did last time: the last one done
    expect(suggestSet(spinte, 4, undefined, last, 20)).toEqual({ kg: 22, reps: 10 })
    // Lighter than planned last time: still yours
    const lighter = entry({ sets: [{ kg: 17.5, reps: 10 }] })
    expect(suggestSet(spinte, 1, undefined, lighter, 20)).toEqual({ kg: 17.5, reps: 10 })
    // A skipped first set last time: the set that was done
    const holed = entry({ sets: [null, { kg: 22.5, reps: 10 }] })
    expect(suggestSet(spinte, 1, undefined, holed, 20)).toEqual({ kg: 22.5, reps: 10 })
    // Last time of an unknown week (another program): what you lifted
    expect(suggestSet(spinte, 1, undefined, last, undefined)).toEqual({ kg: 24, reps: 10 })
  })

  it('follows the card when the coach changed the load since last time', () => {
    const trazioni = { targetKg: 15, repsPerSet: 10 } // week 2: +5 on week 1's 10
    expect(suggestSet(trazioni, 1, undefined, entry({ sets: [{ kg: 10, reps: 10 }] }), 10)).toEqual({ kg: 15, reps: 10 })
    // Already past the new load: never below what you lifted
    expect(suggestSet(trazioni, 1, undefined, entry({ sets: [{ kg: 17.5, reps: 10 }] }), 10)).toEqual({ kg: 17.5, reps: 10 })
    // A lighter week on the card: down to it, unless you were already lighter
    const scarico = { targetKg: 70, repsPerSet: 8 }
    expect(suggestSet(scarico, 1, undefined, entry({ sets: [{ kg: 85, reps: 8 }] }), 85)).toEqual({ kg: 70, reps: 8 })
    expect(suggestSet(scarico, 1, undefined, entry({ sets: [{ kg: 65, reps: 8 }] }), 85)).toEqual({ kg: 65, reps: 8 })
  })

  it('aims at each set\'s own reps when the coach lists them ("8 · 8 · 6")', () => {
    const panca = { targetKg: 85, repsPerSet: 8, repsTarget: '8 · 8 · 6' }
    expect(suggestSet(panca, 1, undefined, undefined)).toEqual({ kg: 85, reps: 8 })
    expect(suggestSet(panca, 3, undefined, undefined)).toEqual({ kg: 85, reps: 6 })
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

  it('breaks even maxes on kilos, then reps (bodyweight pull-ups are all 0)', () => {
    const best = getBestSet([
      entry({ runId: '2', sets: [{ kg: 0, reps: 6 }, { kg: 0, reps: 10 }] }),
      entry({ runId: '1', sets: [{ kg: 0, reps: 12 }, { kg: 0, reps: 12 }] }),
    ])
    expect(best?.set).toEqual({ kg: 0, reps: 12 })
  })
})

describe('topSet', () => {
  it('is the most kilos, then the most reps: a lighter set with many reps is not the top one', () => {
    expect(topSet([entry({ sets: [{ kg: 100, reps: 5 }, null, { kg: 90, reps: 10 }] })])).toEqual({ kg: 100, reps: 5 })
    expect(topSet([entry({ sets: [{ kg: 0, reps: 6 }, { kg: 0, reps: 10 }] })])).toEqual({ kg: 0, reps: 10 })
    expect(topSet([entry({ sets: [null] })])).toBeNull()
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
    expect([0.5, 1, 1.25, 2.5, 5].map((s) => nextKgStep(s))).toEqual([1, 1.25, 2.5, 5, 0.5])
  })

  it('starts over from a step not in the list', () => {
    expect(nextKgStep(2)).toBe(0.5)
  })

  it("keeps the lift's own step from the card in the round (dumbbells by 2 kg)", () => {
    const round = [2]
    for (let i = 0; i < 6; i++) round.push(nextKgStep(round[round.length - 1], 2))
    expect(round).toEqual([2, 2.5, 5, 0.5, 1, 1.25, 2])
    expect(nextKgStep(2.5, 2.5)).toBe(5)
  })
})

describe('useSetLogStore corrections', () => {
  beforeEach(() =>
    useSetLogStore.setState({
      entries: [
        entry({ runId: '1', sets: [{ kg: 80, reps: 6 }, { kg: 80, reps: 88 }, { kg: 80, reps: 5 }], extras: { 3: [{ kg: 60, reps: 6 }] } }),
        entry({ runId: '2', date: '2026-12-08', sets: [{ kg: 82.5, reps: 6 }] }),
      ],
    }),
  )

  it('fixes a typo: the set is no record any more', () => {
    useSetLogStore.getState().editSet('panca:1', 2, { kg: 80, reps: 8 })
    expect(useSetLogStore.getState().entries[0].sets).toEqual([{ kg: 80, reps: 6 }, { kg: 80, reps: 8 }, { kg: 80, reps: 5 }])
  })

  it('takes a set out: a hole in the middle, the end shortened with its drops', () => {
    const { editSet } = useSetLogStore.getState()
    editSet('panca:1', 2, null)
    expect(useSetLogStore.getState().entries[0].sets).toEqual([{ kg: 80, reps: 6 }, null, { kg: 80, reps: 5 }])
    editSet('panca:1', 3, null)
    expect(useSetLogStore.getState().entries[0].sets).toEqual([{ kg: 80, reps: 6 }])
    expect(useSetLogStore.getState().entries[0].extras).toBeUndefined()
  })

  it('drops an entry left with no set, and a whole session on request', () => {
    const { editSet, deleteEntry } = useSetLogStore.getState()
    editSet('panca:2', 1, null)
    expect(useSetLogStore.getState().entries.map((e) => e.id)).toEqual(['panca:1'])
    deleteEntry('panca:1')
    expect(useSetLogStore.getState().entries).toEqual([])
  })

  it('ignores a set or entry that is not there', () => {
    const before = useSetLogStore.getState().entries
    useSetLogStore.getState().editSet('panca:9', 1, null)
    useSetLogStore.getState().editSet('panca:2', 5, { kg: 1, reps: 1 })
    expect(useSetLogStore.getState().entries).toBe(before)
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

describe('repsForSet', () => {
  it('reads per-set reps from the target, the last one for any set after', () => {
    const ex = { repsPerSet: 8, repsTarget: '8 · 8 · 6' }
    expect([1, 2, 3, 4].map((set) => repsForSet(ex, set))).toEqual([8, 8, 6, 6])
  })

  it('keeps repsPerSet for a range or no target', () => {
    expect(repsForSet({ repsPerSet: 10, repsTarget: '8–10' }, 3)).toBe(10)
    expect(repsForSet({ repsPerSet: 6 }, 2)).toBe(6)
  })
})

describe('repsGoal', () => {
  it('shows a range as the coach writes it, whatever the set', () => {
    expect(repsGoal({ repsPerSet: 12, repsTarget: '10–12' }, 1)).toBe('10–12')
    expect(repsGoal({ repsPerSet: 12, repsTarget: '10–12' }, 3)).toBe('10–12')
    // A hyphen typed in an uploaded program reads the same
    expect(repsGoal({ repsPerSet: 15, repsTarget: '12 - 15' }, 2)).toBe('12–15')
  })

  it('shows the set\'s own reps for a list, else repsPerSet', () => {
    const ex = { repsPerSet: 8, repsTarget: '8 · 8 · 6' }
    expect([1, 2, 3].map((set) => repsGoal(ex, set))).toEqual(['8', '8', '6'])
    expect(repsGoal({ repsPerSet: 6 }, 1)).toBe('6')
  })

  it('reads the two ends of a range, nothing else', () => {
    expect(parseRepsRange('6–8')).toEqual([6, 8])
    expect(parseRepsRange('8 · 8 · 6')).toBeNull()
    expect(parseRepsRange('10')).toBeNull()
    expect(parseRepsRange(undefined)).toBeNull()
  })

  it('tells a list of per-set reps from a range', () => {
    expect(hasRepsPerSet({ repsTarget: '8 · 8 · 6' })).toBe(true)
    expect(hasRepsPerSet({ repsTarget: '10–12' })).toBe(false)
    expect(hasRepsPerSet({})).toBe(false)
  })
})

describe('setLogTotals', () => {
  it('counts the sets without drops, the volume with them', () => {
    const totals = setLogTotals([
      entry({ runId: '1', sets: [{ kg: 80, reps: 6 }, null, { kg: 80, reps: 5 }] }),
      entry({ runId: '2', track: 'curl', sets: [{ kg: 20, reps: 10 }], extras: { 1: [{ kg: 15, reps: 8 }, { kg: 10, reps: 6 }] } }),
    ])
    expect(totals).toEqual({ sets: 3, volumeKg: 80 * 11 + 200 + 120 + 60 })
  })

  it('writes the volume in kilos up to a ton, then in tons', () => {
    expect(formatVolume(0)).toBe('0 kg')
    expect(formatVolume(849.6)).toBe('850 kg')
    expect(formatVolume(999.6)).toBe('1 t')
    expect(formatVolume(12_440)).toBe('12,4 t')
  })
})

describe('setsInWeek', () => {
  it('counts the sets logged in that week of that program, holes left out, whatever the calendar days', () => {
    const at = (date: string, weekNumber: number, sets: SetLogEntry['sets'], programId = 'chiurazzi_ottobre'): SetLogEntry => ({
      id: `p:${date}`, track: 'p', exerciseName: 'Panca', programId: programId as SetLogEntry['programId'],
      weekNumber, date, runId: date, sets,
    })
    expect(
      setsInWeek(
        [
          // Week 1 started on a Wednesday: its sessions straddle the weekend
          at('2026-12-02', 1, [{ kg: 80, reps: 6 }, null, { kg: 80, reps: 5 }]),
          at('2026-12-07', 1, [{ kg: 80, reps: 6 }]),
          at('2026-12-09', 2, [{ kg: 80, reps: 6 }]),
          at('2026-12-03', 1, [{ kg: 80, reps: 6 }], 'custom'),
        ],
        'chiurazzi_ottobre',
        1,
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
      // Two more days of history before: records are open from 4 Dec
      entry({ runId: '0a', date: '2026-10-20', sets: [{ kg: 75, reps: 6 }] }),
      entry({ runId: '0b', date: '2026-10-27', sets: [{ kg: 77.5, reps: 6 }] }),
    ]
    expect(listRecords(entries).map((r) => [r.date, r.set.kg, r.set.reps, r.kind])).toEqual([
      ['2026-12-08', 85, 7, 'max'],
      ['2026-12-08', 85, 6, 'max'],
      ['2026-12-04', 82.5, 6, 'max'],
    ])
  })

  it('lists no record in the first 3 days of a lift: the loads are still being found', () => {
    const entries = [
      entry({ runId: '1', date: '2026-11-01', sets: [{ kg: 60, reps: 8 }] }),
      entry({ runId: '2', date: '2026-11-08', sets: [{ kg: 70, reps: 8 }] }), // 2nd day: too soon
      entry({ runId: '3', date: '2026-11-15', sets: [{ kg: 75, reps: 8 }] }), // 3rd day: too soon
      entry({ runId: '4', date: '2026-11-22', sets: [{ kg: 75, reps: 8 }, { kg: 77.5, reps: 8 }] }), // 4th day
    ]
    // The early sets still count as the best to beat
    expect(listRecords(entries).map((r) => [r.date, r.set.kg, r.previous.kg])).toEqual([['2026-11-22', 77.5, 75]])
  })

  it('counts days, not weeks: a try-out session and a month off is still one day', () => {
    const entries = [
      entry({ runId: '1', date: '2026-12-08', sets: [{ kg: 40, reps: 6 }] }), // trying the app
      entry({ runId: '2', date: '2027-01-12', sets: [{ kg: 80, reps: 6 }] }),
      // Started over the same day: still the 3rd day
      entry({ runId: '3', date: '2027-01-19', sets: [{ kg: 82.5, reps: 6 }] }),
      entry({ runId: '4', date: '2027-01-19', sets: [{ kg: 85, reps: 6 }] }),
    ]
    expect(listRecords(entries)).toEqual([])
  })

  it('tells each record\'s program and week', () => {
    const entries = [1, 2, 3, 4].map((n) =>
      entry({ runId: String(n), date: `2026-11-0${n}`, weekNumber: n, sets: [{ kg: 70 + n, reps: 8 }] }),
    )
    expect(listRecords(entries).map((r) => [r.programId, r.weekNumber])).toEqual([['chiurazzi_ottobre', 4]])
  })

  it('tells the run each record was set in', () => {
    const entries = [1, 2, 3, 4].map((n) =>
      entry({ runId: String(n), date: `2026-11-0${n}`, sets: [{ kg: 70 + n, reps: 8 }] }),
    )
    expect(listRecords(entries).map((r) => r.runId)).toEqual(['4'])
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
  const days = (...dates: string[]) => dates.map((date, i) => entry({ runId: String(i), date, sets: [{ kg: 60, reps: 8 }] }))

  it('opens on the 4th day the lift is logged, whatever the weeks between', () => {
    expect(RECORD_WARMUP_SESSIONS).toBe(3)
    const log = days('2026-11-01', '2026-11-08', '2026-11-15')
    expect(recordsOpen(log, 'panca', '2026-11-15')).toBe(false) // a 2nd run on the 3rd day
    expect(recordsOpen(log, 'panca', '2026-11-16')).toBe(true)
    expect(recordsOpen(log, 'stacchi', '2026-11-16')).toBe(false)
  })

  it('starting from week 4 of a card is day one: no records for anything yet', () => {
    expect(recordsOpen(days('2026-12-09'), 'panca', '2026-12-16')).toBe(false)
  })

  it('leaves out runs with nothing logged', () => {
    const log = [...days('2026-11-01', '2026-11-08'), entry({ runId: 'x', date: '2026-11-10', sets: [null] })]
    expect(recordsOpen(log, 'panca', '2026-11-16')).toBe(false)
  })
})

describe('recordHistory', () => {
  it('is the other runs and this run\'s sets before this one, never this set\'s own first try', () => {
    const log = [
      entry({ runId: '1', date: '2026-11-01', sets: [{ kg: 80, reps: 6 }] }),
      // Set 2 logged, then the app closed during "Nuovo record!": set 2 is done again
      entry({ runId: '2', date: '2026-12-01', sets: [{ kg: 82.5, reps: 6 }, { kg: 85, reps: 6 }] }),
      entry({ track: 'stacchi', runId: '2', date: '2026-12-01', sets: [{ kg: 120, reps: 6 }] }),
    ]
    expect(recordHistory(log, 'panca', '2', 2)).toEqual([{ kg: 80, reps: 6 }, { kg: 82.5, reps: 6 }])
    expect(detectRecord(recordHistory(log, 'panca', '2', 2), { kg: 85, reps: 6 })?.kind).toBe('max')
  })
})

describe('describeRecord', () => {
  it('says the estimated max to the half kilo, or the reps', () => {
    expect(describeRecord({ kind: 'max', set: { kg: 85, reps: 8 } })).toBe('massimale stimato 107,5 kg')
    expect(describeRecord({ kind: 'reps', set: { kg: 72.5, reps: 10 } })).toBe('record a 10 rep')
  })
})

describe('readyToGoUp', () => {
  const ex = { repsTarget: '10–12', sets: 3 }
  it('suggests one step more when every set closed the top of the range', () => {
    expect(readyToGoUp(ex, [{ kg: 25, reps: 12 }, { kg: 25, reps: 12 }, { kg: 25, reps: 13 }], 2.5)).toEqual({ from: 25, to: 27.5 })
  })
  it('waits while a set is under the top, missing, or at other kilos', () => {
    expect(readyToGoUp(ex, [{ kg: 25, reps: 12 }, { kg: 25, reps: 11 }, { kg: 25, reps: 12 }], 2.5)).toBeNull()
    expect(readyToGoUp(ex, [{ kg: 25, reps: 12 }, null, { kg: 25, reps: 12 }], 2.5)).toBeNull()
    expect(readyToGoUp(ex, [{ kg: 25, reps: 12 }, { kg: 25, reps: 12 }], 2.5)).toBeNull()
    expect(readyToGoUp(ex, [{ kg: 25, reps: 12 }, { kg: 22.5, reps: 12 }, { kg: 25, reps: 12 }], 2.5)).toBeNull()
  })
  it('needs a range of reps', () => {
    expect(readyToGoUp({ repsTarget: undefined, sets: 1 }, [{ kg: 25, reps: 12 }], 2.5)).toBeNull()
  })
})

describe('detectStall', () => {
  const lift = { sets: 3, repsTarget: '8–10' }
  const session = (runId: string, date: string, kg: number, reps: number[], weekNumber = 1) =>
    entry({ runId, date, weekNumber, sets: reps.map((r) => ({ kg, reps: r })) })
  // Newest first, as getTrackHistory gives them
  const stuck = [
    session('4', '2026-12-15', 24, [9, 8, 8]),
    session('3', '2026-12-10', 24, [9, 9, 8]),
    session('2', '2026-12-05', 24, [9, 8, 8]),
  ]

  it(`reads ${STALL_SESSIONS} sessions at the same kilos with the reps not going up as stuck, and goes 10 % down`, () => {
    expect(detectStall(lift, stuck, 2)).toEqual({ kg: 24, sessions: 3, lighter: 22 })
  })

  it('counts every session it has been stuck for: back to the last one with fewer reps than now', () => {
    expect(detectStall(lift, [...stuck, session('1', '2026-12-01', 24, [10, 9, 8])], 2)?.sessions).toBe(4)
    expect(detectStall(lift, [...stuck, session('1', '2026-12-01', 24, [8, 8, 7])], 2)?.sessions).toBe(3)
  })

  it('is nothing with fewer sessions, other kilos, the reps going up or a set missing', () => {
    expect(detectStall(lift, stuck.slice(0, 2), 2)).toBeNull()
    expect(detectStall(lift, [stuck[0], stuck[1], session('2', '2026-12-05', 22, [10, 10, 9])], 2)).toBeNull()
    expect(detectStall(lift, [session('4', '2026-12-15', 24, [10, 9, 9]), stuck[1], stuck[2]], 2)).toBeNull()
    expect(detectStall(lift, [session('4', '2026-12-15', 24, [9, 8]), stuck[1], stuck[2]], 2)).toBeNull()
  })

  it('leaves it to the card when the coach moved the load in between, and to "Pronto a salire" at the top', () => {
    const planned = (e: SetLogEntry) => (e.runId === '2' ? 22 : 24)
    expect(detectStall(lift, stuck, 2, planned)).toBeNull()
    const top = [10, 10, 10]
    expect(detectStall(lift, [session('4', '2026-12-15', 24, top), session('3', '2026-12-10', 24, top), session('2', '2026-12-05', 24, top)], 2)).toBeNull()
  })

  it('goes down one step when 10 % rounds back to the same kilos', () => {
    const ten = stuck.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s!, kg: 10 })) }))
    expect(detectStall(lift, ten, 5)?.lighter).toBe(5)
    expect(detectStall(lift, ten, 1)?.lighter).toBe(9)
  })
})
