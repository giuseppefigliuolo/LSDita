import { beforeEach, describe, expect, it } from 'vitest'
import { useBenchmarkStore } from './useBenchmarkStore'

describe('useBenchmarkStore', () => {
  beforeEach(() => {
    useBenchmarkStore.setState({ results: {}, bodyweightKg: null })
  })

  it('merges results by program, phase and test without clobbering siblings', () => {
    const store = useBenchmarkStore.getState()
    store.setResult('lead_autumn_2026', 'w0', 'cr_half_crimp', '72')
    store.setResult('lead_autumn_2026', 'w0', 'cr_open_hand', '69,5')
    store.setResult('lead_autumn_2026', 'deload1', 'cr_half_crimp', '77')
    store.setResult('other_prog', 'w0', 'cr_half_crimp', '80')

    expect(useBenchmarkStore.getState().results).toEqual({
      lead_autumn_2026: {
        w0: { cr_half_crimp: '72', cr_open_hand: '69,5' },
        deload1: { cr_half_crimp: '77' },
      },
      other_prog: {
        w0: { cr_half_crimp: '80' },
      },
    })
  })

  it('sets and clears bodyweightKg', () => {
    const store = useBenchmarkStore.getState()
    store.setBodyweight(68.5)
    expect(useBenchmarkStore.getState().bodyweightKg).toBe(68.5)

    store.setBodyweight(null)
    expect(useBenchmarkStore.getState().bodyweightKg).toBeNull()
  })
})
