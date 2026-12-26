/**
 * Local first, saved in the cloud: the app keeps reading and writing its
 * stores, and with an account the whole backup (buildBackup, photos left
 * out) goes up to one row per user a moment after each change. A phone that
 * finds a newer row takes it (restoreBackup); when both sides changed, the
 * user picks (SyncConflictSheet). Pulls and questions wait for the end of a
 * session, as app updates do.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { getClient } from './client'
import { markLoginSkipped } from './config'
import { useCloudStore } from './useCloudStore'
import {
  decideSync,
  hashText,
  readSyncMeta,
  summarizeBackup,
  writeSyncMeta,
} from './syncDecision'
import { backupProgramToLoad, buildBackup, restoreBackup } from '../utils/backup'
import { loadProgram } from '../utils/programLoader'
import { isSessionRoute } from '../utils/updateGate'
import { useUpdateHoldStore } from '../store/useUpdateHoldStore'
import { useWorkoutStore } from '../store/useWorkoutStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { useLogbookStore } from '../store/useLogbookStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { useSetLogStore } from '../store/useSetLogStore'
import { useLiftWarmupStore } from '../store/useLiftWarmupStore'
import { useBodyStore } from '../store/useBodyStore'
import { useFallStore } from '../store/useFallStore'
import { useAssignedProgramsStore } from '../store/useAssignedProgramsStore'
import { enforceProgramAccess, fetchAssignments } from './programAssignments'
import { fetchIsAdmin } from './admin'

const TABLE = 'user_data'
/** A change goes up this long after the last one */
export const PUSH_DELAY_MS = 2_000
/** Back on screen after this long, the app looks for another phone's changes */
const RECHECK_AFTER_MS = 5 * 60_000

/** The stores a backup is made of (not the session in progress) */
const STORES = [
  useWorkoutStore,
  useBenchmarkStore,
  useLogbookStore,
  useSettingsStore,
  useSetLogStore,
  useLiftWarmupStore,
  useBodyStore,
  useFallStore,
]

interface CloudRow {
  data: unknown
  updated_at: string
}

let started = false
let userId: string | null = null
let stops: (() => void)[] = []
let pushTimer: ReturnType<typeof setTimeout> | undefined
let pushing: Promise<void> | null = null
let pushAgain = false
/** Restoring the cloud's data: the store changes it makes are not uploaded */
let applying = false
/** A check waiting for a safe screen */
let checkWaiting = false
let lastCheckAt = 0

