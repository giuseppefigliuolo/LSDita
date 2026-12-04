import { beforeEach, describe, expect, it } from 'vitest'
import homeProgram from '../data/training-program.json'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { useSettingsStore } from '../store/useSettingsStore'
import type { Exercise, TrainingDay, TrainingProgram } from '../types'
import { getOriginalDay, getProgram } from './getProgram'

describe('getProgram', () => {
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
