import { describe, expect, it } from 'vitest'
import type { CompletedExercise, Exercise, SetLogEntry } from '../types'
import { liftPlan, type LiftPlanInput } from './liftPlan'
import { formatWarmup, pairWarmups, warmupSets } from './liftWarmup'

function lift(over: Partial<Exercise> & Pick<Exercise, 'id' | 'track' | 'name'>): Exercise {
  return { type: 'reps', sets: 3, repsPerSet: 8, hangTime: 0, restBetweenSets: 120, kgStep: 2.5, ...over } as Exercise
}

const panca = lift({ id: 'panca', track: 'gc-panca', name: 'Panca piana', equipment: 'barbell', targetKg: 80, repsPerSet: 6, illustration: 'bench-press' })
const lat = lift({ id: 'lat', track: 'gc-lat-machine', name: 'Lat machine', equipment: 'machine', targetKg: 90, repsPerSet: 5, illustration: 'lat-pulldown' })
const pullover = lift({ id: 'pullover', track: 'gc-pullover', name: 'Pullover con manubrio', equipment: 'dumbbells', targetKg: 24, repsPerSet: 10, kgStep: 2, illustration: 'db-pullover' })
const fresh = lift({ id: 'fresh', track: 'fresh', name: 'Chest press', equipment: 'machine', illustration: 'default' })

function entry(track: string, runId: string, date: string, sets: SetLogEntry['sets']): SetLogEntry {
  return { id: `${track}:${runId}`, track, exerciseName: track, programId: 'hypertrophy', weekNumber: 1, date, runId, sets }
}

const done = (ex: Exercise, setsDone = 3): CompletedExercise => ({ exerciseId: ex.id, name: ex.name, setsDone, setsPlanned: ex.sets })

function input(over: Partial<LiftPlanInput> = {}): LiftPlanInput {
  const exercises = over.exercises ?? [panca, lat]
  return {
    log: { entries: [], runId: 'now' },
    planned: exercises,
    exercises,
    done: [],
    jumpsetPartner: null,
    jumpsetDone: {},
    startKg: {},
    barKg: 20,
    kgSteps: {},
    warmupOff: [],
    savedWarmups: {},
    warmAnyway: new Set(),
    pairWarmed: new Set(),
    ...over,
  }
}

describe('liftPlan: the kilos of a set', () => {
  it('starts from this run, else last time, else the card', () => {
    const last = entry('gc-panca', '1', '2026-12-01', [{ kg: 85, reps: 6 }, { kg: 85, reps: 6 }, { kg: 85, reps: 5 }])
    const now = entry('gc-panca', 'now', '2026-12-08', [{ kg: 87.5, reps: 6 }])
    expect(liftPlan(input()).suggestionFor(panca, 1)).toEqual({ kg: 80, reps: 6 })
    expect(liftPlan(input({ log: { entries: [last], runId: 'now' } })).suggestionFor(panca, 1).kg).toBe(85)
    expect(liftPlan(input({ log: { entries: [last, now], runId: 'now' } })).suggestionFor(panca, 2).kg).toBe(87.5)
  })

  it('takes the kilos picked in the preview only for a lift with none on the card', () => {
    const plan = liftPlan(input({ exercises: [fresh, panca], startKg: { fresh: 30, 'gc-panca': 50 } }))
    expect(plan.suggestionFor(fresh, 1).kg).toBe(30)
    expect(plan.suggestionFor(panca, 1).kg).toBe(80)
  })

  it('leaves out the run under way from the history', () => {
    const now = entry('gc-panca', 'now', '2026-12-08', [{ kg: 80, reps: 6 }])
    expect(liftPlan(input({ log: { entries: [now], runId: 'now' } })).historyOf(panca)).toEqual([])
    expect(liftPlan(input({ log: { entries: [now], runId: 'now' } })).thisRunOf(panca)).toBe(now)
  })
})

