import type { AscentType, Climb, ClimbStyle } from '../types'
import { COLOR } from '../styles/tokens'
import { TONES } from '../styles/tones'

export const FRENCH_GRADES = [
  '4', '4+', '5a', '5a+', '5b', '5b+', '5c', '5c+',
  '6a', '6a+', '6b', '6b+', '6c', '6c+',
  '7a', '7a+', '7b', '7b+', '7c', '7c+',
  '8a', '8a+', '8b', '8b+', '8c', '8c+',
  '9a', '9a+', '9b', '9b+', '9c',
] as const

/**
 * A grade on the French scale. Boulders logged between v1.9.0 and v1.9.2
 * carry Font grades: the letter is lowercased ("6B+" → "6b+") and the Font
 * grades below 6A, which have no letter, read as the easiest of their number
 * ("5" → "5a", "5+" → "5a+"). Stored data is never rewritten.
 */
export function frenchGrade(grade: string): string {
  // Restored backups are only loosely checked, so don't trust the type here
  const g = String(grade ?? '').trim()
  const font = /^([5-9])(\+?)$/.exec(g)
  if (font) return `${font[1]}a${font[2]}`
  return /^[4-9][ABC]\+?$/.test(g) ? g.toLowerCase() : g
}

/** Position of the grade on the French scale, -1 when unknown */
export function gradeIndex(grade: string): number {
  return FRENCH_GRADES.indexOf(frenchGrade(grade) as (typeof FRENCH_GRADES)[number])
}

const SENT: ReadonlySet<AscentType> = new Set(['onsight', 'flash', 'redpoint'])

/** Hardest sent grade (projects excluded), routes and boulders together */
export function maxGrade(climbs: Climb[]): string | null {
  let best = -1
  let bestGrade: string | null = null
  for (const c of climbs) {
    if (!SENT.has(c.ascentType)) continue
    const i = gradeIndex(c.grade)
    if (i > best) {
      best = i
      bestGrade = FRENCH_GRADES[i]
    }
  }
  return bestGrade
}

export interface NewMax {
  /** New hardest send */
  grade: string
  /** Hardest send before this save */
  previous: string
}

/**
 * Whether saving `saved` (new, or an edit of a climb in `before`) beats the
 * hardest send. Only a climb that just became a send counts: a new send, or a
 * project turned into a send. The first send has nothing to beat, and
 * matching the max is not beating it.
 */
export function newMaxAfterSave(before: Climb[], saved: Climb): NewMax | null {
  if (!SENT.has(saved.ascentType)) return null
  const old = before.find((c) => c.id === saved.id)
  if (old && SENT.has(old.ascentType)) return null

  const previous = maxGrade(before)
  if (previous === null) return null
  const after = old
    ? before.map((c) => (c.id === saved.id ? saved : c))
    : [...before, saved]
  const grade = maxGrade(after)
  if (grade === null || gradeIndex(grade) <= gradeIndex(previous)) return null
  return { grade, previous }
}

export interface GradeTone {
  bg: string
  text: string
}

const UNKNOWN_TONE: GradeTone = { bg: COLOR.sand, text: COLOR.ink }

/**
 * Colour bands, easiest first; each names its hardest grade. A warm ramp
 * green → mustard → orange → poster-red → violet → plum, every band saturated
 * with poster-ink text (paper, cream at night: never flips dark on a fill).
 * Render the grade with posterOutline() (src/styles/tokens.ts):
 * paper on mustard or orange alone is under 3:1, against the plum outline it is 13.9:1.
 */
const TONE_BANDS: { upTo: string; tone: GradeTone }[] = [
  { upTo: '5c+', tone: { bg: COLOR.green, text: COLOR.posterInk } },
  { upTo: '6a+', tone: { bg: COLOR.mustard, text: COLOR.posterInk } },
  { upTo: '6b+', tone: { bg: `color-mix(in srgb, ${COLOR.mustard}, ${COLOR.posterRed})`, text: COLOR.posterInk } },
  { upTo: '6c+', tone: { bg: COLOR.posterRed, text: COLOR.posterInk } },
  { upTo: '7b+', tone: { bg: COLOR.violet, text: COLOR.posterInk } },
]
const TOP_TONE: GradeTone = { bg: COLOR.plum, text: COLOR.posterInk }

export function gradeTone(grade: string): GradeTone {
  const i = gradeIndex(grade)
  if (i < 0) return UNKNOWN_TONE
  for (const band of TONE_BANDS) {
    if (i <= gradeIndex(band.upTo)) return band.tone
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
  onsight:  { bg: TONES.green.soft,   text: TONES.green.label,   border: TONES.green.ring },
  flash:    { bg: TONES.accent.soft,  text: TONES.accent.label,  border: TONES.accent.ring },
  redpoint: { bg: TONES.primary.soft, text: TONES.primary.label, border: TONES.primary.ring },
  project:  { bg: TONES.violet.soft,  text: TONES.violet.label,  border: TONES.violet.ring },
}

export function formatAscent(type: AscentType, attempts?: number): string {
  if ((type === 'redpoint' || type === 'project') && attempts && attempts > 0) {
    return `${ASCENT_LABELS[type]} ${attempts}T`
  }
  return ASCENT_LABELS[type]
}
