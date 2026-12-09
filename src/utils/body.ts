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

/** A typed measure ("82,5", "82.5", "") as a number, or undefined when empty or not sensible */
export function parseMeasure(raw: string): number | undefined {
  const n = Number(raw.trim().replace(',', '.'))
  if (raw.trim() === '' || !Number.isFinite(n) || n <= 0 || n >= 500) return undefined
  return Math.round(n * 10) / 10
}