describe('liftPlan: "Con che peso parti?"', () => {
  it('asks for a lift in kilos with none on the card and never done', () => {
    expect(liftPlan(input({ exercises: [fresh] })).needsStartKg(fresh)).toBe(true)
    expect(liftPlan(input()).needsStartKg(panca)).toBe(false)
  })

  it('stops asking once it has a history, a set in this run, or with no set log', () => {
    const past = entry('fresh', '1', '2026-12-01', [{ kg: 30, reps: 8 }])
    const now = entry('fresh', 'now', '2026-12-08', [{ kg: 30, reps: 8 }])
    expect(liftPlan(input({ exercises: [fresh], log: { entries: [past], runId: 'now' } })).needsStartKg(fresh)).toBe(false)
    expect(liftPlan(input({ exercises: [fresh], log: { entries: [now], runId: 'now' } })).needsStartKg(fresh)).toBe(false)
    expect(liftPlan(input({ exercises: [fresh], log: null })).needsStartKg(fresh)).toBe(false)
  })

  it('lists the lift on screen and its waiting jumpset partner, in order, with the step picked', () => {
    const other = lift({ id: 'other', track: 'other', name: 'Croci', equipment: 'machine', illustration: 'default' })
    const plan = liftPlan(input({ exercises: [fresh, other], jumpsetPartner: 0, kgSteps: { other: 5 }, startKg: { other: 40 } }))
    expect(plan.startKgAt({ index: 1, exercise: other, set: 1 }).map((r) => [r.track, r.kg, r.step])).toEqual([
      ['fresh', 0, 2.5],
      ['other', 40, 5],
    ])
    // The second set's preview (a run picked up again): only the partner still to start
    expect(plan.startKgAt({ index: 1, exercise: other, set: 2 }).map((r) => r.track)).toEqual(['fresh'])
  })

  it('knows whether the warm-up starts from those kilos: not with the muscles already warm', () => {
    const warms = (over: Partial<LiftPlanInput>) =>
      liftPlan(input({ exercises: [panca, fresh], ...over })).startKgAt({ index: 1, exercise: fresh, set: 1 })[0].warmsUp
    expect(warms({})).toBe(true)
    expect(warms({ warmupOff: ['fresh'] })).toBe(false)
    expect(warms({ pairWarmed: new Set([1]) })).toBe(false)
    const done = [{ exerciseId: panca.id, setsDone: 3 }] as LiftPlanInput['done']
    expect(warms({ done })).toBe(false)
  })
})

