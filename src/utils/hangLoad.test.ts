import { describe, expect, it } from 'vitest'
import type { CompletedWorkout, Exercise, ResolvedLoad } from '../types'
import {
  adjustResolvedLoad,
  bestHangTotals,
  canAdjustLoad,
  DEFAULT_HANG_STEP,
  describeAdjust,
  findHangRecords,
  formatPercentBw,
  hangChange,
  hangHistories,
  hangPercent,
  hangStepFor,
  newHangRecords,
  roundAdjust,
  withLoadAdjust,
} from './hangLoad'
import { recordExercise } from './lastTime'
import { getLoadTag } from './loadTag'

const card: ResolvedLoad = { testLabel: 'CR mano aperta 20 mm', percent: 92, reference: 74, total: 68, offload: -1 }
const trave: Exercise = {
  id: 'la-s1-trave-oh',
  name: 'Trave mano aperta 20 mm',
  description: '',
  equipment: 'hangboard',
  type: 'timed_hang',
  illustration: 'max-hang-open',
  sets: 3,
  repsPerSet: 1,
  hangTime: 10,
  restBetweenReps: 0,
  restBetweenSets: 120,
  load: { test: 'cr_open_hand', percent: 92 },
  resolvedLoad: card,
  weight: '68 kg tot · zavorra +1 kg',
}

describe('the hangboard load moved in the session', () => {
  it('adds to the total and takes from the offload, remembering the move', () => {
    expect(adjustResolvedLoad(card, 2)).toEqual({ ...card, total: 70, offload: -3, adjust: 2 })
    expect(adjustResolvedLoad(card, -1)).toMatchObject({ total: 67, offload: 0, adjust: -1 })
    expect(adjustResolvedLoad(card, 0)).toBe(card)
  })

  it('moves only a CR load with the CR entered', () => {
    expect(canAdjustLoad(trave)).toBe(true)
    expect(canAdjustLoad({ ...trave, resolvedLoad: { ...card, total: null, offload: null } })).toBe(false)
    expect(canAdjustLoad({ ...trave, load: undefined })).toBe(false)
  })

  it('rewrites the text and the load tag, naming the card', () => {
    const moved = withLoadAdjust(trave, 2)
    expect(moved.weight).toBe('70 kg tot · zavorra +3 kg')
    expect(getLoadTag(moved)).toMatchObject({ kind: 'ballast', value: '+3 kg', detail: ['70 kg tot', 'scheda 68'] })
    expect(withLoadAdjust(trave, 0)).toBe(trave)
    expect(describeAdjust(2)).toBe('+2 kg sulla scheda')
    expect(describeAdjust(-1)).toBe('−1 kg sulla scheda')
  })

  it('shows the 1,25 kg plates as they are, never rounded to 1,3', () => {
    const moved = withLoadAdjust(trave, roundAdjust(1.25 + 2.5))
    expect(moved.weight).toBe('71,75 kg tot · zavorra +4,75 kg')
    expect(getLoadTag(moved)).toMatchObject({ value: '+4,75 kg', detail: ['71,75 kg tot', 'scheda 68'] })
    expect(describeAdjust(-1.25)).toBe('−1,25 kg sulla scheda')
    expect(roundAdjust(0.1 + 0.2)).toBe(0.3)
  })

  it('saves the load as hung, with the card one when moved', () => {
    expect(recordExercise(withLoadAdjust(trave, -1), 3, 3).load).toEqual({ total: 67, offload: 0, planned: 68 })
    expect(recordExercise(trave, 3, 3).load).toEqual({ total: 68, offload: -1 })
  })
})

