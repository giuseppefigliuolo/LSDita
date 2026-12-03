import type { AscentType, Climb, ClimbStyle } from '../types'

export const FRENCH_GRADES = [
  '4', '4+', '5a', '5a+', '5b', '5b+', '5c', '5c+',
  '6a', '6a+', '6b', '6b+', '6c', '6c+',
  '7a', '7a+', '7b', '7b+', '7c', '7c+',
  '8a', '8a+', '8b', '8b+', '8c', '8c+',
  '9a', '9a+', '9b', '9b+', '9c',
] as const

export const FONT_GRADES = [
  '4', '5', '5+',
  '6A', '6A+', '6B', '6B+', '6C', '6C+',
  '7A', '7A+', '7B', '7B+', '7C', '7C+',
  '8A', '8A+', '8B', '8B+', '8C', '8C+',
  '9A',
] as const

export type GradeScale = 'route' | 'boulder'

/** Boulders use the Fontainebleau scale, every other style the French one */
export function gradeScale(style: ClimbStyle): GradeScale {
  return style === 'boulder' ? 'boulder' : 'route'
}

export function gradeOptions(style: ClimbStyle): readonly string[] {
  return gradeScale(style) === 'boulder' ? FONT_GRADES : FRENCH_GRADES
}

/**
 * Reads any boulder grade as Font. Boulders logged before Font existed in the
 * app carry lowercase French grades ("6b" → "6B", "5c+" → "5+", "4+" → "4").
 */
export function toFontGrade(grade: string): string {
  // Restored backups are only loosely checked, so don't trust the type here
  const g = String(grade ?? '').trim().toUpperCase()
  const legacy = /^([45])[ABC]?(\+?)$/.exec(g)
  if (legacy) return legacy[1] === '4' ? '4' : `5${legacy[2]}`
  return g
}

/** Grade as shown for a climb of the given style */
export function displayGrade(grade: string, style: ClimbStyle): string {
  return gradeScale(style) === 'boulder' ? toFontGrade(grade) : grade
}

/** Position of the grade on its style's scale, -1 when unknown */
export function gradeIndex(grade: string, style: ClimbStyle = 'sport'): number {
  return gradeOptions(style).indexOf(displayGrade(grade, style))
}

/** Grade to keep in the form when the style changes scale */
export function gradeForStyle(grade: string, style: ClimbStyle): string {
  if (gradeIndex(grade, style) >= 0) return displayGrade(grade, style)
  if (gradeScale(style) === 'route') {
    const lower = grade.toLowerCase()
    if (gradeIndex(lower, style) >= 0) return lower
    return '6a'
  }
  return '6A'
}

const SENT: ReadonlySet<AscentType> = new Set(['onsight', 'flash', 'redpoint'])

/** Hardest sent grade (projects excluded) on one scale, as displayed */
export function maxGrade(climbs: Climb[], scale: GradeScale): string | null {
  let best = -1
  let bestGrade: string | null = null
  for (const c of climbs) {
    if (!SENT.has(c.ascentType) || gradeScale(c.style) !== scale) continue
    const i = gradeIndex(c.grade, c.style)
    if (i > best) {
      best = i
      bestGrade = displayGrade(c.grade, c.style)
    }
  }
  return bestGrade
}

/** Short tag for stat labels ("MAX VIE") */
export const SCALE_TAG: Record<GradeScale, string> = { route: 'VIE', boulder: 'BLOC' }
/** Plural noun for sentences ("massimo vie", "per i blocchi") */
export const SCALE_NAME: Record<GradeScale, string> = { route: 'vie', boulder: 'blocchi' }

/** A style on the given scale, for the helpers that take a style */
const SCALE_STYLE: Record<GradeScale, ClimbStyle> = { route: 'sport', boulder: 'boulder' }

export interface NewMax {
  scale: GradeScale
  /** New hardest send, as displayed */
  grade: string
  /** Hardest send before this save */
  previous: string
}

/**
 * Whether saving `saved` (new, or an edit of a climb in `before`) beats the
 * hardest send on its scale. Only a climb that just became a send counts:
 * a new send, or a project turned into a send. The first send on a scale has
 * nothing to beat, and matching the max is not beating it.
 */
