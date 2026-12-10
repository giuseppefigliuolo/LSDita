import type { BodyEntry } from '../types'

export type BodyField = 'weightKg' | 'braccio' | 'petto' | 'vita' | 'fianchi' | 'coscia'

/** The measures of "Corpo", in the order they are shown */
export const BODY_MEASURES: { field: BodyField; label: string; unit: 'kg' | 'cm' }[] = [
  { field: 'weightKg', label: 'Peso', unit: 'kg' },
  { field: 'braccio', label: 'Braccio', unit: 'cm' },
  { field: 'petto', label: 'Petto', unit: 'cm' },
  { field: 'vita', label: 'Vita', unit: 'cm' },
  { field: 'fianchi', label: 'Fianchi', unit: 'cm' },
  { field: 'coscia', label: 'Coscia', unit: 'cm' },
]

export interface BodySeries {
  /** Oldest first, one point per entry that has the measure */
  points: { date: string; value: number }[]
  latest: number | null
  /** Latest minus the one before it; null with fewer than two */
  change: number | null
}

export function bodySeries(entries: readonly BodyEntry[], field: BodyField): BodySeries {
  const points = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((e) => (typeof e[field] === 'number' ? [{ date: e.date, value: e[field] as number }] : []))
  const latest = points.at(-1)?.value ?? null
  const before = points.at(-2)?.value
  return {
    points,
    latest,
    change: latest != null && before != null ? Math.round((latest - before) * 10) / 10 : null,
  }
}

/**
 * A typed measure ("82,5", "82.5", "78,5 kg") as a number to one decimal, or
 * undefined when empty or not sensible (none, 0 once rounded, 500 and over)
 */
export function parseMeasure(raw: string): number | undefined {
  const number = raw.trim().replace(',', '.').match(/^-?\d+(?:\.\d+)?/)
  if (!number) return undefined
  const n = Math.round(Number(number[0]) * 10) / 10
  if (!Number.isFinite(n) || n <= 0 || n >= 500) return undefined
  return n
}