describe('liftPlan: warm-up', () => {
  const ramp = (ex: Exercise, kg: number) => formatWarmup(ex, warmupSets(ex, kg, ex.repsPerSet, 20))

  it('plans the warm-up from the first set, as the preview shows it', () => {
    const [row] = liftPlan(input()).warmupsAt({ index: 0, exercise: panca, set: 1 })
    expect(row).toMatchObject({ track: 'gc-panca', plan: ramp(panca, 80), then: '80 kg × 6', on: true })
    expect(row.warmFrom).toBeUndefined()
  })

  it('uses the exercise as on screen: reps changed in the preview', () => {
    const [row] = liftPlan(input()).warmupsAt({ index: 0, exercise: { ...panca, repsPerSet: 4 }, set: 1 })
    expect(row.then).toBe('80 kg × 4')
  })

  it('has none once the first set is logged, nor with no set log', () => {
    const now = entry('gc-panca', 'now', '2026-12-08', [{ kg: 80, reps: 6 }])
    expect(liftPlan(input({ log: { entries: [now], runId: 'now' } })).warmupFor(panca)).toEqual([])
    expect(liftPlan(input({ log: null })).warmupFor(panca)).toEqual([])
  })

  it('shows a lift switched off as off, without saying it is warm', () => {
    const plan = liftPlan(input({ exercises: [pullover, lat], done: [done(pullover)], warmupOff: ['gc-lat-machine'] }))
    expect(plan.warmupsAt({ index: 1, exercise: lat, set: 1 })[0]).toMatchObject({ on: false, warmFrom: undefined })
  })

  it('is off after a lift of the same muscles, and on again when asked for anyway', () => {
    const pullups = lift({ id: 'trazioni', track: 'trazioni', name: 'Trazioni zavorrate', equipment: 'pull_up_bar', targetKg: 5, illustration: 'weighted-pullup' })
    const base = { exercises: [pullups, lat], done: [done(pullups)] }
    const warm = liftPlan(input(base))
    expect(warm.warmFrom(lat)?.name).toBe('Trazioni zavorrate')
    expect(warm.warmupsAt({ index: 1, exercise: lat, set: 1 })[0]).toMatchObject({ on: false, warmFrom: 'Trazioni zavorrate' })
    const anyway = liftPlan(input({ ...base, warmAnyway: new Set(['gc-lat-machine']) }))
    expect(anyway.warmupOn(lat)).toBe(true)
    // A lift skipped before doing a set warmed nothing up
    expect(liftPlan(input({ ...base, done: [done(pullups, 0)] })).warmFrom(lat)).toBeNull()
  })

  it('finds the "oppure" done in place of the planned lift', () => {
    const pullups = lift({ id: 'trazioni', track: 'trazioni', name: 'Trazioni zavorrate', equipment: 'pull_up_bar', targetKg: 5, illustration: 'weighted-pullup' })
    const slot = { ...panca, alternative: pullups }
    const plan = liftPlan(input({ planned: [slot, lat], exercises: [panca, lat], done: [done(pullups)] }))
    expect(plan.warmFrom(lat)?.name).toBe('Trazioni zavorrate')
  })

  it('turns the switch: off for good, on again; this run only for a lift already warm', () => {
    const pullups = lift({ id: 'trazioni', track: 'trazioni', name: 'Trazioni zavorrate', equipment: 'pull_up_bar', targetKg: 5, illustration: 'weighted-pullup' })
    const cold = liftPlan(input())
    expect(cold.toggleWarmup(panca, 'gc-panca', true)).toEqual({ remember: false })
    expect(liftPlan(input({ warmupOff: ['gc-panca'] })).toggleWarmup(panca, 'gc-panca', false)).toEqual({ remember: true })
    const base = { exercises: [pullups, lat], done: [done(pullups)] }
    expect(liftPlan(input(base)).toggleWarmup(lat, 'gc-lat-machine', false)).toEqual({ anyway: true })
    expect(
      liftPlan(input({ ...base, warmupOff: ['gc-lat-machine'] })).toggleWarmup(lat, 'gc-lat-machine', false),
    ).toEqual({ anyway: true })
    expect(
      liftPlan(input({ ...base, warmAnyway: new Set(['gc-lat-machine']) })).toggleWarmup(lat, 'gc-lat-machine', true),
    ).toEqual({ anyway: false })
  })
})

describe('liftPlan: the warm-up switch tapped again and again', () => {
  const pullups = lift({ id: 'trazioni', track: 'trazioni', name: 'Trazioni zavorrate', equipment: 'pull_up_bar', targetKg: 5, illustration: 'weighted-pullup' })
  /** The lat machine after the pull-ups: same muscles, already warm */
  const warm = { exercises: [pullups, lat], done: [done(pullups)] }
  const at = { index: 1, exercise: lat, set: 1 }

  /** The switch's two memories: the lift's setting for good (the store) and this run's "anyway" (the runner) */
  type Switch = { off: string[]; anyway: Set<string> }

  /** The switch as the preview shows it */
  const shown = (base: Partial<LiftPlanInput>, s: Switch) =>
    liftPlan(input({ ...base, warmupOff: s.off, warmAnyway: s.anyway })).warmupsAt(at)[0].on

  /** One tap on the preview's switch, applied as useLiftPlan and the warm-up store do */
  function tap(base: Partial<LiftPlanInput>, s: Switch): Switch {
    const plan = liftPlan(input({ ...base, warmupOff: s.off, warmAnyway: s.anyway }))
    const row = plan.warmupsAt(at)[0]
    const { remember, anyway } = plan.toggleWarmup(row.exercise, row.track, row.on)
    let off = s.off
    if (remember !== undefined) off = remember ? off.filter((t) => t !== row.track) : [...off.filter((t) => t !== row.track), row.track]
    const next = new Set(s.anyway)
    if (anyway === true) next.add(row.track)
    if (anyway === false) next.delete(row.track)
    return { off, anyway: next }
  }

  /** The next session, the lift cold (nothing before it): whether it warms up */
  const nextSession = (s: Switch) => liftPlan(input({ exercises: [lat], warmupOff: s.off })).warmupOn(lat)

  it('on for good, already warm: on for this run and off again, still on next time', () => {
    let s: Switch = { off: [], anyway: new Set() }
    expect(shown(warm, s)).toBe(false)
    s = tap(warm, s)
    expect(shown(warm, s)).toBe(true)
    s = tap(warm, s)
    expect(shown(warm, s)).toBe(false)
    expect(nextSession(s)).toBe(true)
  })

  it('off for good, cold: on, then off again, and still off next time', () => {
    const cold = { exercises: [lat] }
    let s: Switch = { off: ['gc-lat-machine'], anyway: new Set() }
    expect(shown(cold, s)).toBe(false)
    s = tap(cold, s)
    expect(shown(cold, s)).toBe(true)
    s = tap(cold, s)
    expect(shown(cold, s)).toBe(false)
    expect(nextSession(s)).toBe(false)
  })

  it('off for good, already warm: on, then off again, and still off next time', () => {
    // Collaudo 2026-12-18 and 2026-12-21 (liftPlan.ts:159-160): the first tap
    // turns the lift on for good, the second only undoes this run's "anyway",
    // so the warm-up switched off comes back at the next session
    let s: Switch = { off: ['gc-lat-machine'], anyway: new Set() }
    expect(shown(warm, s)).toBe(false)
    s = tap(warm, s)
    expect(shown(warm, s)).toBe(true)
    s = tap(warm, s)
    expect(shown(warm, s)).toBe(false)
    expect(nextSession(s)).toBe(false)
  })
})

