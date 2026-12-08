import { beforeEach, describe, expect, it } from 'vitest'
import { useSettingsStore } from './useSettingsStore'
import { getProgramOptions } from '../utils/getProgram'

describe('PT mode', () => {
  beforeEach(() =>
    useSettingsStore.setState({
      ptMode: false,
      programBeforePt: null,
      selectedProgram: 'margherita',
      currentWeek: 3,
      customProgram: null,
    }),
  )

  it('switches to the coach\'s program and back to the previous one', () => {
    const { setPtMode } = useSettingsStore.getState()
    setPtMode(true)
    expect(useSettingsStore.getState()).toMatchObject({
      ptMode: true,
      selectedProgram: 'chiurazzi_ottobre',
      programBeforePt: 'margherita',
      currentWeek: null,
    })
    setPtMode(false)
    expect(useSettingsStore.getState()).toMatchObject({
      ptMode: false,
      selectedProgram: 'margherita',
      programBeforePt: null,
    })
  })

  it('goes back to the default program when the previous one was a removed custom one', () => {
    useSettingsStore.setState({ selectedProgram: 'custom' })
    useSettingsStore.getState().setPtMode(true)
    useSettingsStore.getState().setPtMode(false)
    expect(useSettingsStore.getState().selectedProgram).toBe('lead_autumn_2026')
  })

  it('offers only the coach\'s programs in PT mode, and none of them otherwise', () => {
    expect(getProgramOptions(true).map((o) => o.id)).toEqual(['chiurazzi_ottobre'])
    expect(getProgramOptions(false).map((o) => o.id)).not.toContain('chiurazzi_ottobre')
  })
})
