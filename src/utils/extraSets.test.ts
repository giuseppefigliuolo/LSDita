import { describe, expect, it } from 'vitest'
import { describeExtras, extraLabel, extraPlan, suggestExtra } from './extraSets'

const main = { kg: 80, reps: 8 }

describe('extraPlan', () => {
  it('adds the drops after the last set only, unless every set is asked for', () => {
    const exercise = { dropset: { drops: 2, percent: 20 } }
    expect(extraPlan(exercise, 2, 3)).toBeNull()
    expect(extraPlan(exercise, 3, 3)).toEqual({ kind: 'drop', count: 2, restSeconds: 10 })
    expect(extraPlan({ dropset: { drops: 1, kg: 10, everySet: true, restSeconds: 5 } }, 1, 3)).toEqual({
      kind: 'drop',
      count: 1,
      restSeconds: 5,
    })
  })

  it('gives rest-pause mini-sets with their short rest', () => {
    expect(extraPlan({ restPause: { miniSets: 3, restSeconds: 15 } }, 4, 4)).toEqual({
      kind: 'mini',
      count: 3,
      restSeconds: 15,
    })
  })

  it('is null for a plain exercise or zero extras', () => {
    expect(extraPlan({}, 3, 3)).toBeNull()
    expect(extraPlan({ dropset: { drops: 0 } }, 3, 3)).toBeNull()
  })
})

describe('suggestExtra', () => {
  it('drops by the percentage from the set before, rounded to the −/+ step', () => {
    const exercise = { dropset: { drops: 2, percent: 20 } }
    expect(suggestExtra(exercise, 'drop', main, main)).toEqual({ kg: 65, reps: 8 })
    expect(suggestExtra(exercise, 'drop', { kg: 65, reps: 6 }, main)).toEqual({ kg: 52.5, reps: 8 })
  })

  it('drops by fixed kilos, never below zero', () => {
    const exercise = { dropset: { drops: 3, kg: 10 }, kgStep: 1 }
    expect(suggestExtra(exercise, 'drop', main, main)).toEqual({ kg: 70, reps: 8 })
    expect(suggestExtra(exercise, 'drop', { kg: 5, reps: 8 }, main)).toEqual({ kg: 0, reps: 8 })
  })

  it('keeps the weight on a mini-set, for the program\'s reps or a third of the main set', () => {
    expect(suggestExtra({ restPause: { miniSets: 3, restSeconds: 15 } }, 'mini', main, main)).toEqual({ kg: 80, reps: 3 })
    expect(suggestExtra({ restPause: { miniSets: 3, restSeconds: 15, reps: 2 } }, 'mini', main, main)).toEqual({ kg: 80, reps: 2 })
  })
})

describe('labels', () => {
  it('names each step and sums up the plan', () => {
    expect(extraLabel('drop', 1, 2)).toBe('Drop 1 di 2')
    expect(extraLabel('mini', 3, 3)).toBe('Mini-serie 3 di 3')
    expect(describeExtras({ dropset: { drops: 2, percent: 20 } })).toBe('Dropset 2 × −20% sull\'ultima serie')
    expect(describeExtras({ dropset: { drops: 1, kg: 7.5, everySet: true } })).toBe('Dropset 1 × −7,5 kg a ogni serie')
    expect(describeExtras({ restPause: { miniSets: 3, restSeconds: 15 } })).toBe('Rest-pause 3 × 15″ sull\'ultima serie')
    expect(describeExtras({})).toBeNull()
  })
})
