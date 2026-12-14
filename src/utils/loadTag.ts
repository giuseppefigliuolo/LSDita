import type { Exercise, ResolvedLoad } from '../types'
import { formatLoadKg, roundToHalf } from './benchmarks'

/**
 * offload: lighter than bodyweight, take kilos off with the pulley.
 * ballast: heavier, add kilos. bodyweight: neither. missing: no CR yet.
 * free: a free-text weight written in the program ("8 kg", "zaino +5 kg").
 */
export type LoadTagKind = 'offload' | 'ballast' | 'bodyweight' | 'missing' | 'free'

/** What the load tag shows, already worded */
export interface LoadTag {
  kind: LoadTagKind
  /** Small label on top: "Togli", "Zavorra", "Peso corporeo", "Manca il CR"… */
  label: string
  /** The big value: "26,5 kg", "+3 kg", "70% CR", "manubrio 12 kg" */
  value: string
  /** Small print underneath, in parts joined by " · ": ["41,5 kg tot", "70% CR"] */
  detail?: string[]
  /** The whole tag as one sentence, for screen readers */
  spoken: string
}

/** Free-text weights that mean "no weight": nothing to show */
const NO_WEIGHT = new Set(['corpo libero'])

/** Words a ResolvedLoad as a load tag (same semantics as describeOffload) */
export function describeLoadTag(r: ResolvedLoad): LoadTag {
  if (r.total == null || r.offload == null) {
    return {
      kind: 'missing',
      label: 'Manca il CR',
      value: `${r.percent}% CR`,
      detail: ['Inserisci il CR nei Test'],
      spoken: `Carico al ${r.percent}% del CR: manca il CR, inseriscilo nei Test`,
    }
  }
  if (r.adjust) {
    const card = formatLoadKg(r.total - r.adjust)
    return offloadTag(
      r.offload,
      [`${formatLoadKg(r.total)} kg tot`, `scheda ${card}`],
      `${formatLoadKg(r.total)} chili in tutto, la scheda ne dice ${card}`,
    )
  }
  return offloadTag(
    r.offload,
    [`${formatLoadKg(r.total)} kg tot`, `${r.percent}% CR`],
    `${formatLoadKg(r.total)} chili in tutto, ${r.percent}% del CR`,
  )
}

/** A total load on the hangboard against the bodyweight, e.g. the one tried in a guided CR test */
export function describeTotalLoad(total: number, bodyweight: number): LoadTag {
  const percent = Math.round((total / bodyweight) * 100)
  return offloadTag(
    roundToHalf(bodyweight - total),
    [`${formatLoadKg(total)} kg tot`, `${percent}% del peso`],
    `${formatLoadKg(total)} chili in tutto, ${percent}% del peso`,
  )
}

function offloadTag(offload: number, detail: string[], spokenDetail: string): LoadTag {
  if (offload > 0) {
    const kg = formatLoadKg(offload)
    return { kind: 'offload', label: 'Togli', value: `${kg} kg`, detail, spoken: `Togli ${kg} chili. ${spokenDetail}` }
  }
  if (offload < 0) {
    const kg = formatLoadKg(-offload)
    return { kind: 'ballast', label: 'Zavorra', value: `+${kg} kg`, detail, spoken: `Zavorra più ${kg} chili. ${spokenDetail}` }
  }
  return {
    kind: 'bodyweight',
    label: 'Peso corporeo',
    value: '±0 kg',
    detail,
    spoken: `Peso corporeo, niente da togliere o aggiungere. ${spokenDetail}`,
  }
}

/**
 * The load tag of an exercise: its CR load when it has one, else its
 * free-text weight, else null (no weight, or "corpo libero").
 */
export function getLoadTag(exercise: Pick<Exercise, 'load' | 'resolvedLoad' | 'weight'>): LoadTag | null {
  if (exercise.load && exercise.resolvedLoad) return describeLoadTag(exercise.resolvedLoad)
  const weight = exercise.weight?.trim()
  if (!weight || NO_WEIGHT.has(weight.toLowerCase())) return null
  return { kind: 'free', label: 'Peso', value: weight, spoken: `Peso: ${weight}` }
}
