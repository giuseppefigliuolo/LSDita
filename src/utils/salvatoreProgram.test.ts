import { describe, expect, it } from 'vitest'
import program from '../data/training-program-salvatore-ipertrofia.json'
import type { Exercise, TrainingProgram } from '../types'
import { validateProgram } from './validateProgram'
import { gymIllustrations } from '../components/illustrations/gymIllustrations'
import { liftedInKg, muscleGroup, warmupSets, warmedUpBy } from './liftWarmup'
import { findProgramWeek, getSessionLabel } from './programUtils'
import { getExerciseVolume } from './exerciseLabels'

const plan = program as unknown as TrainingProgram
const [runIn, full] = plan.weeks
const day = (key: string, week = full) => week.days.find((d) => d.dayOfWeek === key)!
const written = (e: Exercise) => (e.type === 'reps' ? `${e.sets}×${e.repsTarget ?? e.repsPerSet}` : getExerciseVolume(e))

describe('Ipertrofia · Priorità petto (personal card)', () => {
  it('is a valid program', () => {
    expect(validateProgram(program)).toMatchObject({ ok: true })
  })

  it('has the card’s five days, Saturday optional', () => {
    for (const week of plan.weeks) {
      expect(week.days.map((d) => d.dayOfWeek)).toEqual(['monday', 'tuesday', 'thursday', 'friday', 'saturday'])
      expect(week.days.filter((d) => d.optional).map((d) => d.label)).toEqual(['Sab'])
    }
    expect(getSessionLabel(full.days, 'monday')).toBe('Lunedì')
  })

  it('has the sets, reps and shortest rests of the card', () => {
    const table = (key: string) => day(key).exercises.map((e) => `${written(e)} ${e.restBetweenSets}`)
    expect(table('monday')).toEqual([
      '1×6–8 150', '3×8–10 150', '3×8–10 120', '3×10–12 90', '3×12–15 90', '3×8–10 120', '4×12–15 75', '3×10–15 75', '3×15 60', '4×60s 60',
    ])
    expect(table('tuesday')).toEqual(['4×10 120', '3×10–12 90', '3×10–12 90', '3×8–12 90', '3×8–10 90', '3×10–12 75', '1×10′ 60'])
    expect(table('thursday')).toEqual([
      '3×8–10 120', '3×8–12 120', '3×12–15 90', '3×6–10 150', '3×8–10 120', '3×10–12 90', '3×10–12 90', '3×12–15 75', '3×12–15 90',
    ])
    // The first is the light preparation, not one of the card's working sets
    expect(table('friday')).toEqual(['3×15 60', '3×10 180', '3×8–12 150', '3×10–12 150', '3×12–15 90', '3×10 90', '3×12–15 60'])
    expect(table('saturday')).toEqual(['3×8–10 120', '3×12–15 75', '3×10–12 90', '3×10–12 75'])
  })

  it('gives the chest its 22 weekly sets', () => {
    const chest = full.days.flatMap((d) => d.exercises).filter((e) => muscleGroup(e) === 'petto')
    expect(chest.reduce((n, e) => n + e.sets, 0)).toBe(22)
  })

  it('keeps rest-pause and drop sets for the second week on, only where the card has them', () => {
    const extras = (week: typeof full) =>
      week.days.flatMap((d) => d.exercises).flatMap((e) => (e.dropset ? [`${e.track} drop`] : e.restPause ? [`${e.track} rest-pause`] : []))
    expect(extras(runIn)).toEqual([])
    expect(extras(full)).toEqual(['st-peck-deck rest-pause', 'st-leg-curl-sdraiato drop', 'st-lat-machine drop', 'st-leg-extension drop'])
  })

  it('repeats the full week from the third on, never "past the card"', () => {
    expect(findProgramWeek(plan, 7)).toEqual({ ...full, weekNumber: 7 })
  })

  it('has unique ids, the same tracks every week, a drawing and a muscle group for every lift', () => {
    const all = plan.weeks.flatMap((w) => w.days.flatMap((d) => d.exercises))
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length)
    const tracks = (week: typeof full) => week.days.flatMap((d) => d.exercises).map((e) => e.track)
    expect(tracks(runIn)).toEqual(tracks(full))
    for (const e of all) {
      expect(gymIllustrations[e.illustration] ?? ['weighted-pullup', 'hammer-curl'].includes(e.illustration), e.illustration).toBeTruthy()
      if (e.track) expect(muscleGroup(e), e.name).not.toBeNull()
    }
  })

  it('warms up as the card says: three sets before each day’s first lift and the seated leg curl', () => {
    const asked = full.days.map((d) => d.exercises.filter((e) => e.approachSets).map((e) => e.track))
    expect(asked).toEqual([['st-multipower-top'], ['st-stacco-rumeno', 'st-leg-curl-seduto'], ['st-chest-press'], ['st-squat'], ['st-spinte-manubri']])
    const [deadlift, legCurl, lying] = day('tuesday').exercises
    expect(warmupSets(deadlift, 30, 10)).toHaveLength(3)
    // Warm from the deadlift, but the card asks for them; the next one needs none
    expect(warmedUpBy(legCurl, [deadlift])).toBeNull()
    expect(warmupSets(legCurl, 50, 12).map((s) => s.kg)).toEqual([20, 30, 35])
    expect(warmedUpBy(lying, [deadlift, legCurl])).not.toBeNull()
  })

  it('has shoulder presses warm up as shoulders, not as chest', () => {
    const byTrack = (t: string) => full.days.flatMap((d) => d.exercises).find((e) => e.track === t)!
    for (const t of ['st-spinte-multipower', 'st-spinte-manubri', 'st-tirate-mento', 'st-aperture-inverse', 'st-reverse-pec-deck']) {
      expect(muscleGroup(byTrack(t)), t).toBe('spalle')
    }
    // The plate held on a crunch isn't a load to ramp
    expect(liftedInKg(byTrack('st-crunch'))).toBe(false)
  })

  it('has nothing about the athlete in it: the file is public', () => {
    expect(JSON.stringify(program)).not.toMatch(/tursi|@|171 ?cm|73 ?kg|24 anni|lattosio/i)
  })
})
