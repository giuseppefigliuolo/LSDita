import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AppSettings,
  ProgramId,
  TrainingDay,
  TrainingProgram,
} from '../types'

/** The coach's programs, offered (and only them) in PT mode */
export const PT_PROGRAMS: ProgramId[] = ['chiurazzi_ottobre']

/** Program PT mode starts from */
const PT_DEFAULT_PROGRAM: ProgramId = 'chiurazzi_ottobre'
const DEFAULT_PROGRAM: ProgramId = 'lead_autumn_2026'

export function isPtProgram(id: ProgramId): boolean {
  return PT_PROGRAMS.includes(id)
}

export function dayOverrideKey(
  programId: ProgramId,
  weekNumber: number,
  dayOfWeek: string
): string {
  return `${programId}:${weekNumber}:${dayOfWeek}`
}

interface SettingsStore extends AppSettings {
  toggleSound: () => void
  toggleVoice: () => void
  toggleMuted: () => void
  toggleVibration: () => void
  setVolume: (volume: number) => void
  setSelectedProgram: (program: ProgramId) => void
  setCountdownDuration: (duration: number) => void
  setCurrentWeek: (week: number | null) => void
  setCustomProgram: (program: TrainingProgram | null) => void
  setDayOverride: (
    programId: ProgramId,
    weekNumber: number,
    dayOfWeek: string,
    day: TrainingDay
  ) => void
  clearDayOverride: (
    programId: ProgramId,
    weekNumber: number,
    dayOfWeek: string
  ) => void
  markBackupDone: () => void
  /** Turns PT mode on (switching to the coach's program) or off (back to the previous one) */
  setPtMode: (on: boolean) => void
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      soundEnabled: true,
      voiceEnabled: true,
      muted: false,
      vibrationEnabled: true,
      volume: 0.8,
      selectedProgram: DEFAULT_PROGRAM,
      countdownDuration: 3,
      currentWeek: null,
      customProgram: null,
      dayOverrides: {},
      lastBackupAt: null,
      ptMode: false,
      programBeforePt: null,

      toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
      toggleVoice: () => set((s) => ({ voiceEnabled: !s.voiceEnabled })),
      toggleMuted: () => set((s) => ({ muted: !s.muted })),
      toggleVibration: () =>
        set((s) => ({ vibrationEnabled: !s.vibrationEnabled })),
      setVolume: (volume) => set({ volume }),
      setSelectedProgram: (program) => set({ selectedProgram: program }),
      setCountdownDuration: (duration) => set({ countdownDuration: duration }),
      setCurrentWeek: (week) => set({ currentWeek: week }),
      setCustomProgram: (program) =>
        set((s) => ({
          customProgram: program,
          selectedProgram:
            program == null && s.selectedProgram === 'custom'
              ? s.ptMode
                ? PT_DEFAULT_PROGRAM
                : DEFAULT_PROGRAM
              : s.selectedProgram
        })),
      setDayOverride: (programId, weekNumber, dayOfWeek, day) =>
        set((s) => ({
          dayOverrides: {
            ...s.dayOverrides,
            [dayOverrideKey(programId, weekNumber, dayOfWeek)]: day
          }
        })),
      clearDayOverride: (programId, weekNumber, dayOfWeek) =>
        set((s) => {
          const next = { ...s.dayOverrides }
          delete next[dayOverrideKey(programId, weekNumber, dayOfWeek)]
          return { dayOverrides: next }
        }),
      markBackupDone: () => set({ lastBackupAt: new Date().toISOString() }),
      setPtMode: (on) =>
        set((s) => {
          if (on === s.ptMode) return s
          if (on) {
            return {
              ptMode: true,
              programBeforePt: s.selectedProgram,
              selectedProgram: isPtProgram(s.selectedProgram)
                ? s.selectedProgram
                : PT_DEFAULT_PROGRAM,
              currentWeek: null
            }
          }
          const back = s.programBeforePt
          return {
            ptMode: false,
            programBeforePt: null,
            selectedProgram:
              back && !isPtProgram(back) && (back !== 'custom' || s.customProgram)
                ? back
                : DEFAULT_PROGRAM,
            currentWeek: null
          }
        })
    }),
    {
      name: 'LSDita-settings'
    }
  )
)
