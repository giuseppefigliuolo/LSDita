import { describe, expect, it, vi } from 'vitest'
import type { Exercise, TrainingDay, TrainingProgram } from '../types'
import {
  findProgramWeek,
  getActiveWeekNumber,
  getDayDurationLabel,
  getDayTypeColor,
  getDayTypeLabel,
  getSessionLabel,
  getTotalExerciseDuration,
  getWeekDateRange,
  getWorkoutForDay,
  isPastEnd,
  PAST_END_THEME,
  liftKgStep,
  plannedKgFor,
  repairedStartDate,
} from './programUtils'

const day = (dayOfWeek: string, extra: Partial<TrainingDay> = {}): TrainingDay => ({
  dayOfWeek,
  type: 'finger_strength',
  title: `Titolo ${dayOfWeek}`,
  icon: '',
  description: '',
  exercises: [],
  ...extra,
})

const program = (extra: Partial<TrainingProgram> = {}): TrainingProgram => ({
  id: 'p',
  name: '',
  description: '',
  durationWeeks: 4,
  weeks: [1, 2, 3, 4].map((n) => ({
    weekNumber: n,
    theme: '',
    description: '',
    volumeMultiplier: 1,
    days: [day('monday'), day('thursday')],
  })),
  ...extra,
})

describe('getActiveWeekNumber', () => {
  it('uses the manual override, clamped to the program', () => {
    expect(getActiveWeekNumber(program(), null, 3)).toBe(3)
    expect(getActiveWeekNumber(program(), null, 9)).toBe(4)
    expect(getActiveWeekNumber(program(), null, 0)).toBe(1)
  })

  it('is week 1 without a start date', () => {
    expect(getActiveWeekNumber(program(), null, null)).toBe(1)
  })

  it('is at least week 1 before a future start date', () => {
    expect(getActiveWeekNumber(program(), '2999-01-01', null)).toBe(1)
  })
})

describe('an open-ended program past its last week', () => {
  // Week 1 began 9 weeks before 2 Dec 2026
  const start = '2026-09-30'
  const steps = () =>
    program({
      openEnded: true,
      weeks: [1, 2, 3, 4].map((n) => ({
        weekNumber: n,
        theme: `Passo ${n}`,
        description: '',
        volumeMultiplier: 1,
        days: [day('a', { title: `A${n}` }), day('b', { title: `B${n}` })],
      })),
    })

  it('keeps counting the weeks instead of stopping at the last one', () => {
    vi.setSystemTime(new Date(2026, 11, 2, 10))
    try {
      expect(getActiveWeekNumber(steps(), start, null)).toBe(10)
      // Without openEnded the last week is where it stays
      expect(getActiveWeekNumber(program(), start, null)).toBe(4)
    } finally {
      vi.useRealTimers()
    }
  })

  it('repeats the last week under its own number', () => {
    const week = findProgramWeek(steps(), 7)!
    expect(week.weekNumber).toBe(7)
    expect(week.theme).toBe(PAST_END_THEME)
    expect(week.days.map((d) => d.title)).toEqual(['A4', 'B4'])
    expect(getWorkoutForDay(steps(), 7, 'b')?.title).toBe('B4')
    expect(isPastEnd(steps(), 7)).toBe(true)
    expect(isPastEnd(steps(), 4)).toBe(false)
  })

  it('finds the weeks inside the program as they are, and nothing past the end of a closed one', () => {
    expect(findProgramWeek(steps(), 2)?.theme).toBe('Passo 2')
    expect(findProgramWeek(program(), 7)).toBeUndefined()
    expect(getWorkoutForDay(program(), 7, 'monday')).toBeNull()
  })

  it('finds the load a week plans for a lift, its "oppure" too, past the end as well', () => {
    const lift = (track: string, targetKg?: number): Exercise => ({
      id: track,
      name: track,
      description: '',
      equipment: 'bodyweight',
      type: 'reps',
      illustration: '',
      sets: 3,
      repsPerSet: 10,
      hangTime: 0,
      restBetweenReps: 0,
      restBetweenSets: 90,
      track,
      targetKg,
    })
    const card = program({
      openEnded: true,
      weeks: [10, 15].map((kg, i) => ({
        weekNumber: i + 1,
        theme: '',
        description: '',
        volumeMultiplier: 1,
        days: [day('a', { exercises: [{ ...lift('trazioni', kg), alternative: lift('rematore', kg + 20) }, lift('plank')] })],
      })),
      durationWeeks: 2,
    })
    expect(plannedKgFor(card, 'trazioni', 1)).toBe(10)
    expect(plannedKgFor(card, 'trazioni', 2)).toBe(15)
    expect(plannedKgFor(card, 'rematore', 2)).toBe(35)
    expect(plannedKgFor(card, 'trazioni', 9)).toBe(15)
    expect(plannedKgFor(card, 'plank', 1)).toBeUndefined()
    expect(plannedKgFor(card, 'panca', 1)).toBeUndefined()
  })

  it("finds a lift's −/+ step on the card, the \"oppure\" too", () => {
    const lift = (track: string, kgStep?: number): Exercise => ({
      id: track,
      name: track,
      description: '',
      equipment: 'dumbbells',
      type: 'reps',
      illustration: '',
      sets: 3,
      repsPerSet: 10,
      hangTime: 0,
      restBetweenReps: 0,
      restBetweenSets: 90,
      track,
      kgStep,
    })
    const card = program({
      weeks: [
        { weekNumber: 1, theme: '', description: '', volumeMultiplier: 1, days: [day('a', { exercises: [{ ...lift('spinte', 2), alternative: lift('croci', 1) }, lift('panca')] })] },
      ],
    })
    expect(liftKgStep(card, 'spinte')).toBe(2)
    expect(liftKgStep(card, 'croci')).toBe(1)
    expect(liftKgStep(card, 'panca')).toBeUndefined()
  })

  it("puts a card's start back on its first session when it's dated before the card was written", () => {
    const card = { issuedDate: '2026-10-20' }
    // The climbing app's March date: from the first gym set, else today
    expect(repairedStartDate(card, '2026-03-19', ['2026-12-03', '2026-11-26', '2026-02-01'], '2026-12-10')).toBe('2026-11-26')
    expect(repairedStartDate(card, '2026-03-19', [], '2026-12-10')).toBe('2026-12-10')
    // A sound date, no date, or a card with no issue date: nothing to repair
    expect(repairedStartDate(card, '2026-11-04', ['2026-11-05'], '2026-12-10')).toBeNull()
    expect(repairedStartDate(card, null, [], '2026-12-10')).toBeNull()
    expect(repairedStartDate({}, '2026-03-19', [], '2026-12-10')).toBeNull()
  })

  it('still clamps a week pinned by hand to the program', () => {
    expect(getActiveWeekNumber(steps(), null, 9)).toBe(4)
  })
})

