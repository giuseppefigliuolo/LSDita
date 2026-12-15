import { beforeEach, describe, expect, it } from 'vitest'
import { useLiftWarmupStore } from './useLiftWarmupStore'

beforeEach(() => useLiftWarmupStore.setState({ off: [] }))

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
})
