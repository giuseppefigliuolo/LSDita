/**
 * What to do when the phone and the account meet: the pure core of the sync
 * (src/cloud/cloudSync.ts runs it).
 */

/** What this phone remembers of the last sync (localStorage, SYNC_META_KEY) */
export interface SyncMeta {
  /** The account it was with */
  userId: string
  /** The cloud row's updated_at at the last push or pull */
  lastSyncedAt: string
  /** The hash of this phone's data at that moment: a different one means changes not uploaded */
  hash: string
}

export const SYNC_META_KEY = 'LSDita-sync'

export type SyncAction = 'push' | 'pull' | 'ask' | 'nothing'

export function decideSync({
  userId,
  cloudUpdatedAt,
  meta,
  localHash,
  localHasData,
}: {
  userId: string
  /** null: the account has nothing yet */
  cloudUpdatedAt: string | null
  meta: SyncMeta | null
  localHash: string
  localHasData: boolean
}): SyncAction {
  if (cloudUpdatedAt == null) return localHasData ? 'push' : 'nothing'
  // First time this account meets this phone (or a different account was here)
  if (!meta || meta.userId !== userId) return localHasData ? 'ask' : 'pull'
  const changedHere = localHash !== meta.hash
  if (cloudUpdatedAt === meta.lastSyncedAt) return changedHere ? 'push' : 'nothing'
  // Another phone uploaded since: take it, unless this one changed too
  return changedHere ? 'ask' : 'pull'
}

/** cyrb53: a quick 53-bit string hash, enough to tell two backups apart */
export function hashText(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

export function readSyncMeta(): SyncMeta | null {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY)
    if (!raw) return null
    const meta: unknown = JSON.parse(raw)
    if (
      typeof meta === 'object' &&
      meta !== null &&
      typeof (meta as SyncMeta).userId === 'string' &&
      typeof (meta as SyncMeta).lastSyncedAt === 'string' &&
      typeof (meta as SyncMeta).hash === 'string'
    ) {
      return meta as SyncMeta
    }
    return null
  } catch {
    return null
  }
}

export function writeSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta))
  } catch {
    // Next launch compares again from scratch: at worst it asks
  }
}

/** Sessions and the last one's day, for the "which data to keep" sheet */
export interface DataSummary {
  sessions: number
  climbs: number
  lastDate: string | null
}

/** The summary of a backup JSON (the phone's or the cloud's) */
export function summarizeBackup(data: unknown): DataSummary {
  const obj = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}
  const workouts = Array.isArray(obj.completedWorkouts) ? obj.completedWorkouts : []
  const logbook = typeof obj.logbook === 'object' && obj.logbook !== null ? (obj.logbook as Record<string, unknown>) : {}
  const climbs = Array.isArray(logbook.climbs) ? logbook.climbs : []
  const dates = [...workouts, ...climbs]
    .map((x) => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : {}))
    .map((x) => (typeof x.date === 'string' ? x.date : typeof x.completedAt === 'string' ? x.completedAt : ''))
    .filter(Boolean)
    .map((d) => d.slice(0, 10))
    .sort()
  return { sessions: workouts.length, climbs: climbs.length, lastDate: dates.at(-1) ?? null }
}