/** A session of the open hand grip at `total` kilos, weighing `bodyweight` that day */
const session = (id: string, date: string, total: number, planned?: number, bodyweight = 67): CompletedWorkout => ({
  id,
  date,
  weekNumber: 1,
  dayType: 'finger_strength',
  dayTitle: 'Forza',
  completedAt: `${date}T12:00:00.000Z`,
  durationSeconds: 1800,
  exercisesCompleted: 1,
  exercisesTotal: 1,
  skippedExercises: [],
  exercises: [
    {
      exerciseId: 'x',
      name: 'Trave mano aperta 20 mm',
      setsDone: 3,
      setsPlanned: 3,
      load: { total, offload: bodyweight - total, ...(planned != null ? { planned } : {}) },
    },
    { exerciseId: 'y', name: 'Hammer curl', setsDone: 3, setsPlanned: 3, weight: 'manubri medi' },
  ],
})

describe('the step per grip', () => {
  it('is the one picked for the grip, else 1 kg', () => {
    const steps = { 'Trave mano aperta 20 mm': 1.25, 'Vecchia presa': 3 }
    expect(hangStepFor(steps, 'Trave mano aperta 20 mm')).toBe(1.25)
    expect(hangStepFor(steps, 'Trave semi-arcuata 20 mm')).toBe(DEFAULT_HANG_STEP)
    expect(hangStepFor(steps, 'Vecchia presa')).toBe(1)
    expect(hangStepFor(undefined, 'x')).toBe(1)
  })
})

describe('Progressi → Trave', () => {
  it('lists each hangboard exercise oldest session first, with the change from the one before', () => {
    const [h] = hangHistories([session('b', '2026-11-30', 68, 69), session('a', '2026-11-23', 67)])
    expect(h.name).toBe('Trave mano aperta 20 mm')
    expect(h.sessions.map((s) => s.total)).toEqual([67, 68])
    expect(h.sessions[1].planned).toBe(69)
    // 67 → 68 kg at 67 kg of bodyweight: 100% → 101%
    expect(hangChange(h.sessions)).toEqual({ label: '+1% PC', tone: 'up' })
    expect(hangChange(h.sessions.slice(0, 1))).toBeNull()
  })

  it('leaves out exercises with no CR load and sessions from before 1.22', () => {
    expect(hangHistories([{ ...session('a', '2026-11-23', 67), exercises: undefined }])).toEqual([])
  })

  it("reads each session's bodyweight from its load: total + offload", () => {
    const [h] = hangHistories([session('a', '2026-11-23', 70, undefined, 68), session('b', '2026-11-30', 70, undefined, 66)])
    expect(h.sessions.map((s) => s.bodyweight)).toEqual([68, 66])
    expect(h.sessions.map((s) => formatPercentBw(hangPercent(s)!))).toEqual(['103% PC', '106% PC'])
  })

  it('compares in % of bodyweight: 2 kg lighter with the same ballast is not weaker', () => {
    // Zavorra +3 kg both times: 71 kg at 68, 69 kg at 66 → 104% and 105%
    const [h] = hangHistories([session('a', '2026-11-23', 71, undefined, 68), session('b', '2026-11-30', 69, undefined, 66)])
    expect(hangChange(h.sessions)).toEqual({ label: '+1% PC', tone: 'up' })
    // Same total 2 kg heavier: less of the bodyweight
    const [heavier] = hangHistories([session('a', '2026-11-23', 70, undefined, 66), session('b', '2026-11-30', 70, undefined, 68)])
    expect(hangChange(heavier.sessions)).toEqual({ label: '−3% PC', tone: 'down' })
    // Half a kilo more on the board, half a kilo more on the scale: 103% both times
    const [same] = hangHistories([session('a', '2026-11-23', 70, undefined, 68), session('b', '2026-11-30', 70.5, undefined, 68.5)])
    expect(hangChange(same.sessions)).toEqual({ label: '=', tone: 'same' })
  })

  it("falls back to today's bodyweight, then to kilos, when a session has no offload", () => {
    const broken = (s: CompletedWorkout): CompletedWorkout => ({
      ...s,
      exercises: s.exercises!.map((e) => (e.load ? { ...e, load: { total: e.load.total } as never } : e)),
    })
    const [h] = hangHistories([broken(session('a', '2026-11-23', 67)), broken(session('b', '2026-11-30', 68))])
    expect(h.sessions[0].bodyweight).toBeUndefined()
    expect(hangPercent(h.sessions[0])).toBeNull()
    expect(hangPercent(h.sessions[0], 67)).toBe(100)
    expect(hangChange(h.sessions, 67)).toEqual({ label: '+1% PC', tone: 'up' })
    expect(hangChange(h.sessions)).toEqual({ label: '+1 kg', tone: 'up' })
  })
})

