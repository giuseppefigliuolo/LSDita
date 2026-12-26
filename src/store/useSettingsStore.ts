import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AppSettings,
  ProgramId,
  RestClock,
  TimerConfig,
  TimerPreset,
  TrainingDay,
  TrainingProgram,
} from '../types'
import { DEFAULT_BAR_KG, DEFAULT_PLATES } from '../utils/plates'
import { DEFAULT_REST_CLOCK } from '../utils/restClock'

/** The gym cards, offered (and only them) in PT mode */
export const PT_PROGRAMS: ProgramId[] = ['chiurazzi_ottobre', 'salvatore_ipertrofia']

/**
 * Cards written for one person: only the accounts they are assigned to see
 * them, never "every program" of who has no account or no assignment
 * (see utils/programAccess)
 */
export const PERSONAL_PROGRAMS: ProgramId[] = ['salvatore_ipertrofia']

/** Program PT mode starts from */
export const PT_DEFAULT_PROGRAM: ProgramId = 'chiurazzi_ottobre'

/** Selected on a first install, and again when the uploaded program is removed */
export const DEFAULT_PROGRAM: ProgramId = 'lead_autumn_2026'

/** Longest "Preparati!" countdown Impostazioni offers, in seconds */
export const MAX_COUNTDOWN_SECONDS = 10

export function isPersonalProgram(id: ProgramId): boolean {
  return PERSONAL_PROGRAMS.includes(id)
}

export function isPtProgram(id: ProgramId): boolean {
  return PT_PROGRAMS.includes(id)
}

/**
 * The program turning PT mode on or off selects: the coach's default (or the
 * PT program already in use) when on, the one used before when off.
 */
export function ptModeProgram(
  s: Pick<AppSettings, 'selectedProgram' | 'programBeforePt'> & { hasCustom: boolean },
  on: boolean
): ProgramId {
  if (on) return isPtProgram(s.selectedProgram) ? s.selectedProgram : PT_DEFAULT_PROGRAM
  const back = s.programBeforePt
  return back && !isPtProgram(back) && (back !== 'custom' || s.hasCustom)
    ? back
    : DEFAULT_PROGRAM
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
  setRestClock: (mode: RestClock) => void
  toggleLoadAdvice: () => void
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
  setTimerConfig: (patch: Partial<TimerConfig>) => void
  /** Adds the preset unless one with its name is already saved */
  saveTimerPreset: (preset: TimerPreset) => void
  deleteTimerPreset: (name: string) => void
  setBarKg: (kg: number) => void
  /** Adds the plate size to the gym's plates, or takes it away */
  togglePlate: (kg: number) => void
  /** The step "Il carico di oggi" moves the grip's load by */
  setHangStep: (grip: string, kg: number) => void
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
      weekBeforePt: null,
      timerConfig: { reps: 8, workTime: 7, restTime: 3 },
      timerPresets: [],
      barKg: DEFAULT_BAR_KG,
      plates: DEFAULT_PLATES,
      hangSteps: {},
      restClock: DEFAULT_REST_CLOCK,
      loadAdvice: true,

      toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
      toggleVoice: () => set((s) => ({ voiceEnabled: !s.voiceEnabled })),
      toggleMuted: () => set((s) => ({ muted: !s.muted })),
      toggleVibration: () =>
        set((s) => ({ vibrationEnabled: !s.vibrationEnabled })),
      setVolume: (volume) => set({ volume }),
      setSelectedProgram: (program) => set({ selectedProgram: program }),
      setCountdownDuration: (duration) => set({ countdownDuration: duration }),
      setRestClock: (mode) => set({ restClock: mode }),
      toggleLoadAdvice: () => set((s) => ({ loadAdvice: !s.loadAdvice })),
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
          return {
            ptMode: on,
            programBeforePt: on ? s.selectedProgram : null,
            selectedProgram: ptModeProgram({ ...s, hasCustom: s.customProgram != null }, on),
            // The gym goes by its start date; the climbing week picked by
            // hand waits for PT mode to go off
            currentWeek: on ? null : (s.weekBeforePt ?? null),
            weekBeforePt: on ? s.currentWeek : null
          }
        }),
      setTimerConfig: (patch) =>
        set((s) => ({ timerConfig: { ...s.timerConfig, ...patch } })),
      saveTimerPreset: (preset) =>
        set((s) =>
          s.timerPresets.some((p) => p.name === preset.name)
            ? s
            : { timerPresets: [...s.timerPresets, preset] }
        ),
      deleteTimerPreset: (name) =>
        set((s) => ({ timerPresets: s.timerPresets.filter((p) => p.name !== name) })),
      setBarKg: (kg) => set({ barKg: kg }),
      togglePlate: (kg) =>
        set((s) => ({
          plates: s.plates.includes(kg)
            ? s.plates.filter((p) => p !== kg)
            : [...s.plates, kg].sort((a, b) => b - a)
        })),
      setHangStep: (grip, kg) =>
        set((s) => ({ hangSteps: { ...s.hangSteps, [grip]: kg } }))
    }),
    {
      name: 'LSDita-settings'
    }
  )
)