function currentPath(): string {
  return window.location.hash.replace(/^#/, '').split('?')[0] || '/'
}

/** Not in a session, nothing typed and unsaved: the data may change under the screen */
function safeNow(): boolean {
  return !isSessionRoute(currentPath()) && useUpdateHoldStore.getState().holds === 0
}

/** Something worth keeping: a session, a climb, a load, a measurement, a test… */
export function localHasData(): boolean {
  const w = useWorkoutStore.getState()
  const s = useSettingsStore.getState()
  return (
    w.completedWorkouts.length > 0 ||
    w.notes.length > 0 ||
    Object.keys(w.programStartDates).length > 0 ||
    useLogbookStore.getState().climbs.length > 0 ||
    useSetLogStore.getState().entries.length > 0 ||
    useBodyStore.getState().entries.length > 0 ||
    useFallStore.getState().sessions.length > 0 ||
    Object.keys(useBenchmarkStore.getState().results).length > 0 ||
    s.customProgram != null ||
    Object.keys(s.dayOverrides).length > 0
  )
}

function setStatus(status: ReturnType<typeof useCloudStore.getState>['status']) {
  useCloudStore.setState({ status })
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

function remember(updatedAt: string, json: string) {
  if (!userId) return
  writeSyncMeta({ userId, lastSyncedAt: updatedAt, hash: hashText(json) })
  useCloudStore.setState({ lastSyncedAt: new Date().toISOString(), status: 'synced' })
}

async function fetchRow(client: SupabaseClient, columns: string): Promise<CloudRow | null> {
  const { data, error } = await client.from(TABLE).select(columns).eq('user_id', userId!).limit(1)
  if (error) throw error
  const rows = (data ?? []) as unknown as CloudRow[]
  return rows[0] ?? null
}

/** Puts the cloud's data on this phone */
async function applyRow(row: CloudRow) {
  const json = JSON.stringify(row.data)
  const program = backupProgramToLoad(json)
  if (program) await loadProgram(program).catch(() => {})
  applying = true
  try {
    const result = restoreBackup(json)
    if (!result.ok) throw new Error(result.error)
  } finally {
    applying = false
  }
  remember(row.updated_at, buildBackup())
}

/**
 * Uploads this phone's data. `force` overwrites whatever is there (the user
 * chose this phone's data); otherwise only over the version last seen, and a
 * row changed meanwhile by another phone sends the app back to checking.
 */
async function upload(force = false): Promise<'done' | 'conflict'> {
  if (!userId) return 'done'
  const client = await getClient()
  const json = buildBackup()
  const data: unknown = JSON.parse(json)
  const meta = readSyncMeta()
  const known = meta && meta.userId === userId ? meta.lastSyncedAt : null

  let rows: { updated_at: string }[] | null
  if (force) {
    const res = await client.from(TABLE).upsert({ user_id: userId, data }, { onConflict: 'user_id' }).select('updated_at')
    if (res.error) throw res.error
    rows = res.data
  } else if (known) {
    const res = await client.from(TABLE).update({ data }).eq('user_id', userId).eq('updated_at', known).select('updated_at')
    if (res.error) throw res.error
    rows = res.data
  } else {
    const res = await client.from(TABLE).insert({ user_id: userId, data }).select('updated_at')
    // 23505: a row is there already (another phone was first)
    if (res.error && res.error.code !== '23505') throw res.error
    rows = res.error ? [] : res.data
  }

  // Someone else wrote first: the caller looks again, which asks when both changed
  if (!rows || rows.length === 0) return 'conflict'
  remember(rows[0].updated_at, json)
  return 'done'
}

/** The changes not uploaded yet, if any; one upload at a time */
export function pushNow(): Promise<void> {
  clearTimeout(pushTimer)
  if (!userId) return Promise.resolve()
  if (pushing) {
    pushAgain = true
    return pushing
  }
  const meta = readSyncMeta()
  if (meta && meta.userId === userId && meta.hash === hashText(buildBackup())) return Promise.resolve()
  if (isOffline()) {
    setStatus('offline')
    return Promise.resolve()
  }
  setStatus('syncing')
  let conflict = false
  pushing = upload()
    .then((result) => {
      conflict = result === 'conflict'
    })
    .catch(() => setStatus(isOffline() ? 'offline' : 'error'))
    .finally(() => {
      pushing = null
      if (conflict) {
        pushAgain = false
        void check({ force: true })
      } else if (pushAgain) {
        pushAgain = false
        void pushNow()
      }
    })
  return pushing
}

function schedulePush() {
  if (applying || !userId) return
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => void pushNow(), PUSH_DELAY_MS)
}

/**
 * Compares this phone with the account and does what decideSync says. Not
 * during a session: then it waits for a safe screen.
 */
export async function check({ force = false }: { force?: boolean } = {}): Promise<void> {
  if (!userId) return
  if (!safeNow()) {
    checkWaiting = true
    return
  }
  checkWaiting = false
  if (!force && Date.now() - lastCheckAt < 1_000) return
  lastCheckAt = Date.now()
  if (isOffline()) {
    setStatus('offline')
    return
  }
  setStatus('syncing')
  try {
    const client = await getClient()
    const row = await fetchRow(client, 'updated_at')
    const json = buildBackup()
    const action = decideSync({
      userId,
      cloudUpdatedAt: row?.updated_at ?? null,
      meta: readSyncMeta(),
      localHash: hashText(json),
      localHasData: localHasData(),
    })
    if (action === 'push') {
      await pushNow()
    } else if (action === 'pull' || action === 'ask') {
      const full = await fetchRow(client, 'data, updated_at')
      if (!full) return void (await pushNow())
      if (action === 'pull') {
        await applyRow(full)
      } else {
        useCloudStore.setState({
          status: 'synced',
          question: { local: summarizeBackup(JSON.parse(json)), cloud: summarizeBackup(full.data) },
        })
      }
    } else if (row) {
      remember(row.updated_at, json)
    } else {
      // Nothing on either side yet
      setStatus('synced')
    }
  } catch {
    setStatus(isOffline() ? 'offline' : 'error')
  }
  await refreshPrograms()
}

/**
 * The account's programs, then the mode and program they allow. Not while
 * the user is choosing whose data stays: the answer may bring other settings.
 */
async function refreshPrograms(): Promise<void> {
  if (!userId) return
  try {
    await fetchAssignments(await getClient(), userId)
  } catch {
    // The ones known stay
  }
  if (!useCloudStore.getState().question && safeNow()) await enforceProgramAccess()
}

/** The answer to SyncConflictSheet: whose data stays */
export async function resolveQuestion(keep: 'cloud' | 'phone'): Promise<void> {
  // The sheet clears the question as it closes
  if (!userId) return
  setStatus('syncing')
  try {
    const row = keep === 'cloud' ? await fetchRow(await getClient(), 'data, updated_at') : null
    if (row) await applyRow(row)
    else await upload(true)
  } catch {
    setStatus(isOffline() ? 'offline' : 'error')
  }
  if (userId) await enforceProgramAccess()
}

function stop() {
  for (const fn of stops) fn()
  stops = []
  clearTimeout(pushTimer)
  userId = null
  started = false
  checkWaiting = false
}

function listen() {
  for (const store of STORES) stops.push(store.subscribe(schedulePush))

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') void pushNow()
    else if (Date.now() - lastCheckAt > RECHECK_AFTER_MS) void check()
  }
  const onOnline = () => void check({ force: true })
  // A check that waited for the end of a session
  const retry = () => {
    if (checkWaiting && safeNow()) void check({ force: true })
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('online', onOnline)
  window.addEventListener('hashchange', retry)
  stops.push(
    () => document.removeEventListener('visibilitychange', onVisibility),
    () => window.removeEventListener('online', onOnline),
    () => window.removeEventListener('hashchange', retry),
    useUpdateHoldStore.subscribe(retry),
  )
}

/**
 * Starts the sync if someone is signed in (at launch, and right after the
 * login): checks the account, then follows every change. Idempotent.
 */
export async function startCloudSync(): Promise<void> {
  if (started) return
  started = true
  try {
    const client = await getClient()
    const { data } = await client.auth.getSession()
    const user = data.session?.user
    if (!user) {
      started = false
      useCloudStore.setState({ status: 'signedOut', email: null, userId: null, isAdmin: false })
      // The assignments known stay (an expired session, offline): a personal card goes only without them
      if (safeNow()) await enforceProgramAccess()
      return
    }
    userId = user.id
    useCloudStore.setState({ email: user.email ?? null, userId: user.id })
    // Alongside the sync: only the admin's Impostazioni changes with it
    void fetchIsAdmin().then((isAdmin) => {
      if (userId === user.id) useCloudStore.setState({ isAdmin })
    })
    const { data: listener } = client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        useAssignedProgramsStore.getState().clear()
        stop()
        useCloudStore.setState({ status: 'signedOut', email: null, userId: null, isAdmin: false, question: null })
        // Never under a session: then it's done at the next launch
        if (safeNow()) void enforceProgramAccess()
      }
    })
    stops.push(() => listener.subscription.unsubscribe())
    listen()
    await check({ force: true })
  } catch {
    started = false
    setStatus(isOffline() ? 'offline' : 'error')
  }
}

/** "Esci": the data stays on the phone, the sync stops */
export async function signOut(): Promise<void> {
  await pushNow().catch(() => {})
  const client = await getClient()
  await client.auth.signOut({ scope: 'local' })
  // Who signed out chose to: the login screen doesn't come back at launch
  markLoginSkipped()
  // Without an account every program is there again, but the personal ones
  useAssignedProgramsStore.getState().clear()
  stop()
  useCloudStore.setState({ status: 'signedOut', email: null, userId: null, isAdmin: false, question: null, lastSyncedAt: null })
  await enforceProgramAccess()
}

/** Test hook: forget the module's state between unit tests */
export function resetCloudSyncForTests(): void {
  stop()
  pushing = null
  pushAgain = false
  applying = false
  lastCheckAt = 0
}
