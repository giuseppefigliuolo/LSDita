import { describe, expect, it } from 'vitest'
import { allowedProgram, canSwitchMode, isProgramAllowed, programAccess, programFix } from './programAccess'
import type { ProgramId } from '../types'

const ORDER: ProgramId[] = ['home', 'travel', 'lead_autumn_2026', 'margherita', 'chiurazzi_ottobre', 'salvatore_ipertrofia']

function settings(over: Partial<Parameters<typeof programFix>[1]> = {}) {
  return {
    ptMode: false,
    selectedProgram: 'lead_autumn_2026' as ProgramId,
    hasCustom: false,
    programForMode: (on: boolean): ProgramId => (on ? 'chiurazzi_ottobre' : 'lead_autumn_2026'),
    ...over,
  }
}

describe('programAccess', () => {
  it('nothing assigned is no limit', () => {
    const access = programAccess([])
    expect(access).toEqual({ allowed: null, climbing: true, pt: true })
    expect(isProgramAllowed(access, 'margherita')).toBe(true)
    expect(programFix(access, settings({ selectedProgram: 'margherita' }), ORDER)).toBeNull()
  })

  it('unknown ids are left out: only unknown ones is no limit', () => {
    expect(programAccess(['nope']).allowed).toBeNull()
    expect(programAccess(['nope', 'margherita']).allowed).toEqual(['margherita'])
  })

  it('the uploaded program is always allowed', () => {
    expect(isProgramAllowed(programAccess(['margherita']), 'custom')).toBe(true)
  })

  it('the PT switch only with both kinds', () => {
    expect(canSwitchMode(programAccess([]))).toBe(true)
    expect(canSwitchMode(programAccess(['margherita', 'chiurazzi_ottobre']))).toBe(true)
    expect(canSwitchMode(programAccess(['chiurazzi_ottobre']))).toBe(false)
    expect(canSwitchMode(programAccess(['margherita', 'home']))).toBe(false)
  })
})

describe('programFix', () => {
  it('only the coach’s program: PT mode with it', () => {
    expect(programFix(programAccess(['chiurazzi_ottobre']), settings(), ORDER)).toEqual({
      ptMode: true,
      program: 'chiurazzi_ottobre',
    })
  })

  it('in PT mode already on it: nothing to do', () => {
    const s = settings({ ptMode: true, selectedProgram: 'chiurazzi_ottobre' })
    expect(programFix(programAccess(['chiurazzi_ottobre']), s, ORDER)).toBeNull()
  })

  it('climbing only, in PT mode: off, on the program used before if assigned', () => {
    const s = settings({ ptMode: true, selectedProgram: 'chiurazzi_ottobre', programForMode: () => 'margherita' })
    expect(programFix(programAccess(['home', 'margherita']), s, ORDER)).toEqual({ ptMode: false, program: 'margherita' })
  })

  it('a program not assigned: the first assigned one in the list', () => {
    expect(programFix(programAccess(['margherita', 'travel']), settings(), ORDER)).toEqual({
      ptMode: false,
      program: 'travel',
    })
  })

  it('both kinds: the mode stays, the program follows the assignment', () => {
    const access = programAccess(['margherita', 'chiurazzi_ottobre'])
    expect(programFix(access, settings(), ORDER)).toEqual({ ptMode: false, program: 'margherita' })
    expect(programFix(access, settings({ ptMode: true, selectedProgram: 'chiurazzi_ottobre' }), ORDER)).toBeNull()
  })

  it('the uploaded program stays, unless the mode has to change', () => {
    const custom = settings({ selectedProgram: 'custom', hasCustom: true })
    expect(programFix(programAccess(['margherita']), custom, ORDER)).toBeNull()
    expect(programFix(programAccess(['chiurazzi_ottobre']), custom, ORDER)).toEqual({
      ptMode: true,
      program: 'chiurazzi_ottobre',
    })
  })
})

describe('a personal card', () => {
  const CARD = 'salvatore_ipertrofia' as const

  it('only for an account it is assigned to', () => {
    expect(isProgramAllowed(programAccess([]), CARD)).toBe(false)
    expect(isProgramAllowed(programAccess(['chiurazzi_ottobre']), CARD)).toBe(false)
    expect(isProgramAllowed(programAccess([CARD]), CARD)).toBe(true)
  })

  it('the only one assigned: PT mode with it, no switch and nobody else’s card', () => {
    const access = programAccess([CARD])
    expect(programFix(access, settings(), ORDER)).toEqual({ ptMode: true, program: CARD })
    expect(canSwitchMode(access)).toBe(false)
    expect(ORDER.filter((id) => isProgramAllowed(access, id))).toEqual([CARD])
  })

  it('left selected without the assignment (signed out, a backup): away from it', () => {
    const s = settings({ ptMode: true, selectedProgram: CARD, programForMode: () => CARD })
    expect(programFix(programAccess([]), s, ORDER)).toEqual({ ptMode: true, program: 'chiurazzi_ottobre' })
    expect(programFix(programAccess(['margherita']), s, ORDER)).toEqual({ ptMode: false, program: 'margherita' })
  })

  it('the PT switch opens it when the default card is someone else’s', () => {
    expect(allowedProgram(programAccess(['margherita', CARD]), 'chiurazzi_ottobre', true, ORDER)).toBe(CARD)
    expect(allowedProgram(programAccess(['margherita', CARD]), 'lead_autumn_2026', false, ORDER)).toBe('margherita')
    expect(allowedProgram(programAccess([]), 'chiurazzi_ottobre', true, ORDER)).toBe('chiurazzi_ottobre')
  })
})
