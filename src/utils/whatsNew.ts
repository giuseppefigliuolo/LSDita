import type { ChangelogEntry } from '../data/changelog'

/** Last version whose notes the user has seen (or installed fresh) */
export const SEEN_VERSION_KEY = 'LSDita-seen-version'

/**
 * Compares two versions like "1.10.0" and "1.9.5" by number, part by part.
 * A pre-release ("1.12.0-beta") comes before its release, as in semver.
 * Negative when a < b, 0 when equal, positive when a > b.
 */
export function compareVersions(a: string, b: string): number {
  const [aCore, aPre] = splitVersion(a)
  const [bCore, bPre] = splitVersion(b)
  for (let i = 0; i < Math.max(aCore.length, bCore.length); i++) {
    const diff = (aCore[i] ?? 0) - (bCore[i] ?? 0)
    if (diff !== 0) return diff
  }
  if (aPre === bPre) return 0
  if (aPre === undefined) return 1
  if (bPre === undefined) return -1
  return aPre < bPre ? -1 : 1
}

function splitVersion(version: string): [number[], string | undefined] {
  const [core, ...pre] = version.trim().replace(/^v/, '').split('-')
  const numbers = core.split('.').map((part) => Number.parseInt(part, 10) || 0)
  return [numbers, pre.length ? pre.join('-') : undefined]
}

/** Entries newer than `after` (excluded) up to `upTo` (included), newest first */
export function entriesBetween(changelog: ChangelogEntry[], after: string, upTo: string): ChangelogEntry[] {
  return sortNewestFirst(
    changelog.filter((e) => compareVersions(e.version, after) > 0 && compareVersions(e.version, upTo) <= 0),
  )
}

/** Every entry up to `upTo` (included), newest first: the history in Impostazioni */
export function entriesUpTo(changelog: ChangelogEntry[], upTo: string): ChangelogEntry[] {
  return sortNewestFirst(changelog.filter((e) => compareVersions(e.version, upTo) <= 0))
}

function sortNewestFirst(entries: ChangelogEntry[]): ChangelogEntry[] {
  return [...entries].sort((a, b) => compareVersions(b.version, a.version))
}

export interface LaunchState {
  /** Version stored by the last launch, null if none */
  seen: string | null
  /** Version running now */
  current: string
  /**
   * The app already holds the user's data (workouts, settings…). Versions
   * before 1.12.0 didn't store the seen version: data without one means an
   * update from one of them, not a first install.
   */
  hasData: boolean
}

/**
 * The notes to show at launch. Empty on a first install, on the same version
 * and after going back to an older one. A user coming from a version older
 * than this feature sees the current version's notes.
 */
export function notesToShow(changelog: ChangelogEntry[], { seen, current, hasData }: LaunchState): ChangelogEntry[] {
  if (seen === null) {
    if (!hasData) return []
    return entriesUpTo(changelog, current).slice(0, 1)
  }
  if (compareVersions(seen, current) >= 0) return []
  return entriesBetween(changelog, seen, current)
}

/**
 * The newest entry the running app doesn't have yet, from the changelog
 * published with a new version: its title is the update banner's headline.
 */
export function upcomingHeadline(changelog: ChangelogEntry[], current: string): ChangelogEntry | undefined {
  return sortNewestFirst(changelog).find((e) => compareVersions(e.version, current) > 0)
}

/** Checks a changelog.json fetched from the server before trusting its shape */
export function parseChangelog(data: unknown): ChangelogEntry[] {
  if (!Array.isArray(data)) return []
  return data.filter(
    (e): e is ChangelogEntry =>
      typeof e === 'object' &&
      e !== null &&
      typeof e.version === 'string' &&
      typeof e.title === 'string' &&
      typeof e.date === 'string' &&
      Array.isArray(e.items) &&
      e.items.every((item: unknown) => typeof item === 'string'),
  )
}
