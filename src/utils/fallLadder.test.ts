import { describe, expect, it } from 'vitest'
import lead from '../data/training-program-lead-autumn-2026.json'
import type { FallSession, TrainingProgram } from '../types'
import {
  anxietyBand,
  describeAdvice,
  fallTestPhase,
  formatFallSession,
  formatFallTest,
  nextFallLevel,
  parseFallTest,
  testFallLevel,
} from './fallLadder'

const program = lead as unknown as TrainingProgram

const s = (date: string, level: number, anxiety: number, falls = 2): FallSession => ({
  id: `falls-${date}`,
  date,
  level,
  falls,
  anxiety,
})

describe('scala del volo: the next level', () => {
  it('starts from the first rung, or from the test when there is one', () => {
    expect(nextFallLevel([])).toEqual({ level: 1, reason: 'start' })
    expect(nextFallLevel([], { testLevel: 3 })).toEqual({ level: 3, reason: 'test' })
  })

  it('goes up after two sessions in a row at the same level with anxiety up to 3', () => {
    const one = [s('2026-11-03', 3, 3)]
    expect(nextFallLevel(one)).toMatchObject({ level: 3, reason: 'one_more' })
    const two = [...one, s('2026-11-10', 3, 2)]
    expect(nextFallLevel(two)).toMatchObject({ level: 4, reason: 'up' })
    // The sessions come in any order
    expect(nextFallLevel([...two].reverse())).toMatchObject({ level: 4 })
  })

  it('counts the calm sessions again from the new level', () => {
    const sessions = [s('2026-11-03', 3, 2), s('2026-11-10', 3, 1), s('2026-11-17', 4, 3)]
    expect(nextFallLevel(sessions)).toMatchObject({ level: 4, reason: 'one_more' })
  })

  it('stays when the anxiety was over 3, and the calm sessions must be in a row', () => {
    expect(nextFallLevel([s('2026-11-03', 3, 2), s('2026-11-10', 3, 5)])).toMatchObject({ level: 3, reason: 'stay' })
    expect(nextFallLevel([s('2026-11-03', 3, 2), s('2026-11-10', 3, 6), s('2026-11-17', 3, 3)])).toMatchObject({
      level: 3,
      reason: 'one_more',
    })
  })

  it('a bad fall (anxiety over 7) sends you one level down, never under the first', () => {
    expect(nextFallLevel([s('2026-11-03', 4, 8)])).toMatchObject({ level: 3, reason: 'down' })
    expect(nextFallLevel([s('2026-11-03', 4, 7)])).toMatchObject({ level: 4, reason: 'stay' })
    const first = nextFallLevel([s('2026-11-03', 1, 9)])
    expect(first).toMatchObject({ level: 1, reason: 'down' })
    expect(describeAdvice(first)).toContain('resta al primo gradino')
  })

  it('stays on the last rung once it is calm', () => {
    expect(nextFallLevel([s('2026-11-03', 7, 2), s('2026-11-10', 7, 3)])).toMatchObject({ level: 7, reason: 'top' })
  })

  it('advises a day from the sessions before it, not from itself', () => {
    const sessions = [s('2026-11-03', 3, 2), s('2026-11-10', 3, 2)]
    expect(nextFallLevel(sessions, { before: '2026-11-10' })).toMatchObject({ level: 3, reason: 'one_more' })
    expect(nextFallLevel(sessions, { before: '2026-11-03', testLevel: 2 })).toEqual({ level: 2, reason: 'test' })
  })
})

describe('scala del volo and the test', () => {
  it('reads the level from the result as typed', () => {
    expect(parseFallTest('3 · ansia 5')).toBe(3)
    expect(parseFallTest('livello 4, ansia 2')).toBe(4)
    expect(parseFallTest('Liv. 2')).toBe(2)
    expect(parseFallTest('ansia 5')).toBeNull()
    expect(parseFallTest('12')).toBeNull()
    expect(parseFallTest('')).toBeNull()
    expect(parseFallTest(undefined)).toBeNull()
  })

  it('writes a session the way the test asks for it', () => {
    expect(formatFallTest({ level: 3, anxiety: 5 })).toBe('3 · ansia 5')
    expect(parseFallTest(formatFallTest({ level: 6, anxiety: 0 }))).toBe(6)
  })

  it("takes the latest phase's level", () => {
    const config = program.benchmarks!
    expect(testFallLevel(config, {}, 'lead_autumn_2026')).toBeNull()
    const results = { lead_autumn_2026: { w0: { fall_ladder: '2 · ansia 6' }, deload1: { fall_ladder: '3 · ansia 4' } } }
    expect(testFallLevel(config, results, 'lead_autumn_2026')).toBe(3)
    expect(testFallLevel(undefined, results, 'lead_autumn_2026')).toBeNull()
  })

  it('knows the weeks the test is done in', () => {
    const config = program.benchmarks!
    expect(fallTestPhase(config, 11)?.id).toBe('final')
    expect(fallTestPhase(config, 1)?.id).toBe('w0')
    expect(fallTestPhase(config, 4)).toBeNull()
  })

  it('flags one guide section per lead session for the card', () => {
    for (const week of program.weeks) {
      for (const day of week.days.filter((d) => d.label === 'S2')) {
        const flagged = (day.guide ?? []).filter((g) => g.fallLadder)
        expect(flagged, `week ${week.weekNumber}`).toHaveLength(1)
        // On a test week it is the test's section
        expect(flagged[0].title).toBe(fallTestPhase(program.benchmarks, week.weekNumber) ? 'Test · volo' : 'Voli')
      }
    }
  })
})

describe('scala del volo: words', () => {
  it('bands the anxiety like the rules do', () => {
    expect([0, 3, 4, 7, 8, 10].map(anxietyBand)).toEqual(['calm', 'calm', 'mid', 'mid', 'bad', 'bad'])
  })

  it('says a session in one line', () => {
    expect(formatFallSession({ level: 3, falls: 2 })).toBe('Livello 3 · 2 voli')
    expect(formatFallSession({ level: 1, falls: 1 })).toBe('Livello 1 · 1 volo')
  })
})
