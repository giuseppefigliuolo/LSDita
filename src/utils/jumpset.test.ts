import { describe, expect, it } from 'vitest'
import { getIndexAfter, getJumpsetPartner, getNextJumpsetStep } from './jumpset'

const ex = (jumpset?: string, sets = 3) => ({ jumpset, sets })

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

  it('alternates A1 → B1, rest, A2 → B2 …', () => {
    expect(getNextJumpsetStep(list, 0, sets, { 0: 1 })).toEqual({ index: 1, set: 1, rest: false })
    expect(getNextJumpsetStep(list, 1, sets, { 0: 1, 1: 1 })).toEqual({ index: 0, set: 2, rest: true })
    expect(getNextJumpsetStep(list, 0, sets, { 0: 2, 1: 1 })).toEqual({ index: 1, set: 2, rest: false })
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
