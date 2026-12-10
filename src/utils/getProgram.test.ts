import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import homeProgram from '../data/training-program.json'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { useSettingsStore } from '../store/useSettingsStore'
import type { Exercise, TrainingDay, TrainingProgram } from '../types'
import { getOriginalDay, getProgram, programSource } from './getProgram'
import { BUILT_IN_PROGRAM_IDS, loadProgram } from './programLoader'
import { getWorkoutForDay } from './programUtils'

describe('programSource', () => {
  it('reads a built-in program from itself', () => {
    expect(programSource('travel', false)).toBe('travel')
    expect(programSource('lead_autumn_2026', true)).toBe('lead_autumn_2026')
  })

  it('reads the uploaded program when there is one, the 4-week plan otherwise', () => {
    expect(programSource('custom', true)).toBeNull()
    expect(programSource('custom', false)).toBe('home')
  })

  it('falls back to the 4-week plan for an id it does not know', () => {
    expect(programSource('gone' as never, false)).toBe('home')
  })
})

describe('getProgram before its program is loaded', () => {
  it('says so instead of returning something else, and prepareProgram fixes it', async () => {
    vi.resetModules()
    const fresh = await import('./getProgram')
    expect(() => fresh.getProgram('margherita')).toThrow(/isn't loaded/)
    await fresh.prepareProgram('margherita')
    expect(fresh.getProgram('margherita').id).toBe('margherita')
  })

  it('needs nothing loaded for an uploaded program', async () => {
    vi.resetModules()
    const fresh = await import('./getProgram')
    const { useSettingsStore: settings } = await import('../store/useSettingsStore')
    const loader = await import('./programLoader')
    settings.setState({ customProgram: { ...homeProgram, id: 'custom-plan', name: 'Piano custom' } as unknown as TrainingProgram })
    await fresh.prepareProgram('custom')
    expect(fresh.getProgram('custom').name).toBe('Piano custom')
    expect(loader.useProgramDataStore.getState().programs).toEqual({})
  })
})

describe('getProgram', () => {
  beforeAll(async () => {
    await Promise.all(BUILT_IN_PROGRAM_IDS.map(loadProgram))
  })

  beforeEach(() => {
    useSettingsStore.setState({
      selectedProgram: 'lead_autumn_2026',
      customProgram: null,
      dayOverrides: {},
    })
    useBenchmarkStore.setState({
      results: {},
      bodyweightKg: null,
    })
  })

  it('returns each built-in program', () => {
    expect(getProgram('home').id).toBe(homeProgram.id)
    expect(getProgram('travel').id).toBe('travel')
    expect(getProgram('hypertrophy').id).toBe('hypertrophy')
    expect(getProgram('girl_workout').id).toBe('girl_workout')
    expect(getProgram('lead_autumn_2026').id).toBe('lead_autumn_2026')
    expect(getProgram('margherita').id).toBe('margherita')
  })

  it('uses customProgram when id is "custom", falling back to home if none is loaded', () => {
    expect(getProgram('custom').id).toBe(homeProgram.id)

    const custom = { ...homeProgram, id: 'custom-plan', name: 'Piano custom' } as unknown as TrainingProgram
    useSettingsStore.getState().setCustomProgram(custom)
    expect(getProgram('custom').name).toBe('Piano custom')
  })

  it('applies dayOverrides only to the targeted program, week and day', () => {
    const base = getProgram('home')
    const origMonday = base.weeks[0].days[0]
    const edited: TrainingDay = { ...origMonday, title: 'Titolo modificato' }

    useSettingsStore.getState().setDayOverride('home', 1, origMonday.dayOfWeek, edited)

    const resolved = getProgram('home')
    expect(resolved.weeks[0].days[0].title).toBe('Titolo modificato')
    expect(resolved.weeks[1].days[0].title).toBe(base.weeks[1].days[0].title)
    // Other programs are untouched
    expect(getProgram('lead_autumn_2026').weeks[0].days[0].title).not.toBe('Titolo modificato')
  })

  it('backfills side and limb on overridden days edited before side markers existed', () => {
    const base = getProgram('lead_autumn_2026')
    // Find a day that has at least one exercise with a `side` marker
    let targetWeek = 0
    let targetDay: TrainingDay | undefined
    let sidedIndex = -1
    for (const w of base.weeks) {
      for (const d of w.days) {
        const idx = d.exercises.findIndex((e) => e.side !== undefined)
        if (idx >= 0) {
          targetWeek = w.weekNumber
          targetDay = d
          sidedIndex = idx
          break
        }
      }
      if (targetDay) break
    }
    expect(targetDay).toBeDefined()
    const origEx = targetDay!.exercises[sidedIndex]

    // Simulate an older override saved without `side` or `limb`
    const legacyExercises = targetDay!.exercises.map((e, i) => {
      if (i !== sidedIndex) return e
      const clone = { ...e }
      delete clone.side
      delete clone.limb
      return clone
    })
    useSettingsStore.getState().setDayOverride('lead_autumn_2026', targetWeek, targetDay!.dayOfWeek, {
      ...targetDay!,
      exercises: legacyExercises,
    })

    const resolvedDay = getProgram('lead_autumn_2026')
      .weeks.find((w) => w.weekNumber === targetWeek)!
      .days.find((d) => d.dayOfWeek === targetDay!.dayOfWeek)!

    expect(resolvedDay.exercises[sidedIndex].side).toBe(origEx.side)
    expect(resolvedDay.exercises[sidedIndex].limb).toBe(origEx.limb)
  })

  it('keeps an explicit side on an overridden exercise instead of overwriting it', () => {
    const base = getProgram('lead_autumn_2026')
    const day = base.weeks[1].days.find((d) => d.exercises.length > 0)!
    const modified: Exercise = { ...day.exercises[0], side: 'right', limb: 'foot' }
    useSettingsStore.getState().setDayOverride('lead_autumn_2026', 2, day.dayOfWeek, {
      ...day,
      exercises: [modified, ...day.exercises.slice(1)],
    })

    const resolved = getProgram('lead_autumn_2026')
      .weeks[1].days.find((d) => d.dayOfWeek === day.dayOfWeek)!
    expect(resolved.exercises[0].side).toBe('right')
    expect(resolved.exercises[0].limb).toBe('foot')
  })

  it('resolves benchmark loads with latest results and bodyweight', () => {
    useBenchmarkStore.getState().setBodyweight(70)
    useBenchmarkStore.getState().setResult('lead_autumn_2026', 'deload1', 'cr_half_crimp', '80')

    // Week 2 monday uses cr_half_crimp at 85% -> 80 * 0.85 = 68 kg on 70 kg bw -> togli 2 kg
    const monday = getProgram('lead_autumn_2026')
      .weeks[1].days.find((d) => d.dayOfWeek === 'monday')!
    const loaded = monday.exercises.find((e) => e.load?.test === 'cr_half_crimp')!
    expect(loaded.resolvedLoad?.total).toBe(68)
    expect(loaded.resolvedLoad?.offload).toBe(2)
    expect(loaded.weight).toBe('68 kg tot · togli 2 kg')
  })
})

describe('getProgram past the end of an open-ended card', () => {
  beforeAll(async () => {
    await loadProgram('chiurazzi_ottobre')
  })
  beforeEach(() => {
    useSettingsStore.setState({ dayOverrides: {}, customProgram: null })
  })

  it('repeats the last week, and a day edited in week 8 stays in week 8', () => {
    const card = getProgram('chiurazzi_ottobre')
    expect(card.openEnded).toBe(true)
    const lastA = getWorkoutForDay(card, card.durationWeeks, 'a')!
    expect(getWorkoutForDay(card, 8, 'a')?.exercises.map((e) => e.id)).toEqual(lastA.exercises.map((e) => e.id))

    useSettingsStore.getState().setDayOverride('chiurazzi_ottobre', 8, 'a', { ...lastA, title: 'A accorciata' })
    const edited = getProgram('chiurazzi_ottobre')
    expect(getWorkoutForDay(edited, 8, 'a')?.title).toBe('A accorciata')
    // The other days of week 8, and the weeks around it, are the last week as it is
    expect(getWorkoutForDay(edited, 8, 'b')?.title).toBe(getWorkoutForDay(card, 6, 'b')?.title)
    expect(getWorkoutForDay(edited, 7, 'a')?.title).toBe(lastA.title)
    expect(getWorkoutForDay(edited, 9, 'a')?.title).toBe(lastA.title)
    // "Ripristina" in week 8 goes back to the last week's day
    expect(getOriginalDay('chiurazzi_ottobre', 8, 'a')?.title).toBe(lastA.title)
  })
})

describe('getOriginalDay', () => {
  beforeEach(() => {
    useSettingsStore.setState({ dayOverrides: {}, customProgram: null })
    useBenchmarkStore.setState({ results: {}, bodyweightKg: null })
  })

  it('returns the unedited day with resolved loads even when an override exists', () => {
    const original = getOriginalDay('home', 1, 'monday')!
    expect(original).not.toBeNull()

    useSettingsStore.getState().setDayOverride('home', 1, 'monday', {
      ...original,
      title: 'Personalizzata',
    })

    expect(getProgram('home').weeks[0].days[0].title).toBe('Personalizzata')
    expect(getOriginalDay('home', 1, 'monday')?.title).toBe(original.title)
  })

  it('returns null when week or day does not exist', () => {
    expect(getOriginalDay('home', 99, 'monday')).toBeNull()
    expect(getOriginalDay('home', 1, 'nonexistent')).toBeNull()
  })
})
