import type { AscentType, Climb, ClimbStyle } from '../types'
import { cragKey } from './crags'
import { FRENCH_GRADES, frenchGrade, gradeIndex } from './climbGrades'

/**
 * The grade pyramid: to make a grade yours you first build a base under it,
 * each step down twice as wide: 1 at the goal, 2 one grade below, 4 two
 * below, 8 three below ("+" counts as a grade: for 6c, 2 × 6b+, 4 × 6b,
 * 8 × 6a+). Each step counts the sends at its own grade.
 */
export const PYRAMID_SHAPE = [1, 2, 4, 8] as const

/** Routes and boulders aren't the same scale even when the grade is written the same */
export type PyramidKind = 'crag' | 'boulder' | 'gym'

export const PYRAMID_KINDS: { kind: PyramidKind; label: string; styles: ClimbStyle[] }[] = [
  { kind: 'crag', label: 'Falesia', styles: ['sport', 'multipitch', 'trad'] },
  { kind: 'boulder', label: 'Boulder', styles: ['boulder'] },
  { kind: 'gym', label: 'Palestra', styles: ['gym'] },
]

/** sends: every send (a vista, flash, lavorato); onsight: first go only (a vista, flash) */
export type PyramidMode = 'sends' | 'onsight'

export const PYRAMID_MODES: { mode: PyramidMode; label: string; short: string }[] = [
  { mode: 'sends', label: 'Tutte le chiuse', short: 'Chiuse' },
  { mode: 'onsight', label: 'A vista e flash', short: 'A vista e flash' },
]

export type SendType = Exclude<AscentType, 'project'>

/** Hardest style first: a route sent twice counts once, the better way */
export const SEND_TYPES: SendType[] = ['onsight', 'flash', 'redpoint']

const MODE_TYPES: Record<PyramidMode, ReadonlySet<AscentType>> = {
  sends: new Set(SEND_TYPES),
  onsight: new Set<AscentType>(['onsight', 'flash']),
}

export interface PyramidRow {
  grade: string
  need: number
  /** Sends at this grade, by how */
  sends: Record<SendType, number>
  have: number
  missing: number
}

export interface Pyramid {
  kind: PyramidKind
  mode: PyramidMode
  goal: string
  /** The goal is the grade after the best send (not one picked by hand) */
  auto: boolean
  /** Hardest send of this kind, counted this way */
  best: string | null
  /** Goal first, the base last */
  rows: PyramidRow[]
  /** Every step under the goal is full */
  ready: boolean
  /** The goal itself is sent */
  done: boolean
}

/** Lowest goal with a full pyramid under it */
const MIN_GOAL = PYRAMID_SHAPE.length - 1

/** The kinds that have at least one send, in their order */
export function pyramidKinds(climbs: Climb[]): PyramidKind[] {
  return PYRAMID_KINDS.filter((k) => climbs.some((c) => k.styles.includes(c.style) && MODE_TYPES.sends.has(c.ascentType)))
    .map((k) => k.kind)
}

/**
 * The sends of a kind counted this way, each route once (same name, crag and
 * grade), kept at its best ascent; grades off the scale are left out.
 */
export function pyramidSends(climbs: Climb[], kind: PyramidKind, mode: PyramidMode): Climb[] {
  const styles = PYRAMID_KINDS.find((k) => k.kind === kind)!.styles
  const byRoute = new Map<string, Climb>()
  for (const c of climbs) {
    if (!styles.includes(c.style) || !MODE_TYPES[mode].has(c.ascentType) || gradeIndex(c.grade) < 0) continue
    const name = String(c.name ?? '').trim().toLocaleLowerCase('it')
    const key = name ? `${name}|${cragKey(c.location)}|${frenchGrade(c.grade)}` : `#${c.id}`
    const seen = byRoute.get(key)
    if (!seen || sendRank(c.ascentType) < sendRank(seen.ascentType)) byRoute.set(key, c)
  }
  return [...byRoute.values()]
}

function sendRank(type: AscentType): number {
  const i = SEND_TYPES.indexOf(type as SendType)
  return i < 0 ? SEND_TYPES.length : i
}

function hardest(climbs: Climb[]): number {
  return climbs.reduce((best, c) => Math.max(best, gradeIndex(c.grade)), -1)
}

