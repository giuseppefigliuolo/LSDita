import { describe, expect, it } from 'vitest'
import {
  getBlock,
  getIndexAfter,
  getJumpsetPartner,
  getNextJumpsetStep,
  JUMPSET_REST,
  jumpsetDayNote,
  jumpsetRestText,
  moveBlock,
} from './jumpset'

const ex = (jumpset?: string, sets = 3, restBetweenSets = 0) => ({ jumpset, sets, restBetweenSets })

describe('getJumpsetPartner', () => {
  it('pairs two neighbours with the same key', () => {
    const list = [ex('a'), ex('a'), ex()]
    expect(getJumpsetPartner(list, 0)).toBe(1)
    expect(getJumpsetPartner(list, 1)).toBe(0)
    expect(getJumpsetPartner(list, 2)).toBeNull()
  })

  it('ignores a key on a lone exercise and different keys side by side', () => {
    const list = [ex('a'), ex('b'), ex('b')]
    expect(getJumpsetPartner(list, 0)).toBeNull()
    expect(getJumpsetPartner(list, 1)).toBe(2)
  })

  it('splits a run of equal keys into consecutive pairs', () => {
    const list = [ex('a'), ex('a'), ex('a'), ex('a'), ex('a')]
    expect(getJumpsetPartner(list, 0)).toBe(1)
    expect(getJumpsetPartner(list, 1)).toBe(0)
    expect(getJumpsetPartner(list, 2)).toBe(3)
    expect(getJumpsetPartner(list, 3)).toBe(2)
    expect(getJumpsetPartner(list, 4)).toBeNull()
  })
})

describe('getIndexAfter', () => {
  it('jumps past the whole pair from either exercise', () => {
    const list = [ex(), ex('a'), ex('a'), ex()]
    expect(getIndexAfter(list, 0)).toBe(1)
    expect(getIndexAfter(list, 1)).toBe(3)
    expect(getIndexAfter(list, 2)).toBe(3)
  })
})

describe('getNextJumpsetStep', () => {
  const list = [ex('a', 3), ex('a', 3)]
  const sets = (i: number) => list[i].sets

  it('alternates A1 → B1, rest, A2 → B2 … (straight to B with no set rest)', () => {
    expect(getNextJumpsetStep(list, 0, sets, { 0: 1 })).toEqual({ index: 1, set: 1, rest: false })
    expect(getNextJumpsetStep(list, 1, sets, { 0: 1, 1: 1 })).toEqual({ index: 0, set: 2, rest: true })
    expect(getNextJumpsetStep(list, 0, sets, { 0: 2, 1: 1 })).toEqual({ index: 1, set: 2, rest: false })
  })

  it('rests a minute from A to B, the set rest from B back to A', () => {
    const gym = [{ jumpset: 'a', sets: 3, restBetweenSets: 120 }, { jumpset: 'a', sets: 3, restBetweenSets: 120 }]
    const s = (i: number) => gym[i].sets
    expect(JUMPSET_REST).toBe(60)
    expect(getNextJumpsetStep(gym, 0, s, { 0: 1 })).toEqual({ index: 1, set: 1, rest: true, restSeconds: 60 })
    // Back to A: no restSeconds, the exercise's own set rest
    expect(getNextJumpsetStep(gym, 1, s, { 0: 1, 1: 1 })).toEqual({ index: 0, set: 2, rest: true })
  })

  it('never rests longer from A to B than the set rest, none when that is 0', () => {
    const short = [{ jumpset: 'a', sets: 2, restBetweenSets: 45 }, { jumpset: 'a', sets: 2, restBetweenSets: 45 }]
    expect(getNextJumpsetStep(short, 0, (i) => short[i].sets, { 0: 1 })).toEqual({ index: 1, set: 1, rest: true, restSeconds: 45 })
    // No set rest at all: straight to B, as before
    expect(getNextJumpsetStep(list, 0, sets, { 0: 1 })).toEqual({ index: 1, set: 1, rest: false })
  })

  it('ends after the last set of both', () => {
    expect(getNextJumpsetStep(list, 1, sets, { 0: 3, 1: 3 })).toBeNull()
  })

  it('finishes the longer exercise alone', () => {
    const uneven = [ex('a', 4), ex('a', 2)]
    const s = (i: number) => uneven[i].sets
    expect(getNextJumpsetStep(uneven, 1, s, { 0: 2, 1: 2 })).toEqual({ index: 0, set: 3, rest: true })
    expect(getNextJumpsetStep(uneven, 0, s, { 0: 3, 1: 2 })).toEqual({ index: 0, set: 4, rest: true })
    expect(getNextJumpsetStep(uneven, 0, s, { 0: 4, 1: 2 })).toBeNull()
  })

  it('goes on with the partner alone when one is skipped (all its sets count as done)', () => {
    expect(getNextJumpsetStep(list, 0, sets, { 0: 3, 1: 1 })).toEqual({ index: 1, set: 2, rest: false })
  })

  it('works like plain sets for an exercise without a partner', () => {
    const solo = [ex(undefined, 2)]
    expect(getNextJumpsetStep(solo, 0, (i) => solo[i].sets, { 0: 1 })).toEqual({ index: 0, set: 2, rest: true })
    expect(getNextJumpsetStep(solo, 0, (i) => solo[i].sets, { 0: 2 })).toBeNull()
  })
})

