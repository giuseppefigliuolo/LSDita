import { beforeEach, describe, expect, it } from 'vitest'
import { useUpdateHoldStore } from './useUpdateHoldStore'

describe('useUpdateHoldStore', () => {
  beforeEach(() => useUpdateHoldStore.setState({ holds: 0 }))

  it('counts every open hold', () => {
    const { hold } = useUpdateHoldStore.getState()
    hold()
    hold()
    expect(useUpdateHoldStore.getState().holds).toBe(2)
  })

  it('releases holds one at a time and never goes below zero', () => {
    const { hold, release } = useUpdateHoldStore.getState()
    hold()
    release()
    release()
    expect(useUpdateHoldStore.getState().holds).toBe(0)
  })
})