/** A goal on the scale with room for the whole pyramid under it */
export function clampGoal(index: number): number {
  return Math.min(FRENCH_GRADES.length - 1, Math.max(MIN_GOAL, index))
}

/**
 * The pyramid of a kind, counted one way, towards `goal` or, without one,
 * towards the grade after the best send. With no send counted that way (no
 * a vista yet) the goal is the hardest send of the kind: a vista what you've
 * already sent. Null when the kind has no send at all.
 */
export function buildPyramid(climbs: Climb[], kind: PyramidKind, mode: PyramidMode, goal?: string | null): Pyramid | null {
  const sends = pyramidSends(climbs, kind, mode)
  const bestIndex = hardest(sends)
  const fallback = bestIndex >= 0 ? bestIndex + 1 : hardest(pyramidSends(climbs, kind, 'sends'))
  if (fallback < 0) return null
  const picked = goal != null ? gradeIndex(goal) : -1
  const goalIndex = clampGoal(picked >= 0 ? picked : fallback)

  const rows: PyramidRow[] = PYRAMID_SHAPE.map((need, step) => {
    const grade = FRENCH_GRADES[goalIndex - step]
    const at = sends.filter((c) => frenchGrade(c.grade) === grade)
    const counts = Object.fromEntries(SEND_TYPES.map((t) => [t, at.filter((c) => c.ascentType === t).length])) as Record<
      SendType,
      number
    >
    return { grade, need, sends: counts, have: at.length, missing: Math.max(0, need - at.length) }
  })

  return {
    kind,
    mode,
    goal: FRENCH_GRADES[goalIndex],
    auto: goalIndex === clampGoal(fallback),
    best: bestIndex >= 0 ? FRENCH_GRADES[bestIndex] : null,
    rows,
    ready: rows.slice(1).every((r) => r.missing === 0),
    done: rows[0].have > 0,
  }
}

/** Most squares a step draws: its sends, then the ones still to do */
export const MAX_BLOCKS = PYRAMID_SHAPE[PYRAMID_SHAPE.length - 1]

/**
 * The squares of a step: one per send, a vista first, then an empty one per
 * send still missing. Past MAX_BLOCKS the last square becomes "+N".
 */
export function rowBlocks(row: PyramidRow): { filled: SendType[]; empty: number; extra: number } {
  const filled = SEND_TYPES.flatMap((t) => Array<SendType>(row.sends[t]).fill(t))
  if (filled.length <= MAX_BLOCKS) return { filled, empty: row.missing, extra: 0 }
  return { filled: filled.slice(0, MAX_BLOCKS - 1), empty: 0, extra: filled.length - (MAX_BLOCKS - 1) }
}

/** The goal a step easier or harder, kept on the scale */
export function shiftGoal(goal: string, by: number): string {
  return FRENCH_GRADES[clampGoal(gradeIndex(goal) + by)]
}

export function canShiftGoal(goal: string, by: number): boolean {
  return clampGoal(gradeIndex(goal) + by) !== gradeIndex(goal)
}

function joinIT(parts: string[]): string {
  return parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`
}

/** "il 6c", "l’8a" */
export function gradeWithArticle(grade: string): string {
  return grade.startsWith('8') ? `l’${grade}` : `il ${grade}`
}

/** What the pyramid says: what's missing under the goal, or that it's ready (or done) */
export function pyramidVerdict(p: Pyramid): string {
  const missing = p.rows
    .slice(1)
    .filter((r) => r.missing > 0)
    .map((r) => `${r.missing} × ${r.grade}`)
  if (p.done) {
    return missing.length === 0
      ? `${p.goal} chiuso, con tutta la base sotto: piramide completa.`
      : `${p.goal} chiuso! Per consolidarlo mancano ${joinIT(missing)}.`
  }
  return missing.length === 0
    ? `Base completa: ${gradeWithArticle(p.goal)} è pronto da provare.`
    : `Per ${gradeWithArticle(p.goal)} ti mancano ${joinIT(missing)}.`
}

/** "crag:sends", the key of a goal picked by hand */
export const pyramidGoalKey = (kind: PyramidKind, mode: PyramidMode) => `${kind}:${mode}`
