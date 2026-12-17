import type { Page, Route } from '@playwright/test'
import { E2E_CLOUD, expect } from './fixtures'

/**
 * A tiny fake Supabase for the account specs (page.route): one invited user,
 * their row, their programs, and the admin's functions.
 */

export const USER = { id: '6c1f9c1e-0000-4000-8000-000000000001', email: 'amico@beta.it' }
export const CODE = '482193'

function b64url(obj: object) {
  return Buffer.from(JSON.stringify(obj)).toString('base64url')
}

export function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const accessToken = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: USER.id, email: USER.email, exp, role: 'authenticated', aud: 'authenticated' })}.sig`
  return {
    access_token: accessToken,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    refresh_token: 'refresh-e2e',
    user: { id: USER.id, aud: 'authenticated', role: 'authenticated', email: USER.email, app_metadata: {}, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' },
  }
}

export interface Row {
  user_id: string
  data: Record<string, unknown>
  updated_at: string
}

/** An account as admin_users() returns it */
export interface BetaUserRow {
  id: string
  email: string
  created_at: string
  last_sign_in_at: string | null
  banned_until: string | null
  programs: string[]
  synced_at: string | null
  sessions: number
  climbs: number
  last_session: string | null
}

export function betaUser(over: Partial<BetaUserRow> & { id: string; email: string }): BetaUserRow {
  return {
    created_at: '2026-12-01T10:00:00Z',
    last_sign_in_at: '2026-12-16T10:00:00Z',
    banned_until: null,
    programs: [],
    synced_at: null,
    sessions: 0,
    climbs: 0,
    last_session: null,
    ...over,
  }
}

/** The fake project: the invited user, their row, and what the app sent */
export async function mockProject(
  page: Page,
  { row = null as Row | null, programs = [] as string[], admin = false, users = [] as BetaUserRow[] } = {}
) {
  const state = {
    row,
    writes: [] as { method: string; body: unknown }[],
    codesSent: [] as string[],
    users,
    /** What the admin page sent: rpc admin_set_programs and the admin-users function */
    adminCalls: [] as { name: string; body: unknown }[],
  }
  let clock = 0
  const stamp = () => `2026-12-17T10:00:${String(++clock).padStart(2, '0')}.000000+00:00`
  const json = (route: Route, status: number, body: unknown) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

  await page.route(`${E2E_CLOUD.url}/**`, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const body = req.postDataJSON?.() as Record<string, unknown> | null
    if (url.pathname === '/auth/v1/otp') {
      if (body?.email !== USER.email) return json(route, 422, { code: 422, error_code: 'otp_disabled', msg: 'Signups not allowed for otp' })
      state.codesSent.push(String(body.email))
      return json(route, 200, {})
    }
    if (url.pathname === '/auth/v1/verify') {
      if (body?.token !== CODE) return json(route, 403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' })
      return json(route, 200, session())
    }
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 })
    // The programs assigned to the account
    if (url.pathname === '/rest/v1/user_programs') return json(route, 200, programs.map((program_id) => ({ program_id })))
    if (url.pathname === '/rest/v1/user_data') {
      const method = req.method()
      const filter = (name: string) => url.searchParams.get(name)?.replace(/^eq\./, '')
      const matches = state.row != null && (!filter('updated_at') || filter('updated_at') === state.row.updated_at)
      if (method === 'GET') return json(route, 200, matches ? [state.row] : [])
      state.writes.push({ method, body })
      const prefer = req.headers()['prefer'] ?? ''
      if (method === 'PATCH') {
        if (!matches) return json(route, 200, [])
        state.row = { ...state.row!, data: (body as { data: Row['data'] }).data, updated_at: stamp() }
      } else if (method === 'POST') {
        if (state.row && !prefer.includes('merge-duplicates')) return json(route, 409, { code: '23505', message: 'duplicate key' })
        state.row = { ...(body as unknown as Row), updated_at: stamp() }
      }
      return json(route, method === 'POST' ? 201 : 200, [{ updated_at: state.row!.updated_at }])
    }
    // The admin page (supabase/admin.sql, supabase/functions/admin-users)
    if (url.pathname === '/rest/v1/rpc/is_admin') return json(route, 200, admin)
    if (url.pathname === '/rest/v1/rpc/admin_users') {
      if (!admin) return json(route, 403, { code: '42501', message: 'admins only' })
      return json(route, 200, state.users)
    }
    if (url.pathname === '/rest/v1/rpc/admin_set_programs') {
      if (!admin) return json(route, 403, { code: '42501', message: 'admins only' })
      const { target, programs: next } = body as { target: string; programs: string[] }
      state.adminCalls.push({ name: 'admin_set_programs', body })
      state.users = state.users.map((u) => (u.id === target ? { ...u, programs: [...next].sort() } : u))
      return route.fulfill({ status: 204 })
    }
    if (url.pathname === '/functions/v1/admin-users') {
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } })
      if (!admin) return json(route, 403, { error: 'forbidden' })
      const call = body as { action: string; email?: string; userId?: string }
      state.adminCalls.push({ name: call.action, body })
      if (call.action === 'invite') {
        if (state.users.some((u) => u.email === call.email)) return json(route, 409, { error: 'exists' })
        const id = `00000000-0000-4000-8000-${String(state.users.length + 100).padStart(12, '0')}`
        state.users = [...state.users, betaUser({ id, email: call.email!, last_sign_in_at: null })]
        return json(route, 200, { ok: true, userId: id })
      }
      const out = call.action === 'ban'
      state.users = state.users.map((u) => (u.id === call.userId ? { ...u, banned_until: out ? '2126-01-01T00:00:00Z' : null } : u))
      return json(route, 200, { ok: true })
    }
    return json(route, 404, {})
  })
  return state
}

/** Email, then the code in one go (as iOS fills it): the ticket gets stamped */
export async function signIn(page: Page) {
  await page.getByLabel('La tua email').fill(USER.email)
  await page.getByRole('button', { name: 'Inviami il codice' }).click()
  await page.getByLabel('Codice di 6 cifre').fill(CODE)
  await expect(page.getByTestId('stamp')).toBeVisible()
}

/** Signed in, past "Entra" */
export async function signInAndEnter(page: Page) {
  await signIn(page)
  await page.getByRole('button', { name: 'Entra' }).click()
  await expect(page.getByTestId('login-page')).toBeHidden()
}

/** Signed in already (a session supabase-js finds in storage at launch) */
export async function seedSession(page: Page) {
  await page.addInitScript((value) => {
    localStorage.setItem('lsdita-sb-auth', value)
  }, JSON.stringify(session()))
}
