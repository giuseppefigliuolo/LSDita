import { create } from 'zustand'
import type { DataSummary } from './syncDecision'

export type CloudStatus =
  /** Not known yet (the sync is starting) or no project in this build */
  | 'off'
  | 'signedOut'
  | 'syncing'
  | 'synced'
  /** Changes waiting for a connection */
  | 'offline'
  | 'error'

/** Data on both sides, and the user picks one (SyncConflictSheet) */
export interface SyncQuestion {
  local: DataSummary
  cloud: DataSummary
}

/** The account as the screens show it; in memory only (the session is supabase-js's) */
interface CloudStore {
  status: CloudStatus
  email: string | null
  /** The signed-in account's id */
  userId: string | null
  /** The beta's admin: Impostazioni › Account shows "Gestisci la beta" */
  isAdmin: boolean
  /** When this phone last matched the cloud */
  lastSyncedAt: string | null
  question: SyncQuestion | null
}

export const useCloudStore = create<CloudStore>()(() => ({
  status: 'off',
  email: null,
  userId: null,
  isAdmin: false,
  lastSyncedAt: null,
  question: null,
}))
