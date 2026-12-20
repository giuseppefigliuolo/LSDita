import { describe, expect, it } from 'vitest'
import program from '../data/training-program-chiurazzi-ottobre.json'
import type { Exercise, TrainingProgram } from '../types'
import { validateProgram } from './validateProgram'
import { getJumpsetPartner, jumpsetDayNote } from './jumpset'
import { gymIllustrations } from '../components/illustrations/gymIllustrations'

const plan = program as unknown as TrainingProgram
const all = (ex: Exercise[]) => ex.flatMap((e) => (e.alternative ? [e, e.alternative] : [e]))

describe('Scheda Ottobre (Giovanni Chiurazzi PT)', () => {
  it('is a valid program', () => {
    expect(validateProgram(program)).toMatchObject({ ok: true })
  })

  it('has A, B and C every week, to do whenever you want', () => {
    for (const week of plan.weeks) {
      expect(week.days.map((d) => d.label)).toEqual(['A', 'B', 'C'])
      expect(week.days.every((d) => d.anytime && d.type === 'weights')).toBe(true)
    }
  })

  it('pairs every jumpset key with exactly one neighbour', () => {
    for (const day of plan.weeks[0].days) {
      day.exercises.forEach((e, i) => {
        if (e.jumpset) expect(getJumpsetPartner(day.exercises, i)).not.toBeNull()
      })
    }
    const pairs = plan.weeks[0].days.map((d) => d.exercises.filter((e) => e.jumpset).length / 2)
    expect(pairs).toEqual([3, 0, 2])
  })

  it('tells the jumpset rest from the exercises, never in its own words: 1′ to the partner, 2′ after the pair', () => {
    for (const week of plan.weeks) {
      for (const day of week.days) {
        const where = `${week.weekNumber}${day.dayOfWeek}`
        expect(day.exercisesNote ?? '', where).not.toMatch(/jumpset|coppia/i)
        if (!day.exercises.some((e) => e.jumpset)) {
          expect(jumpsetDayNote(day.exercises), where).toBeNull()
          continue
        }
        expect(jumpsetDayNote(day.exercises), where).toBe(
          'I jumpset sono uniti: una serie di ciascuno a turno, con 1′ di recupero tra i due esercizi e 2′ dopo la coppia.',
        )
      }
    }
    expect(plan.description).not.toContain('ognuna seguita dal suo recupero')
  })

  it('lets the app tell how long a session takes', () => {
    for (const day of plan.weeks.flatMap((w) => w.days)) expect(day.durationLabel).toBeUndefined()
  })

  it('logs every exercise, with the same track in every week, and draws each one', () => {
    for (const week of plan.weeks) {
      for (const ex of all(week.days.flatMap((d) => d.exercises))) {
        expect(ex.track).toMatch(/^gc-/)
        expect(ex.targetKg).toBeGreaterThan(0)
        expect(gymIllustrations[ex.illustration] ?? ex.illustration === 'weighted-pullup').toBeTruthy()
      }
    }
    const tracks = (w: number) => all(plan.weeks[w].days.flatMap((d) => d.exercises)).map((e) => e.track)
    expect(tracks(5)).toEqual(tracks(0))
  })

  it('follows the coach\'s progression week by week (bench press)', () => {
    const bench = plan.weeks.map((w) => w.days[1].exercises[0])
    expect(bench.map((e) => `${e.targetKg}×${e.repsTarget ?? e.repsPerSet}`)).toEqual([
      '80×6', '80×8', '85×6', '85×7', '85×8 · 8 · 6', '85×8',
    ])
  })
})
