import type { AscentType, Climb } from '../types'
import { maxGrade } from './climbGrades'

/** Where the crag ends and the sector begins: "·", a spaced dash (- – —), "," or "/" */
const CRAG_END = /·|\s+[-–—]\s+|,|\//

/**
 * A sector written after the crag without a separator: its word (settore,
 * sett., sector, parete, zona), with or without a dash, then a name or a
 * number ("Cerchiara settore 2", "Cerchiara-Parete Nord"). Never the first
 * word, so "Parete Rossa" or "Zona Franca" stay crags.
 */
const TRAILING_SECTOR = /[\s\-–—]+(?:settore|sett\.|sector|parete|zona)(?:[\s\-–—:.]+|(?=\d))\S.*$/i

/**
 * The crag in a climb's location, without its sector: "Ferentillo · Precipizio",
 * "cerchiara - settore 1" and "Cerchiara settore 2" give "Ferentillo",
 * "cerchiara" and "Cerchiara". Spaces trimmed and collapsed; empty when the
 * climb has no location (a loose backup may even leave it out).
 */
export function cragName(location: string | undefined): string {
  const head = String(location ?? '').split(CRAG_END)[0].trim()
  return head.replace(TRAILING_SECTOR, '').replace(/\s+/g, ' ').trim()
}

/** The key every spelling of a crag shares: "cerchiara" for "Cerchiara settore 2" and "CERCHIARA – Sett. 3" */
export function cragKey(location: string | undefined): string {
  return cragName(location).toLocaleLowerCase('it')
}

/** Lowercase inside a name: articles and prepositions, also elided ("dell'", "l'") */
const SMALL_WORDS = new Set([
  'a', 'al', 'alla', 'all', 'd', 'da', 'dal', 'dalla', 'dall', 'de', 'dei', 'del', 'della', 'delle',
  'dell', 'dello', 'degli', 'di', 'e', 'ed', 'gli', 'il', 'in', 'l', 'la', 'le', 'lo', 'nel', 'nella',
  'nell', 'su', 'sul', 'sulla', 'sull',
])

/** "monte di CERCHIARA" → "Monte di Cerchiara", "sant'elia" → "Sant'Elia", "rocca dell'orso" → "Rocca dell'Orso" */
export function titleCaseIT(text: string): string {
  return text
    .toLocaleLowerCase('it')
    .split(' ')
    .map((word, i) =>
      word
        .split("'")
        .map((part, j, parts) => {
          const first = i === 0 && j === 0
          // A small word on its own, or the elided one before an apostrophe; never the word after it
          const small = SMALL_WORDS.has(part) && (parts.length === 1 || j < parts.length - 1)
          return !first && small ? part : part.charAt(0).toLocaleUpperCase('it') + part.slice(1)
        })
        .join("'"),
    )
    .join(' ')
}

/** Written with care: some capitals and some lowercase ("Cerchiara", not "cerchiara" or "CERCHIARA") */
const isCapitalised = (name: string) =>
  name !== name.toLocaleLowerCase('it') && name !== name.toLocaleUpperCase('it')

export interface Crag {
  key: string
  /**
   * The spelling used most among the capitalised ones, the latest on a tie;
   * title case when it was only ever typed in lowercase or capitals
   */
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
      ([nameA, a], [nameB, b]) =>
        Number(isCapitalised(nameB)) - Number(isCapitalised(nameA)) ||
        b.n - a.n ||
        b.last.localeCompare(a.last),
    )[0]
    return { key, name: isCapitalised(name) ? name : titleCaseIT(name), count }
  }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'it'))
}

/**
 * Whether the climb is at the crag with this key. null (no crag picked)
 * matches every climb: a string sentinel like 'all' would be a crag named "All".
 */
export function isAtCrag(climb: Climb, key: string | null): boolean {
  return key === null || cragKey(climb.location) === key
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

/**
 * The crags of the logbook as cragList names them (sectors merged), the one
 * climbed most recently first; on the same day, the most climbed first.
 */
export function recentCrags(climbs: Climb[], limit = 6): Crag[] {
  const lastVisit = new Map<string, string>()
  for (const c of climbs) {
    const key = cragKey(c.location)
    if (key && c.date > (lastVisit.get(key) ?? '')) lastVisit.set(key, c.date)
  }
  return cragList(climbs)
    .sort((a, b) => lastVisit.get(b.key)!.localeCompare(lastVisit.get(a.key)!))
    .slice(0, limit)
}

/** The crag of the latest climb logged on `date` (YYYY-MM-DD), '' when none has a location */
export function cragOfDay(climbs: Climb[], date: string): string {
  const climb = climbs.findLast((c) => c.date === date && cragKey(c.location))
  if (!climb) return ''
  const key = cragKey(climb.location)
  return cragList(climbs).find((crag) => crag.key === key)?.name ?? ''
}