describe('getWeekDateRange', () => {
  it('is null without a fixed calendar', () => {
    expect(getWeekDateRange(program(), 1)).toBeNull()
  })

  it('shows one month once', () => {
    expect(getWeekDateRange(program({ startDate: '2026-10-12' }), 1)).toBe('12–18 ott')
  })

  it('shows both months when the week crosses them', () => {
    expect(getWeekDateRange(program({ startDate: '2026-10-12' }), 3)).toBe('26 ott – 1 nov')
  })
})

describe('getWorkoutForDay', () => {
  it('finds the session of a week', () => {
    expect(getWorkoutForDay(program(), 2, 'thursday')?.dayOfWeek).toBe('thursday')
  })

  it('is null for a rest day or a missing week', () => {
    expect(getWorkoutForDay(program(), 2, 'friday')).toBeNull()
    expect(getWorkoutForDay(program(), 7, 'monday')).toBeNull()
  })
})

describe('getTotalExerciseDuration', () => {
  it('sums hangs and rests, with no rest after the last rep or set', () => {
    const repeaters = day('monday', {
      exercises: [
        {
          id: 'r',
          name: '',
          description: '',
          equipment: 'hangboard',
          type: 'repeaters',
          illustration: '',
          sets: 2,
          repsPerSet: 6,
          hangTime: 7,
          restBetweenReps: 3,
          restBetweenSets: 180,
        },
      ],
    })
    // 2×6×7 hang + 2×5×3 rest between reps + 1×180 between sets
    expect(getTotalExerciseDuration(repeaters)).toBe(84 + 30 + 180)
  })
})

describe('getSessionLabel', () => {
  const days = [
    day('monday'),
    day('thursday', { label: 'S2' }),
    day('casa-a', { anytime: true, label: 'Casa A' }),
    day('casa-b', { anytime: true }),
  ]

  it('falls back to the position', () => {
    expect(getSessionLabel(days, 'monday')).toBe('Sessione 1')
  })

  it('adds the weekday to a label', () => {
    expect(getSessionLabel(days, 'thursday')).toBe('S2 · Giovedì')
  })

  it('uses the label or title for anytime sessions', () => {
    expect(getSessionLabel(days, 'casa-a')).toBe('Casa A')
    expect(getSessionLabel(days, 'casa-b')).toBe('Titolo casa-b')
  })

  it('returns the raw key when dayOfWeek is not in the week', () => {
    expect(getSessionLabel(days, 'sunday')).toBe('sunday')
  })
})

describe('getDayDurationLabel', () => {
  it('prefers an explicit durationLabel over computed duration', () => {
    expect(getDayDurationLabel(day('monday', { durationLabel: '60-90 min' }))).toBe('60-90 min')
  })

  it('formats computed duration with a tilde when no durationLabel is set', () => {
    const d = day('monday', {
      exercises: [
        {
          id: 'h',
          name: '',
          description: '',
          equipment: 'hangboard',
          type: 'timed_hang',
          illustration: '',
          sets: 2,
          repsPerSet: 1,
          hangTime: 10,
          restBetweenReps: 0,
          restBetweenSets: 60,
        },
      ],
    })
    expect(getDayDurationLabel(d)).toBe('~1:20')
  })
})

describe('getDayTypeColor & getDayTypeLabel', () => {
  it('maps known day types and falls back cleanly for unknown ones', () => {
    expect(getDayTypeColor('finger_strength')).toBe('primary')
    expect(getDayTypeColor('lead')).toBe('secondary')
    expect(getDayTypeColor('unknown_type')).toBe('muted')

    expect(getDayTypeLabel('finger_strength')).toBe('Forza Dita')
    expect(getDayTypeLabel('antagonists')).toBe('Antagonisti')
    expect(getDayTypeLabel('unknown_type')).toBe('unknown_type')
  })
})
