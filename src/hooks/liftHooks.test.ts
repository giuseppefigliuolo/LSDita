import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { StoreApi } from 'zustand'
import type { Exercise, SetLogEntry } from '../types'
import { useLiftWarmupStore } from '../store/useLiftWarmupStore'
import { useSetLogStore } from '../store/useSetLogStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { warmupSets, type SavedWarmup } from '../utils/liftWarmup'
import { estimateSessionSeconds } from '../utils/sessionDuration'
import { useLiftPlan } from './useLiftPlan'
import { useLiftsAsDone } from './useLiftsAsDone'

/**
 * The two hooks around the lifts: useLiftsAsDone (the day's estimate, as you
 * do the lifts) and useLiftPlan (the runner's liftPlan with the stores and
 * the switches). Rendered once on the server, with no DOM. A store read in a
 * server render is the store's server snapshot, its initial state: `render`
 * copies the stores' state there first, and every test puts both back.
 */

const STORES = [useSetLogStore, useLiftWarmupStore, useSettingsStore] as unknown as StoreApi<object>[]
let restore: (() => void)[] = []

beforeEach(() => {
  restore = STORES.map((store) => {
    const initial = store.getInitialState()
    const before = { ...initial }
    const live = store.getState()
    return () => {
      Object.assign(initial, before)
      store.setState(live, true)
    }
  })
})

afterEach(() => restore.forEach((undo) => undo()))

/** What the hook returns in one render, on the stores as they are now */
function render<T>(hook: () => T): T {
  for (const store of STORES) Object.assign(store.getInitialState(), store.getState())
  let result: { value: T } | undefined
  function Probe() {
    result = { value: hook() }
    return null
  }
  renderToStaticMarkup(createElement(Probe))
  return result!.value
}

function lift(over: Partial<Exercise> & Pick<Exercise, 'id' | 'name'>): Exercise {
  return { description: '', type: 'reps', sets: 3, repsPerSet: 8, hangTime: 3, restBetweenReps: 0, restBetweenSets: 120, kgStep: 2.5, ...over } as Exercise
}

const panca = lift({ id: 'panca', track: 'gc-panca', name: 'Panca piana', equipment: 'barbell', targetKg: 80, repsPerSet: 6, illustration: 'bench-press' })
const fresh = lift({ id: 'fresh', track: 'fresh', name: 'Chest press', equipment: 'machine', illustration: 'default' })
const plank = lift({ id: 'plank', name: 'Plank', equipment: 'bodyweight', illustration: 'default' })

function entry(track: string, runId: string, date: string, sets: SetLogEntry['sets']): SetLogEntry {
  return { id: `${track}:${runId}`, track, exerciseName: track, programId: 'chiurazzi_ottobre', weekNumber: 1, date, runId, sets }
}

const SAVED: Record<string, SavedWarmup> = { 'gc-panca': { workKg: 80, sets: [{ kg: 45, reps: 10 }] } }

describe('useLiftsAsDone', () => {
  it("starts each lift from last time's kilos; undefined (the card's) with no history or no set log", () => {
    useSetLogStore.setState({
      entries: [
        entry('gc-panca', '1', '2026-12-01', [{ kg: 80, reps: 6 }]),
        entry('gc-panca', '2', '2026-12-08', [{ kg: 85, reps: 6 }, { kg: 85, reps: 5 }]),
        entry('gc-panca', '3', '2026-12-15', [null]),
      ],
    })
    const lifts = render(useLiftsAsDone)
    expect(lifts.workKg(panca)).toBe(85)
    expect(lifts.workKg(fresh)).toBeUndefined()
    expect(lifts.workKg(plank)).toBeUndefined()
  })

  it('carries the warm-ups switched off and the ones changed by hand', () => {
    useLiftWarmupStore.setState({ off: ['fresh'], saved: SAVED })
    const lifts = render(useLiftsAsDone)
    expect(lifts.warmupOff).toEqual(['fresh'])
    expect(lifts.saved).toEqual(SAVED)
  })

  it("gives the day's estimate without the warm-up switched off", () => {
    const cold = estimateSessionSeconds([{ ...panca, targetKg: undefined }])
    expect(estimateSessionSeconds([panca], render(useLiftsAsDone))).toBeGreaterThan(cold)
    useLiftWarmupStore.setState({ off: ['gc-panca'] })
    expect(estimateSessionSeconds([panca], render(useLiftsAsDone))).toBe(cold)
  })
})