export function newMaxAfterSave(before: Climb[], saved: Climb): NewMax | null {
  if (!SENT.has(saved.ascentType)) return null
  const old = before.find((c) => c.id === saved.id)
  if (old && SENT.has(old.ascentType)) return null

  const scale = gradeScale(saved.style)
  const previous = maxGrade(before, scale)
  if (previous === null) return null
  const after = old
    ? before.map((c) => (c.id === saved.id ? saved : c))
    : [...before, saved]
  const grade = maxGrade(after, scale)
  if (grade === null) return null

  const style = SCALE_STYLE[scale]
  if (gradeIndex(grade, style) <= gradeIndex(previous, style)) return null
  return { scale, grade, previous }
}

/** Scale of the most recent send (latest date, then latest logged), null with no sends */
export function latestSendScale(climbs: Climb[]): GradeScale | null {
  let latest: Climb | null = null
  for (const c of climbs) {
    if (!SENT.has(c.ascentType)) continue
    if (!latest || c.date >= latest.date) latest = c
  }
  return latest ? gradeScale(latest.style) : null
}

export interface GradeTone {
  bg: string
  text: string
}

const UNKNOWN_TONE: GradeTone = { bg: '#EDE0B2', text: '#3A1248' }

/** Colour bands, easiest first; each names its hardest grade on both scales */
const TONE_BANDS: { route: string; boulder: string; tone: GradeTone }[] = [
  { route: '5c+', boulder: '5+', tone: { bg: '#5A9A1E', text: '#FFFBF0' } },
  { route: '6a+', boulder: '6A+', tone: { bg: '#E8B820', text: '#2D0E4A' } },
  { route: '6b+', boulder: '6B+', tone: { bg: '#D4541A', text: '#FFFBF0' } },
  { route: '6c+', boulder: '6C+', tone: { bg: '#E84830', text: '#FFFBF0' } },
  { route: '7b+', boulder: '7B+', tone: { bg: '#7B3A9E', text: '#FFFBF0' } },
]
const TOP_TONE: GradeTone = { bg: '#3A1248', text: '#FFFBF0' }

export function gradeTone(grade: string, style: ClimbStyle = 'sport'): GradeTone {
  const i = gradeIndex(grade, style)
  if (i < 0) return UNKNOWN_TONE
  const scale = gradeScale(style)
  for (const band of TONE_BANDS) {
    if (i <= gradeIndex(band[scale], style)) return band.tone
  }
  return TOP_TONE
}

export const STYLE_LABELS: Record<ClimbStyle, string> = {
  boulder: 'Boulder',
  sport: 'Sport',
  multipitch: 'Multi',
  trad: 'Trad',
  gym: 'Palestra',
}

export const STYLE_OPTIONS: { value: ClimbStyle; label: string }[] = [
  { value: 'boulder', label: 'Boulder' },
  { value: 'sport', label: 'Sport' },
  { value: 'multipitch', label: 'Multipitch' },
  { value: 'trad', label: 'Trad' },
  { value: 'gym', label: 'Palestra' },
]

export const ASCENT_LABELS: Record<AscentType, string> = {
  onsight: 'A vista',
  flash: 'Flash',
  redpoint: 'Lavorato',
  project: 'Progetto',
}

export const ASCENT_OPTIONS: { value: AscentType; label: string }[] = [
  { value: 'onsight', label: 'A vista' },
  { value: 'flash', label: 'Flash' },
  { value: 'redpoint', label: 'Lavorato' },
  { value: 'project', label: 'Progetto' },
]

export interface AscentTone {
  bg: string
  text: string
  border: string
}

export const ASCENT_TONES: Record<AscentType, AscentTone> = {
  onsight:  { bg: '#EAF3DB', text: '#3F6E15', border: '#5A9A1E' },
  flash:    { bg: '#FBF0CC', text: '#8A6D10', border: '#E8B820' },
  redpoint: { bg: '#FDEEE4', text: '#A63E10', border: '#D4541A' },
  project:  { bg: '#F2EAF8', text: '#5A2878', border: '#7B3A9E' },
}

export function formatAscent(type: AscentType, attempts?: number): string {
  if ((type === 'redpoint' || type === 'project') && attempts && attempts > 0) {
    return `${ASCENT_LABELS[type]} ${attempts}T`
  }
  return ASCENT_LABELS[type]
}
