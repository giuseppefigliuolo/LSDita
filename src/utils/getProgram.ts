import homeProgram from '../data/training-program.json'
import travelProgram from '../data/training-program-travel.json'
import hypertrophyProgram from '../data/training-program-hypertrophy.json'
import girlWorkoutProgram from '../data/training-program-girlfriend.json'
import leadAutumnProgram from '../data/training-program-lead-autumn-2026.json'
import margheritaProgram from '../data/training-program-margherita.json'
import chiurazziOttobreProgram from '../data/training-program-chiurazzi-ottobre.json'
import { dayOverrideKey, isPtProgram, useSettingsStore } from '../store/useSettingsStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { resolveProgramLoads } from './benchmarks'
import type { ProgramId, TrainingDay, TrainingProgram } from '../types'

const builtInPrograms: Record<Exclude<ProgramId, 'custom'>, TrainingProgram> = {
  home: homeProgram as unknown as TrainingProgram,
  travel: travelProgram as unknown as TrainingProgram,
  hypertrophy: hypertrophyProgram as unknown as TrainingProgram,
  girl_workout: girlWorkoutProgram as unknown as TrainingProgram,
  lead_autumn_2026: leadAutumnProgram as unknown as TrainingProgram,
  margherita: margheritaProgram as unknown as TrainingProgram,
  chiurazzi_ottobre: chiurazziOttobreProgram as unknown as TrainingProgram,
}

function getBaseProgram(id: ProgramId): TrainingProgram {
  if (id === 'custom') {
    const custom = useSettingsStore.getState().customProgram
    if (custom) return custom
    return builtInPrograms.home
  }
  return builtInPrograms[id] ?? builtInPrograms.home
}

function withLoads(id: ProgramId, program: TrainingProgram): TrainingProgram {
  const { results, bodyweightKg } = useBenchmarkStore.getState()
  return resolveProgramLoads(id, program, results, bodyweightKg)
}

export function getProgram(id: ProgramId): TrainingProgram {
  const base = getBaseProgram(id)
  const overrides = useSettingsStore.getState().dayOverrides
  if (Object.keys(overrides).length === 0) return withLoads(id, base)

  return withLoads(id, {
    ...base,
    weeks: base.weeks.map((week) => ({
      ...week,
      days: week.days.map((day) => {
        const override = overrides[dayOverrideKey(id, week.weekNumber, day.dayOfWeek)]
        return override ? withSides(override, day) : day
      }),
    })),
  })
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
  const week = base.weeks.find((w) => w.weekNumber === weekNumber)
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
  { id: 'chiurazzi_ottobre', label: 'Scheda Ottobre · 6 settimane', description: 'Sala pesi A/B/C con jumpset e doppia progressione' },
]

/** The programs offered in Impostazioni: the coach's ones in PT mode, the climbing ones otherwise */
export function getProgramOptions(ptMode: boolean) {
  return programOptions.filter((o) => isPtProgram(o.id) === ptMode)
}
