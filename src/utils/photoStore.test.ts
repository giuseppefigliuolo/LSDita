import { describe, expect, it } from 'vitest'
import { fitWithin } from './photoStore'

describe('fitWithin', () => {
  it('shrinks the longest side to the limit, keeping the shape', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1080, height: 810 })
    expect(fitWithin(3024, 4032)).toEqual({ width: 810, height: 1080 })
  })

  it('never enlarges a small photo', () => {
    expect(fitWithin(640, 480)).toEqual({ width: 640, height: 480 })
  })
})