describe('jumpsetRestText', () => {
  it('says the minute to the partner and the set rest after the pair', () => {
    expect(jumpsetRestText(ex('a', 3, 120), ex('a', 3, 120))).toBe(
      '1′ di recupero tra i due esercizi e 2′ dopo la coppia',
    )
    expect(jumpsetRestText(ex('a', 3, 90), ex('a', 3, 210))).toBe(
      '1′ di recupero tra i due esercizi e 3′30″ dopo la coppia',
    )
  })

  it('never more than the first exercise rests on its own, nothing when it rests 0', () => {
    expect(jumpsetRestText(ex('a', 3, 45), ex('a', 3, 90))).toBe('45″ di recupero tra i due esercizi e 1′30″ dopo la coppia')
    expect(jumpsetRestText(ex('a', 3, 0), ex('a', 3, 0))).toBe('nessun recupero tra i due esercizi e nessuno dopo la coppia')
  })
})

describe('jumpsetDayNote', () => {
  it('is null with no pair', () => {
    expect(jumpsetDayNote([ex(), ex('lonely', 3, 60), ex()])).toBeNull()
  })

  it('tells the rests every pair keeps', () => {
    expect(jumpsetDayNote([ex('a', 3, 120), ex('a', 3, 120), ex(), ex('b', 3, 120), ex('b', 3, 120)])).toBe(
      'I jumpset sono uniti: una serie di ciascuno a turno, con 1′ di recupero tra i due esercizi e 2′ dopo la coppia.',
    )
  })

  it('sends to the preview when the pairs rest differently', () => {
    expect(jumpsetDayNote([ex('a', 3, 120), ex('a', 3, 120), ex('b', 3, 90), ex('b', 3, 90)])).toBe(
      'I jumpset sono uniti: una serie di ciascuno a turno; i recuperi di ogni coppia sono nella sua anteprima.',
    )
  })
})

describe('moveBlock', () => {
  // Trazioni ⇄ Spinte, Deltoidi ⇄ Alzate, then Affondi alone
  const day = [
    { id: 'traz', jumpset: 'a1' },
    { id: 'spin', jumpset: 'a1' },
    { id: 'delt', jumpset: 'a2' },
    { id: 'alza', jumpset: 'a2' },
    { id: 'affo' },
  ]
  const ids = (list: { id: string }[]) => list.map((e) => e.id)

  it('steps an exercise over a whole pair, never into it', () => {
    expect(ids(moveBlock(day, 4, -1))).toEqual(['traz', 'spin', 'affo', 'delt', 'alza'])
    expect(ids(moveBlock(moveBlock(day, 4, -1), 2, -1))).toEqual(['affo', 'traz', 'spin', 'delt', 'alza'])
  })

  it('moves a pair as one, from either of its two', () => {
    expect(ids(moveBlock(day, 3, 1))).toEqual(['traz', 'spin', 'affo', 'delt', 'alza'])
    expect(ids(moveBlock(day, 2, -1))).toEqual(['delt', 'alza', 'traz', 'spin', 'affo'])
    expect(ids(moveBlock(day, 1, 1))).toEqual(['delt', 'alza', 'traz', 'spin', 'affo'])
  })

  it('keeps every pair a pair after any move', () => {
    for (let i = 0; i < day.length; i++) {
      for (const dir of [-1, 1] as const) {
        const moved = moveBlock(day, i, dir)
        expect(getJumpsetPartner(moved, moved.findIndex((e) => e.id === 'traz'))).not.toBeNull()
        expect(getJumpsetPartner(moved, moved.findIndex((e) => e.id === 'delt'))).not.toBeNull()
      }
    }
  })

  it('stays put at the ends', () => {
    expect(moveBlock(day, 1, -1)).toBe(day)
    expect(moveBlock(day, 4, 1)).toBe(day)
  })

  it('tells the block of an exercise', () => {
    expect(getBlock(day, 1)).toEqual([0, 1])
    expect(getBlock(day, 4)).toEqual([4, 4])
  })
})