describe('Record alla trave', () => {
  const run = (total: number, setsDone = 3, bodyweight = 67) => ({
    exerciseId: 'x',
    name: 'Trave mano aperta 20 mm',
    setsDone,
    setsPlanned: 3,
    load: { total, offload: bodyweight - total },
  })

  it('takes the heaviest hang of each grip, leaving out the run itself', () => {
    const best = bestHangTotals(
      [session('a', '2026-11-23', 67), session('b', '2026-11-30', 69), session('now', '2026-12-07', 72)],
      'now',
    )
    expect(best).toEqual(new Map([['Trave mano aperta 20 mm', 69]]))
  })

  it('celebrates a grip hung heavier than ever, with the old best and the bodyweight', () => {
    const best = new Map([['Trave mano aperta 20 mm', 69]])
    expect(findHangRecords([run(70)], best)).toEqual([
      { name: 'Trave mano aperta 20 mm', total: 70, previous: 69, bodyweight: 67 },
    ])
    // The same load is not a record, nor a lighter one
    expect(findHangRecords([run(69)], best)).toEqual([])
    expect(findHangRecords([run(60)], best)).toEqual([])
  })

  it('has nothing to beat the first time, and skips a grip left before its first set', () => {
    expect(findHangRecords([run(70)], new Map())).toEqual([])
    expect(findHangRecords([run(75, 0)], new Map([['Trave mano aperta 20 mm', 69]]))).toEqual([])
  })

  it('celebrates a grip done twice once, at its heavier load', () => {
    const records = findHangRecords([run(70), run(72), run(71)], new Map([['Trave mano aperta 20 mm', 69]]))
    expect(records).toEqual([{ name: 'Trave mano aperta 20 mm', total: 72, previous: 69, bodyweight: 67 }])
  })

  it('goes through the moved load: the card at 68 moved to 70 beats a best of 69', () => {
    const done = recordExercise(withLoadAdjust(trave, 2), 3, 3)
    expect(findHangRecords([done], new Map([['Trave mano aperta 20 mm', 69]]))).toMatchObject([{ total: 70, previous: 69 }])
  })

  describe('a session written down by hand', () => {
    const history = [session('a', '2026-11-23', 67), session('b', '2026-11-30', 69)]

    it('celebrates a grip above the best of the other sessions', () => {
      const written = session('manual', '2026-12-07', 70)
      expect(newHangRecords([...history, written], written)).toMatchObject([{ total: 70, previous: 69 }])
      expect(newHangRecords(history, session('manual', '2026-12-07', 69))).toEqual([])
    })

    it("doesn't celebrate again a run corrected at the same load, but does one moved higher", () => {
      const before = session('manual', '2026-12-07', 70)
      // Saved again, also moved to another day (a new id)
      const after = session('manual-2', '2026-12-06', 70)
      expect(newHangRecords([...history, before], after, before)).toEqual([])
      expect(newHangRecords([...history, before], session('manual-2', '2026-12-06', 71), before)).toMatchObject([
        { total: 71, previous: 69 },
      ])
    })

    it('celebrates an interrupted run finished by hand: it never reached its final screen', () => {
      const interrupted = { ...session('run', '2026-12-07', 70), partial: true }
      expect(newHangRecords([...history, interrupted], session('run', '2026-12-07', 70), interrupted)).toMatchObject([
        { total: 70, previous: 69 },
      ])
    })
  })
})