describe('useLiftPlan', () => {
  const run = (exercises: Exercise[], setLog: { runId: string } | null = { runId: 'now' }) =>
    render(() => useLiftPlan({ setLog: setLog ?? undefined, planned: exercises, exercises, done: [], jumpsetPartner: null, jumpsetDone: {} }))
  const at = { index: 0, exercise: panca, set: 1 }

  it("plans the warm-up on the settings' bar and on the warm-up changed by hand", () => {
    // 40 kg of bench: its lightest warm-up set is the empty bar, 25 kg here instead of 20
    const light = { ...panca, targetKg: 40 }
    useSettingsStore.setState({ barKg: 25 })
    const onTheBar = warmupSets(light, 40, 6, 25)
    expect(onTheBar).not.toEqual(warmupSets(light, 40, 6, 20))
    expect(run([light]).warmupFor(light)).toEqual(onTheBar)
    useSettingsStore.setState({ barKg: 20 })
    useLiftWarmupStore.setState({ saved: SAVED })
    expect(run([panca]).warmupFor(panca)).toEqual(warmupSets(panca, 80, 6, 20, SAVED['gc-panca']))
    expect(run([panca]).warmupFor(panca)).not.toEqual(warmupSets(panca, 80, 6, 20))
  })

  it('gives the hints on the kilos unless turned off in Impostazioni', () => {
    const ranged = { ...panca, targetKg: undefined, sets: 2, repsTarget: '10–12' }
    const show = () => run([ranged]).preview({ index: 0, exercise: ranged, set: 1 })
    const twice = (reps: number) => [{ kg: 80, reps }, { kg: 80, reps }]

    useSetLogStore.setState({ entries: [entry('gc-panca', '1', '2026-12-08', twice(12))], kgSteps: { 'gc-panca': 5 } })
    expect(useSettingsStore.getState().loadAdvice).toBe(true)
    expect(show().goUp).toEqual({ from: 80, to: 85 })
    useSettingsStore.setState({ loadAdvice: false })
    expect(show().goUp).toBeNull()
    useSettingsStore.setState({ loadAdvice: true })

    useSetLogStore.setState({ entries: ['1', '2', '3'].map((id) => entry('gc-panca', id, `2026-12-0${id}`, twice(10))) })
    expect(show().stall).toMatchObject({ kg: 80, sessions: 3 })
    useSettingsStore.setState({ loadAdvice: false })
    expect(show().stall).toBeNull()
    expect(show().lastTime).toBeDefined()
  })

  it('starts from the set log and the step picked for the lift; nothing with no set log', () => {
    useSetLogStore.setState({ entries: [entry('gc-panca', '1', '2026-12-08', [{ kg: 85, reps: 6 }])], kgSteps: { fresh: 5 } })
    const plan = run([fresh, panca])
    expect(plan.suggestionFor(panca, 1).kg).toBe(85)
    expect(plan.startKgAt({ index: 0, exercise: fresh, set: 1 }).map((r) => [r.track, r.step])).toEqual([['fresh', 5]])
    expect(run([panca], null).warmupFor(panca)).toEqual([])
  })

  it("shows a lift switched off in the store as off, and the preview's switch writes the store", () => {
    const on = run([panca]).preview(at).warmups[0]
    expect(on).toMatchObject({ track: 'gc-panca', on: true })
    on.onToggle()
    expect(useLiftWarmupStore.getState().off).toEqual(['gc-panca'])

    const off = run([panca]).preview(at).warmups[0]
    expect(off.on).toBe(false)
    off.onToggle()
    expect(useLiftWarmupStore.getState().off).toEqual([])
  })

  it('remembers a warm-up changed with − and + on the kilos of the first set, or the ones lifted', () => {
    const plan = run([panca])
    plan.saveWarmupOf(panca, [{ kg: 45, reps: 10 }])
    expect(useLiftWarmupStore.getState().saved['gc-panca']).toEqual({ workKg: 80, sets: [{ kg: 45, reps: 10 }] })
    plan.saveWarmupOf(panca, [{ kg: 50, reps: 8 }], 85)
    expect(useLiftWarmupStore.getState().saved['gc-panca']).toEqual({ workKg: 85, sets: [{ kg: 50, reps: 8 }] })
  })
})
