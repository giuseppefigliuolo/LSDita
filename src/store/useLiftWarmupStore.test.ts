import { beforeEach, describe, expect, it } from 'vitest'
import { useLiftWarmupStore } from './useLiftWarmupStore'

beforeEach(() => useLiftWarmupStore.setState({ off: [], saved: {} }))

describe('useLiftWarmupStore', () => {
  it('turns a lift off and on again, once each', () => {
    const { setWarmup } = useLiftWarmupStore.getState()
    setWarmup('gc-panca', false)
    setWarmup('gc-panca', false)
    setWarmup('gc-lat-machine', false)
    expect(useLiftWarmupStore.getState().off).toEqual(['gc-panca', 'gc-lat-machine'])
    setWarmup('gc-panca', true)
    expect(useLiftWarmupStore.getState().off).toEqual(['gc-lat-machine'])
  })

  it("remembers a lift's warm-up, the last one replacing the one before, kilos and reps only", () => {
    const { saveWarmup } = useLiftWarmupStore.getState()
    saveWarmup('gc-panca', { workKg: 80, sets: [{ kg: 40, reps: 8 }] })
    saveWarmup('gc-panca', { workKg: 80, sets: [{ kg: 45, reps: 8, restAfter: 60 } as never] })
    saveWarmup('gc-pulley', { workKg: 50, sets: [{ kg: 25, reps: 10 }] })
    expect(useLiftWarmupStore.getState().saved).toEqual({
      'gc-panca': { workKg: 80, sets: [{ kg: 45, reps: 8 }] },
      'gc-pulley': { workKg: 50, sets: [{ kg: 25, reps: 10 }] },
    })
  })
})
