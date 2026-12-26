import { dayOverrideKey, isPtProgram, useSettingsStore } from '../store/useSettingsStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { resolveProgramLoads } from './benchmarks'
import { isBuiltInProgram, loadedProgram, loadProgram, type BuiltInProgramId } from './programLoader'
import { findProgramWeek, isPastEnd } from './programUtils'
import type { ProgramId, TrainingDay, TrainingProgram, TrainingWeek } from '../types'

/**
 * The built-in program `id` reads, or null for the uploaded one. A custom
 * selection without an upload, or an unknown id, reads the 4-week plan.
 */
export function programSource(id: ProgramId, hasCustom: boolean): BuiltInProgramId | null {
  if (id === 'custom' && hasCustom) return null
  return isBuiltInProgram(id) ? id : 'home'
}

/** Loads what getProgram(id) reads; resolves at once when it's there already. */
export async function prepareProgram(id: ProgramId): Promise<void> {
  const source = programSource(id, useSettingsStore.getState().customProgram != null)
  if (source) await loadProgram(source)
}

function getBaseProgram(id: ProgramId): TrainingProgram {
  const custom = useSettingsStore.getState().customProgram
  const source = programSource(id, custom != null)
  if (source == null) return custom!
  const program = loadedProgram(source)
  // ProgramGate renders the app only once the program in use is loaded
  if (!program) throw new Error(`Program "${source}" isn't loaded: await prepareProgram() first`)
  return program
}

function withLoads(id: ProgramId, program: TrainingProgram): TrainingProgram {
  const { results, bodyweightKg } = useBenchmarkStore.getState()
  return resolveProgramLoads(id, program, results, bodyweightKg)
}

export function getProgram(id: ProgramId): TrainingProgram {
  const base = getBaseProgram(id)
  const overrides = useSettingsStore.getState().dayOverrides
  if (Object.keys(overrides).length === 0) return withLoads(id, base)

  const withOverrides = (week: TrainingWeek): TrainingWeek => ({
    ...week,
    days: week.days.map((day) => {
      const override = overrides[dayOverrideKey(id, week.weekNumber, day.dayOfWeek)]
      return override ? withSides(override, day) : day
    }),
  })
  const edited: TrainingProgram = { ...base, weeks: base.weeks.map(withOverrides) }
  // Past the end of an open-ended program, the weeks with an edited day get
  // their own copy of the last week to carry it; the others repeat it as it is
  const editedWeeksPastEnd = base.openEnded
    ? [...new Set(Object.keys(overrides).map((key) => pastEndWeekOf(key, id, base)).filter((n) => n != null))]
    : []
  for (const weekNumber of editedWeeksPastEnd.sort((a, b) => a - b)) {
    const repeated = findProgramWeek(edited, weekNumber)
    if (repeated) edited.weeks = [...edited.weeks, withOverrides(repeated)]
  }
  return withLoads(id, edited)
}

/** The week of an edited day's key (`program:week:day`) when it is past the end of `program`, else null */
function pastEndWeekOf(key: string, id: ProgramId, program: TrainingProgram): number | null {
  const [programId, week] = key.split(':')
  const weekNumber = Number(week)
  return programId === id && Number.isInteger(weekNumber) && isPastEnd(program, weekNumber) ? weekNumber : null
}

/**
 * An edited day is a snapshot saved before exercises had a side: take the
 * side marker from the program's exercise with the same id (the edit form
 * doesn't touch it).
 */
function withSides(edited: TrainingDay, original: TrainingDay): TrainingDay {
  const originals = new Map(original.exercises.map((e) => [e.id, e]))
  return {
    ...edited,
    exercises: edited.exercises.map((e) => {
      const source = originals.get(e.id)
      return e.side === undefined && source?.side
        ? { ...e, side: source.side, limb: source.limb }
        : e
    }),
  }
}

export function getOriginalDay(
  id: ProgramId,
  weekNumber: number,
  dayOfWeek: string
): TrainingDay | null {
  const base = withLoads(id, getBaseProgram(id))
  const week = findProgramWeek(base, weekNumber)
  if (!week) return null
  return week.days.find((d) => d.dayOfWeek === dayOfWeek) ?? null
}

export const programOptions: { id: ProgramId; label: string; description: string }[] = [
  { id: 'home', label: 'Piano 4 Settimane', description: 'Programma completo con tutta l\'attrezzatura' },
  { id: 'travel', label: 'Trasferta 2 Settimane', description: 'Two Stones hangboard + manubrio 8kg' },
  { id: 'hypertrophy', label: 'Ipertrofia 2 Settimane', description: 'Full body senza dita — recupero puleggia A2' },
  { id: 'girl_workout', label: 'Girl Workout 6 Settimane', description: 'Full body + climbing + atletismo (sbarra, anelli, zaino)' },
  { id: 'lead_autumn_2026', label: 'Lead Ott–Dic 2026', description: 'Test + 10 settimane: volo, resistenza su via, forza dita (CR)' },
  { id: 'margherita', label: 'Margherita · 4 settimane', description: 'Forza e boulder, resistenza, tecnica + falesia nel weekend' },
  { id: 'chiurazzi_ottobre', label: 'Scheda Ottobre', description: 'Sala pesi A/B/C con jumpset: 6 settimane di progressione, poi si ripete l\'ultima' },
  { id: 'salvatore_ipertrofia', label: 'Salvatore · Ipertrofia', description: 'Sala pesi, priorità petto: 4 sedute + sabato facoltativo' },
]

/** The programs offered in Impostazioni: the coach's ones in PT mode, the climbing ones otherwise */
export function getProgramOptions(ptMode: boolean) {
  return programOptions.filter((o) => isPtProgram(o.id) === ptMode)
}
