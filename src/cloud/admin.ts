/**
 * The beta's admin page talking to Supabase: reads and program assignments
 * through SQL functions that check `is_admin()` (supabase/admin.sql),
 * invites and bans through the "admin-users" Edge Function, which holds the
 * secret key server side.
 */
import { getClient } from './client'

export interface BetaUser {
  id: string
  email: string
  created_at: string
  last_sign_in_at: string | null
  banned_until: string | null
  programs: string[]
  synced_at: string | null
  sessions: number
  climbs: number
  /** YYYY-MM-DD */
  last_session: string | null
}

export type AdminError = 'offline' | 'forbidden' | 'exists' | 'self' | 'unknown'

export class AdminRequestError extends Error {
  readonly kind: AdminError
  constructor(kind: AdminError) {
    super(kind)
    this.kind = kind
  }
}

function offline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

function fail(error: { code?: string; message?: string } | null | undefined): never {
  if (offline()) throw new AdminRequestError('offline')
  if (error?.code === '42501') throw new AdminRequestError('forbidden')
  throw new AdminRequestError('unknown')
}

/** Whether the signed-in account is the beta's admin; false on any failure */
export async function fetchIsAdmin(): Promise<boolean> {
  try {
    const client = await getClient()
    const { data, error } = await client.rpc('is_admin')
    return !error && data === true
  } catch {
    return false
  }
}

export async function listUsers(): Promise<BetaUser[]> {
  const client = await getClient()
  const { data, error } = await client.rpc('admin_users').then(
    (r) => r,
    () => ({ data: null, error: null })
  )
  if (error || !Array.isArray(data)) fail(error)
  return (data as BetaUser[]).map((u) => ({ ...u, programs: u.programs ?? [] }))
}

/** Replaces the account's programs; none: every program */
export async function setPrograms(userId: string, programs: string[]): Promise<void> {
  const client = await getClient()
  const { error } = await client.rpc('admin_set_programs', { target: userId, programs }).then(
    (r) => r,
    () => ({ error: { code: undefined, message: 'network' } })
  )
  if (error) fail(error)
}

async function callFunction(body: Record<string, string>): Promise<{ userId?: string }> {
  const client = await getClient()
  let result: Awaited<ReturnType<typeof client.functions.invoke>>
  try {
    result = await client.functions.invoke('admin-users', { body })
  } catch {
    throw new AdminRequestError(offline() ? 'offline' : 'unknown')
  }
  if (!result.error) return (result.data ?? {}) as { userId?: string }
  // A non-2xx answer: its body says why
  const context = (result.error as { context?: Response }).context
  let reason: unknown
  try {
    reason = context ? ((await context.json()) as { error?: unknown }).error : undefined
  } catch {
    reason = undefined
  }
  if (reason === 'exists' || reason === 'forbidden' || reason === 'self') throw new AdminRequestError(reason)
  throw new AdminRequestError(offline() ? 'offline' : 'unknown')
}

/** Lets the email into the beta: the friend then signs in with a code */
export async function invite(email: string): Promise<string | undefined> {
  return (await callFunction({ action: 'invite', email })).userId
}

/** Out of the beta (reversible: the data stays), or back in */
export async function setBanned(userId: string, out: boolean): Promise<void> {
  await callFunction({ action: out ? 'ban' : 'unban', userId })
}
