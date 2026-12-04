import type { AscentType, Climb } from '../types'
import { maxGrade } from './climbGrades'

/**
 * The crag in a climb's location: what comes before the first "·"
 * ("Ferentillo · Settore Sinistro" → "Ferentillo"), trimmed. Empty when the
 * climb has no location.
 */
export function cragName(location: string | undefined): string {
  return String(location ?? '').split('·')[0].trim()
}

/** The key two spellings of the same crag share: "ferentillo" for "Ferentillo" and "FERENTILLO " */
export function cragKey(location: string | undefined): string {
  return cragName(location).toLocaleLowerCase('it')
}

export interface Crag {
  key: string
  /** The spelling used most, the latest one on a tie */
  name: string
  count: number
}

/**
 * Every crag in the logbook, the most climbed first (then A→Z). Climbs with
 * no location are left out, so a logbook without locations has no crags.
 */
export function cragList(climbs: Climb[]): Crag[] {
  const byKey = new Map<string, { count: number; spellings: Map<string, { n: number; last: string }> }>()
  for (const c of climbs) {
    const name = cragName(c.location)
    if (!name) continue
    const key = name.toLocaleLowerCase('it')
    const entry = byKey.get(key) ?? { count: 0, spellings: new Map() }
    entry.count++
    const s = entry.spellings.get(name) ?? { n: 0, last: '' }
    s.n++
    if (c.date > s.last) s.last = c.date
    entry.spellings.set(name, s)
    byKey.set(key, entry)
  }
  return Array.from(byKey, ([key, { count, spellings }]) => {
    const [name] = Array.from(spellings).sort(
      ([, a], [, b]) => b.n - a.n || b.last.localeCompare(a.last),
    )[0]
    return { key, name, count }
  }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'it'))
}

/** Whether the climb is at the crag with this key ('all' matches every climb) */
export function isAtCrag(climb: Climb, key: string): boolean {
  return key === 'all' || cragKey(climb.location) === key
}

export interface CragStats {
  climbs: number
  sends: number
  projects: number
  /** Hardest send there, French scale, projects excluded; null with no sends */
  best: string | null
  /** YYYY-MM-DD of the latest climb there */
  lastVisit: string | null
  /** How the climbs went, in the logbook's ascent order, only the types that occur */
  mix: { type: AscentType; count: number }[]
}

const ASCENT_ORDER: AscentType[] = ['onsight', 'flash', 'redpoint', 'project']

export function cragStats(climbs: Climb[], key: string): CragStats {
  const here = climbs.filter((c) => isAtCrag(c, key))
  const counts = new Map<AscentType, number>()
  let lastVisit: string | null = null
  for (const c of here) {
    counts.set(c.ascentType, (counts.get(c.ascentType) ?? 0) + 1)
    if (!lastVisit || c.date > lastVisit) lastVisit = c.date
  }
  const projects = counts.get('project') ?? 0
  return {
    climbs: here.length,
    sends: here.length - projects,
    projects,
    best: maxGrade(here),
    lastVisit,
    mix: ASCENT_ORDER.filter((t) => counts.has(t)).map((type) => ({ type, count: counts.get(type)! })),
  }
}