describe('liftPlan: warm-up in a jumpset', () => {
  const pair = { exercises: [panca, lat], jumpsetPartner: 1 }

  it('warms up with the partner that has not started, a set each', () => {
    const plan = liftPlan(input(pair))
    const now = plan.warmupNow(panca, 0)
    expect(now.partner).toBe(1)
    expect(now.sets).toEqual(pairWarmups(plan.warmupFor(panca), plan.warmupFor(lat), lat))
    expect(plan.warmupsAt({ index: 0, exercise: panca, set: 1 }).map((r) => r.track)).toEqual(['gc-panca', 'gc-lat-machine'])
  })

  it('goes alone once the partner has a set done, or its warm-up is off', () => {
    const plan = liftPlan(input({ ...pair, jumpsetDone: { 1: 1 } }))
    expect(plan.warmupNow(panca, 0)).toEqual({ sets: plan.warmupFor(panca) })
    const off = liftPlan(input({ ...pair, warmupOff: ['gc-lat-machine'] }))
    expect(off.warmupNow(panca, 0)).toEqual({ sets: off.warmupFor(panca) })
  })

  it('has nothing left for a lift already warmed up with its partner', () => {
    const plan = liftPlan(input({ exercises: [panca, lat], jumpsetPartner: 0, pairWarmed: new Set([1]) }))
    expect(plan.warmupNow(lat, 1)).toEqual({ sets: [] })
    expect(plan.warmupsAt({ index: 1, exercise: lat, set: 1 }).map((r) => r.track)).toEqual(['gc-panca'])
  })
})

describe('liftPlan: stall', () => {
  const stuck = ['3', '2', '1'].map((run, i) =>
    entry('gc-pullover', run, `2026-12-1${5 - i}`, [{ kg: 24, reps: 9 }, { kg: 24, reps: 8 }, { kg: 24, reps: 8 }]),
  )
  const ranged = { ...pullover, repsTarget: '8–10' }

  it('says the lift is stuck, with the step picked for it', () => {
    const plan = liftPlan(input({ exercises: [ranged], log: { entries: stuck, runId: 'now' }, kgSteps: { 'gc-pullover': 1 } }))
    expect(plan.stallOf(ranged)).toEqual({ kg: 24, sessions: 3, lighter: 22 })
  })

  it('stays quiet in a deload week and with no set log', () => {
    expect(liftPlan(input({ exercises: [ranged], log: { entries: stuck, runId: 'now', stallAdvice: false } })).stallOf(ranged)).toBeNull()
    expect(liftPlan(input({ exercises: [ranged], log: null })).stallOf(ranged)).toBeNull()
  })
})
