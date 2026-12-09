/** Olympic bar */
export const DEFAULT_BAR_KG = 20
/** Plates of a common gym, heaviest first */
export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
/** Plate sizes Impostazioni offers to tick */
export const PLATE_CHOICES = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5]
/** Bars Impostazioni offers (20 olympic, 15 women's, 10 EZ or short) */
export const BAR_CHOICES = [10, 15, 20, 25]

/** Plate maths in quarter kilos, so 1.25 and 2.5 are whole numbers */
const UNIT = 4

export interface PlateLoad {
  /** Plates on each side, heaviest first */
  perSide: number[]
  /** What the bar weighs loaded with them */
  loadedKg: number
  /** Kilos short of the target the plates can't make (0 when exact) */
  missingKg: number
}

/**
 * The plates to put on each side of the bar for `totalKg`: as close as the
 * available sizes allow without going over, then with the fewest plates.
 * Each size can be used any number of times. Below the bar's weight: no plates.
 */
export function platesPerSide(totalKg: number, barKg: number, available: number[]): PlateLoad {
  const sizes = [...new Set(available.map((p) => Math.round(p * UNIT)).filter((p) => p > 0))].sort((a, b) => b - a)
  const target = Math.floor(Math.max(0, ((totalKg - barKg) / 2) * UNIT) + 1e-9)
  // fewest[n] = plates needed to make exactly n units (Infinity when it can't)
  const fewest = new Array<number>(target + 1).fill(Infinity)
  const pick = new Array<number>(target + 1).fill(0)
  fewest[0] = 0
  for (let n = 1; n <= target; n++) {
    for (const size of sizes) {
      if (size <= n && fewest[n - size] + 1 < fewest[n]) {
        fewest[n] = fewest[n - size] + 1
        pick[n] = size
      }
    }
  }
  let reach = target
  while (reach > 0 && fewest[reach] === Infinity) reach--
  const perSide: number[] = []
  for (let n = reach; n > 0; n -= pick[n]) perSide.push(pick[n] / UNIT)
  perSide.sort((a, b) => b - a)
  const loadedKg = Math.max(barKg, barKg + (2 * reach) / UNIT)
  return { perSide, loadedKg, missingKg: Math.max(0, round2(totalKg - loadedKg)) }
}

/** "82,5": kilos with the Italian comma and up to two decimals (1,25 stays 1,25) */
export function kgText(kg: number): string {
  return String(Math.round(kg * 100) / 100).replace('.', ',')
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** "2 × 25 · 10 · 2,5": the plates of one side, equal ones counted */
export function formatPlates(perSide: number[]): string {
  if (perSide.length === 0) return 'nessun disco'
  const counts = new Map<number, number>()
  for (const p of perSide) counts.set(p, (counts.get(p) ?? 0) + 1)
  return [...counts.entries()]
    .map(([kg, n]) => `${n > 1 ? `${n} × ` : ''}${String(kg).replace('.', ',')}`)
    .join(' · ')
}
