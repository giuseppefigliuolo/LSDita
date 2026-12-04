import { describe, expect, it } from 'vitest'
import {
  displaySeconds,
  firstStep,
  formatClock,
  freeTimerTotal,
  isWorkTick,
  nextStep,
  type FreeTimerStep,
} from './freeTimer'

const config = { reps: 3, workTime: 7, restTime: 3 }

describe('free timer sequence', () => {
  it('starts with the countdown when there is one', () => {
    expect(firstStep(config, 5)).toEqual({ phase: 'countdown', rep: 0, duration: 5 })
    expect(firstStep(config, 0)).toEqual({ phase: 'work', rep: 1, duration: 7 })
  })

  it('runs work and rest for every rep, no rest after the last', () => {
    const steps: FreeTimerStep[] = [firstStep(config, 5)]
    while (steps.at(-1)!.phase !== 'done') {
      const last = steps.at(-1)!
      steps.push(nextStep(last.phase, last.rep, config))
    }
    expect(steps.map((s) => `${s.phase}${s.rep}`)).toEqual([
      'countdown0', 'work1', 'rest1', 'work2', 'rest2', 'work3', 'done3',
    ])
  })

  it('a single rep goes straight to done', () => {
    expect(nextStep('work', 1, { ...config, reps: 1 })).toEqual({ phase: 'done', rep: 1 })
  })

  it('totals work and the rests between reps', () => {
    expect(freeTimerTotal({ reps: 8, workTime: 7, restTime: 3 })).toBe(77)
    expect(formatClock(77)).toBe('01:17')
  })
})

describe('seconds on screen', () => {
  it('shows the full length at the start and 1 in the last second', () => {
    expect(displaySeconds(7)).toBe(7)
    expect(displaySeconds(6.99)).toBe(7)
    expect(displaySeconds(6)).toBe(6)
    expect(displaySeconds(0.2)).toBe(1)
    expect(displaySeconds(0)).toBe(0)
  })

  it('beeps on 3, 2 and 1 of work only, once each', () => {
    expect(isWorkTick('work', 4, 3)).toBe(true)
    expect(isWorkTick('work', 3, 3)).toBe(false)
    expect(isWorkTick('work', 2, 1)).toBe(true)
    expect(isWorkTick('work', 5, 4)).toBe(false)
    expect(isWorkTick('work', 1, 0)).toBe(false)
    expect(isWorkTick('rest', 4, 3)).toBe(false)
  })
})
