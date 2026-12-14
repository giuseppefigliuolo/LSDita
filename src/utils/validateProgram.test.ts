import { describe, expect, it } from 'vitest'
import homeProgram from '../data/training-program.json'
import travelProgram from '../data/training-program-travel.json'
import hypertrophyProgram from '../data/training-program-hypertrophy.json'
import girlWorkoutProgram from '../data/training-program-girlfriend.json'
import leadAutumnProgram from '../data/training-program-lead-autumn-2026.json'
import margheritaProgram from '../data/training-program-margherita.json'
import { validateDay, validateProgram, validateProgramJson } from './validateProgram'

const builtIn = {
  home: homeProgram,
  travel: travelProgram,
  hypertrophy: hypertrophyProgram,
  girl_workout: girlWorkoutProgram,
  lead_autumn_2026: leadAutumnProgram,
  margherita: margheritaProgram,
}

const clone = <T>(x: T): T => structuredClone(x)

describe('built-in programs', () => {
  it.each(Object.entries(builtIn))('%s is valid', (_, program) => {
    const result = validateProgram(program)
    expect(result.ok ? null : result.error).toBeNull()
  })

  it.each(Object.entries(builtIn))('%s has unique exercise ids within each day', (_, program) => {
    for (const week of program.weeks) {
      for (const day of week.days) {
        const ids = day.exercises.map((e) => e.id)
        expect(new Set(ids).size, `week ${week.weekNumber} ${day.dayOfWeek}`).toBe(ids.length)
      }
    }
  })

  it.each(Object.entries(builtIn))('%s has unique days within each week', (_, program) => {
    for (const week of program.weeks) {
      const days = week.days.map((d) => d.dayOfWeek)
      expect(new Set(days).size, `week ${week.weekNumber}`).toBe(days.length)
    }
  })

  it('lead program loads only reference existing tests', () => {
    const testIds = new Set(leadAutumnProgram.benchmarks.tests.map((t) => t.id))
    for (const week of leadAutumnProgram.weeks) {
      for (const day of week.days) {
        for (const ex of day.exercises as { load?: { test: string } }[]) {
          if (ex.load) expect(testIds).toContain(ex.load.test)
        }
      }
    }
  })
})

describe('validateProgramJson', () => {
  it('rejects unreadable JSON', () => {
    expect(validateProgramJson('{nope')).toEqual({
      ok: false,
      error: 'JSON non valido: impossibile leggere il file.',
    })
  })

  it('rejects a non-object', () => {
    expect(validateProgramJson('[]').ok).toBe(false)
  })

  it('takes openEnded only as true or false', () => {
    const program = clone(homeProgram) as Record<string, unknown>
    expect(validateProgramJson(JSON.stringify({ ...program, openEnded: true })).ok).toBe(true)
    expect(validateProgramJson(JSON.stringify({ ...program, openEnded: 'sì' }))).toEqual({
      ok: false,
      error: 'Campo "openEnded" deve essere true o false.',
    })
  })
})

describe('validateProgram errors point at the field', () => {
  it('missing name', () => {
    const p = clone(homeProgram) as Record<string, unknown>
    delete p.name
    expect(validateProgram(p)).toEqual({ ok: false, error: 'name deve essere una stringa non vuota.' })
  })

  it('durationWeeks out of sync with weeks', () => {
    const p = clone(homeProgram)
    p.durationWeeks = p.weeks.length + 1
    const result = validateProgram(p)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/^Incoerenza/)
  })

  it('unknown day type', () => {
    const p = clone(homeProgram)
    ;(p.weeks[0].days[0] as { type: string }).type = 'yoga'
    const result = validateProgram(p)
    if (result.ok) throw new Error('expected an error')
    expect(result.error).toMatch(/^weeks\[0\]\.days\[0\]\.type "yoga" non valido/)
  })

  it('non-numeric sets', () => {
    const p = clone(homeProgram)
    const day = p.weeks[1].days.find((d) => d.exercises.length > 0)!
    ;(day.exercises[0] as { sets: unknown }).sets = '3'
    const result = validateProgram(p)
    if (result.ok) throw new Error('expected an error')
    expect(result.error).toMatch(/\.exercises\[0\]\.sets deve essere un numero\.$/)
  })

  it('invalid side', () => {
    const p = clone(homeProgram)
    const day = p.weeks[0].days.find((d) => d.exercises.length > 0)!
    ;(day.exercises[0] as { side?: string }).side = 'both'
    expect(validateProgram(p).ok).toBe(false)
  })

  it("a lift's own kilo step: any number above 0, up to 50 kg", () => {
    const withStep = (kgStep: number) => {
      const p = clone(homeProgram)
      const day = p.weeks[0].days.find((d) => d.exercises.length > 0)!
      ;(day.exercises[0] as { kgStep?: number }).kgStep = kgStep
      return validateProgram(p)
    }
    expect(withStep(1.5).ok).toBe(true)
    expect(withStep(3).ok).toBe(true)
    expect(withStep(50).ok).toBe(true)
    for (const bad of [0, 60]) {
      const result = withStep(bad)
      if (result.ok) throw new Error(`expected ${bad} to be refused`)
      expect(result.error).toMatch(/\.kgStep deve essere maggiore di zero e al massimo 50\.$/)
    }
    expect(withStep(-1).ok).toBe(false)
  })
})

describe('dropset and rest-pause', () => {
  const withExtras = (extras: Record<string, unknown>) => {
    const p = clone(homeProgram)
    const day = p.weeks[0].days.find((d) => d.exercises.length > 0)!
    Object.assign(day.exercises[0], extras)
    return validateProgram(p)
  }

  it('accepts a dropset by percentage or kilos, and rest-pause mini-sets', () => {
    expect(withExtras({ dropset: { drops: 2, percent: 20 } }).ok).toBe(true)
    expect(withExtras({ dropset: { drops: 1, kg: 10, restSeconds: 5, everySet: true } }).ok).toBe(true)
    expect(withExtras({ restPause: { miniSets: 3, restSeconds: 15, reps: 3 } }).ok).toBe(true)
  })

  it.each([
    [{ dropset: { drops: 0 } }, /dropset\.drops deve essere un intero/],
    [{ dropset: { drops: 2, percent: 120 } }, /dropset\.percent deve essere tra 0 e 100/],
    [{ dropset: { drops: 2, percent: 20, kg: 5 } }, /usa percent oppure kg/],
    [{ restPause: { miniSets: 3 } }, /restPause\.restSeconds deve essere tra 0 e 300/],
    [{ restPause: { miniSets: 2, restSeconds: 15 }, dropset: { drops: 1 } }, /scegline uno/],
  ])('rejects %j', (extras, error) => {
    const result = withExtras(extras)
    if (result.ok) throw new Error('expected an error')
    expect(result.error).toMatch(error)
  })
})

describe('validateDay', () => {
  it('accepts a real session', () => {
    expect(validateDay(homeProgram.weeks[0].days[0])).toBeNull()
  })

  it('reports the first error with the default context', () => {
    expect(validateDay({ dayOfWeek: 'monday' })).toBe('day.title deve essere una stringa non vuota.')
  })
})
