import { describe, expect, it } from 'vitest'
import lead from '../data/training-program-lead-autumn-2026.json'
import home from '../data/training-program.json'
import hypertrophy from '../data/training-program-hypertrophy.json'
import travel from '../data/training-program-travel.json'
import margherita from '../data/training-program-margherita.json'
import girl from '../data/training-program-girlfriend.json'
import type { Exercise, TrainingProgram } from '../types'
import { validateProgram } from './validateProgram'
import { plannedKgFor } from './programUtils'

const programs = [lead, home, hypertrophy, travel, margherita, girl] as unknown as TrainingProgram[]
const exercisesOf = (p: TrainingProgram): Exercise[] =>
  p.weeks.flatMap((w) => w.days.flatMap((d) => d.exercises.flatMap((e) => (e.alternative ? [e, e.alternative] : [e]))))

describe('the set log in the climbing programs', () => {
  it.each(programs.map((p) => [p.id, p] as const))('%s stays a valid program', (_, p) => {
    expect(validateProgram(p)).toMatchObject({ ok: true })
  })

  it.each(programs.map((p) => [p.id, p] as const))("%s logs only reps, under its own program's tracks", (_, p) => {
    for (const e of exercisesOf(p).filter((e) => e.track)) {
      expect(e.type).toBe('reps')
      expect(e.track!.startsWith(`${p.id}-`)).toBe(true)
      expect(e.kgStep).toBeGreaterThan(0)
    }
  })

  it('logs the lifts of the Lead program, and leaves the mobility, bands and hangs out', () => {
    const p = lead as unknown as TrainingProgram
    const tracked = new Set(exercisesOf(p).filter((e) => e.track).map((e) => e.name))
    for (const name of ['Trazioni zavorrate', 'Curl supinato pesante', 'Hammer curl con manubri', 'Piegamenti', 'Alzate laterali con manubri']) {
      expect(tracked).toContain(name)
    }
    for (const name of ['Extra rotazioni di spalla con elastico', 'Y-T-W a pancia in giù', 'Trave mano aperta 20 mm']) {
      expect(tracked).not.toContain(name)
    }
  })

  it('starts the weighted pull-ups from the ballast the week plans', () => {
    const p = lead as unknown as TrainingProgram
    const track = 'lead_autumn_2026-trazioni-zavorrate'
    const weeks = p.weeks.filter((w) => w.days.some((d) => d.exercises.some((e) => e.track === track)))
    const first = weeks[0]
    const planned = first.days.flatMap((d) => d.exercises).find((e) => e.track === track)!
    expect(planned.weight).toBe(`+${planned.targetKg} kg`)
    expect(plannedKgFor(p, track, first.weekNumber)).toBe(planned.targetKg)
  })

  it('shares one track across the variants of the same lift (+10, +12, +15 kg)', () => {
    const p = home as unknown as TrainingProgram
    const pullups = exercisesOf(p).filter((e) => e.name.startsWith('Trazioni Zavorrate'))
    expect(new Set(pullups.map((e) => e.track))).toEqual(new Set(['home-trazioni-zavorrate']))
    expect(new Set(pullups.map((e) => e.targetKg))).toEqual(new Set([10, 12, 15]))
  })
})
