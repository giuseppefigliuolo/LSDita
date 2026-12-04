import { describe, expect, it } from 'vitest'
import type { Climb, CompletedWorkout, TrainingProgram } from '../types'
import leadProgram from '../data/training-program-lead-autumn-2026.json'
import { bestCriticalForce, buildTourDates, formatTourHours, registerTap } from './picasass'

describe('registerTap', () => {
  it('fires on the fifth tap within two seconds, then starts over', () => {
    let taps: number[] = []
    const fired: boolean[] = []
    for (const t of [0, 300, 600, 900, 1200, 1500]) {
      const r = registerTap(taps, t)
      taps = r.taps
      fired.push(r.fired)
    }
    expect(fired).toEqual([false, false, false, false, true, false])
  })

  it('forgets taps older than the window', () => {
    let taps: number[] = []
    let fired = false
    for (const t of [0, 500, 1000, 1500, 2600, 2700, 2800]) {
      const r = registerTap(taps, t)
      taps = r.taps
      fired ||= r.fired
    }
    // At 2800 only 1000, 1500, 2600, 2700, 2800 are inside: that's five
    expect(fired).toBe(true)
    expect(registerTap([0, 100, 200, 300], 2400).fired).toBe(false)
  })
})

const workout = (extra: Partial<CompletedWorkout> = {}): CompletedWorkout => ({
  id: 'w',
  date: '2026-11-30',
  weekNumber: 9,
  dayType: 'finger_strength',
  dayTitle: 'Forza',
  completedAt: '2026-11-30T17:00:00.000Z',
  durationSeconds: 3600,
  exercisesCompleted: 4,
  exercisesTotal: 4,
  skippedExercises: [],
  ...extra,
})
const climb = (grade: string, ascentType: Climb['ascentType']): Climb =>
  ({ id: grade, date: '2026-11-30', name: 'Via', grade, style: 'sport', ascentType }) as Climb

describe('buildTourDates', () => {
  it('turns the user numbers into tour dates, finished sessions only', () => {
    const dates = buildTourDates({
      workouts: [workout(), workout({ durationSeconds: 1500 }), workout({ partial: true })],
      climbs: [climb('6b', 'redpoint'), climb('6c', 'flash'), climb('7a', 'project')],
      criticalForceKg: 77,
    })
    expect(dates).toEqual([
      { value: '2', label: 'Date in calendario', stamp: 'Sold out' },
      { value: '1h 25′', label: 'Sul palco (trave inclusa)' },
      { value: '6c', label: 'Headliner · 2 salite' },
      { value: '77 kg', label: 'Volume al massimo · CR' },
    ])
  })

  it('is still a tour with nothing logged', () => {
    expect(buildTourDates({ workouts: [], climbs: [], criticalForceKg: null })).toEqual([
      { value: '??', label: 'Date da annunciare' },
    ])
  })
})

describe('formatTourHours', () => {
  it('reads hours and minutes', () => {
    expect(formatTourHours(45 * 60)).toBe('45′')
    expect(formatTourHours(3 * 3600)).toBe('3h')
    expect(formatTourHours(31 * 3600 + 5 * 60 + 40)).toBe('31h 05′')
  })
})

describe('bestCriticalForce', () => {
  const lead = leadProgram as unknown as TrainingProgram
  it('takes the highest CR of any phase, typed or pre-filled', () => {
    // Pre-filled: 72 / 77 half crimp, 69.5 / 74 open hand
    expect(bestCriticalForce(lead, 'lead_autumn_2026', {})).toBe(77)
    expect(bestCriticalForce(lead, 'lead_autumn_2026', { lead_autumn_2026: { final: { cr_open_hand: '80,5' } } })).toBe(80.5)
  })
  it('is null for programs without CR tests', () => {
    expect(bestCriticalForce(null, 'home', {})).toBeNull()
  })
})
