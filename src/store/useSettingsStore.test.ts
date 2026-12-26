import { beforeEach, describe, expect, it, vi } from 'vitest'
import homeProgram from '../data/training-program.json'
import type { TrainingDay, TrainingProgram } from '../types'
import { dayOverrideKey, useSettingsStore } from './useSettingsStore'
import { getProgramOptions } from '../utils/getProgram'

const customProgram = { ...homeProgram, id: 'custom-1', name: 'Mio piano' } as unknown as TrainingProgram
const sampleDay = homeProgram.weeks[0].days[0] as unknown as TrainingDay

describe('dayOverrideKey', () => {
  it('formats program, week and day into a stable key', () => {
    expect(dayOverrideKey('lead_autumn_2026', 3, 'monday')).toBe('lead_autumn_2026:3:monday')
  })
})

describe('useSettingsStore', () => {
  beforeEach(() => {
    useSettingsStore.setState({
      soundEnabled: true,
      voiceEnabled: true,
      muted: false,
      vibrationEnabled: true,
      volume: 0.8,
      selectedProgram: 'lead_autumn_2026',
      countdownDuration: 3,
      currentWeek: null,
      customProgram: null,
      dayOverrides: {},
      lastBackupAt: null,
    })
  })

  it('toggles audio, voice, mute and vibration flags', () => {
    const store = useSettingsStore.getState()
    store.toggleSound()
    store.toggleVoice()
    store.toggleMuted()
    store.toggleVibration()

    expect(useSettingsStore.getState()).toMatchObject({
      soundEnabled: false,
      voiceEnabled: false,
      muted: true,
      vibrationEnabled: false,
    })
  })

  it('updates numeric and selection settings', () => {
    const store = useSettingsStore.getState()
    store.setVolume(0.4)
    store.setSelectedProgram('home')
    store.setCountdownDuration(5)
    store.setCurrentWeek(2)

    expect(useSettingsStore.getState()).toMatchObject({
      volume: 0.4,
      selectedProgram: 'home',
      countdownDuration: 5,
      currentWeek: 2,
    })
  })

  it('falls back to lead_autumn_2026 only when clearing an active custom program', () => {
    const store = useSettingsStore.getState()
    store.setCustomProgram(customProgram)
    store.setSelectedProgram('custom')
    store.setCustomProgram(null)
    expect(useSettingsStore.getState().selectedProgram).toBe('lead_autumn_2026')
    expect(useSettingsStore.getState().customProgram).toBeNull()

    store.setSelectedProgram('travel')
    store.setCustomProgram(customProgram)
    store.setCustomProgram(null)
    expect(useSettingsStore.getState().selectedProgram).toBe('travel')
  })

  it('sets and clears individual dayOverrides without touching siblings', () => {
    const store = useSettingsStore.getState()
    const editedMonday = { ...sampleDay, title: 'Modificata' }
    const editedThursday = { ...sampleDay, dayOfWeek: 'thursday', title: 'Giovedì' }

    store.setDayOverride('home', 1, 'monday', editedMonday)
    store.setDayOverride('home', 1, 'thursday', editedThursday)
    expect(Object.keys(useSettingsStore.getState().dayOverrides)).toEqual(['home:1:monday', 'home:1:thursday'])

    store.clearDayOverride('home', 1, 'monday')
    expect(useSettingsStore.getState().dayOverrides).toEqual({ 'home:1:thursday': editedThursday })
  })

  it('markBackupDone records an ISO timestamp', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T09:15:00.000Z'))
    useSettingsStore.getState().markBackupDone()
    expect(useSettingsStore.getState().lastBackupAt).toBe('2026-12-01T09:15:00.000Z')
    vi.useRealTimers()
  })
})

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

  it('keeps the climbing week picked by hand while in PT mode, and gives it back', () => {
    const { setPtMode } = useSettingsStore.getState()
    setPtMode(true)
    expect(useSettingsStore.getState()).toMatchObject({ currentWeek: null, weekBeforePt: 3 })
    setPtMode(false)
    expect(useSettingsStore.getState()).toMatchObject({ selectedProgram: 'margherita', currentWeek: 3, weekBeforePt: null })
  })

  it('goes back to the default program when the previous one was a removed custom one', () => {
    useSettingsStore.setState({ selectedProgram: 'custom' })
    useSettingsStore.getState().setPtMode(true)
    useSettingsStore.getState().setPtMode(false)
    expect(useSettingsStore.getState().selectedProgram).toBe('lead_autumn_2026')
  })

  it('offers only the gym cards in PT mode, and none of them otherwise', () => {
    expect(getProgramOptions(true).map((o) => o.id)).toEqual(['chiurazzi_ottobre', 'salvatore_ipertrofia'])
    expect(getProgramOptions(false).map((o) => o.id)).not.toContain('chiurazzi_ottobre')
  })
})
