import type { Page, Route } from '@playwright/test'
import { E2E_CLOUD, expect, test } from './fixtures'

/**
 * The account: login screen with "Salta", sign in with an emailed code, and
 * the data going up to (and coming down from) the user's row. The project is
 * mocked here (page.route): a tiny Supabase with one invited user.
 */

test.use({ loginSkipped: false })

const USER = { id: '6c1f9c1e-0000-4000-8000-000000000001', email: 'amico@beta.it' }
const CODE = '482193'

function b64url(obj: object) {
  return Buffer.from(JSON.stringify(obj)).toString('base64url')
}

function session() {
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

interface Row {
  user_id: string
  data: Record<string, unknown>
  updated_at: string
}

/** The fake project: the invited user, their row, and what the app sent */
async function mockProject(page: Page, { row = null as Row | null, programs = [] as string[] } = {}) {
  const state = { row, writes: [] as { method: string; body: unknown }[], codesSent: [] as string[] }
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
    return json(route, 404, {})
  })
  return state
}

const DONE_SESSION = {
  id: 'cloud-w1',
  date: '2026-12-14',
  weekNumber: 1,
  programId: 'lead_autumn_2026',
  dayType: 'finger_strength',
  dayTitle: 'Dal cloud',
  completedAt: '2026-12-14T18:00:00.000Z',
  durationSeconds: 3600,
  exercisesCompleted: 3,
  exercisesTotal: 3,
  skippedExercises: [],
}

/** Email, then the code in one go (as iOS fills it): the ticket gets stamped */
async function signIn(page: Page) {
  await page.getByLabel('La tua email').fill(USER.email)
  await page.getByRole('button', { name: 'Inviami il codice' }).click()
  await page.getByLabel('Codice di 6 cifre').fill(CODE)
  await expect(page.getByTestId('stamp')).toBeVisible()
}

/** Signed in, past "Entra" */
async function signInAndEnter(page: Page) {
  await signIn(page)
  await page.getByRole('button', { name: 'Entra' }).click()
  await expect(page.getByTestId('login-page')).toBeHidden()
}

test('first launch opens on the login screen; "Salta" opens the app and is remembered', async ({ page }) => {
  await mockProject(page)
  await page.goto('')
  await expect(page.getByTestId('login-page')).toBeVisible()
  await page.getByRole('button', { name: /^Salta/ }).click()
  await expect(page.getByTestId('login-page')).toBeHidden()
  await expect(page).toHaveURL(/#\/$/)

  await page.reload()
  await page.waitForTimeout(500)
  await expect(page.getByTestId('login-page')).toBeHidden()
  // The way in is in Impostazioni
  await page.goto('#/settings')
  await page.getByRole('button', { name: 'Accedi' }).click()
  await expect(page.getByTestId('login-page')).toBeVisible()
  await page.getByRole('button', { name: 'Non ora' }).click()
  await expect(page).toHaveURL(/#\/settings$/)
})

test('a link opens where it points, not on the login screen', async ({ page }) => {
  await mockProject(page)
  await page.goto('#/logbook')
  await page.waitForTimeout(500)
  await expect(page.getByTestId('login-page')).toBeHidden()
})

test('an email not invited is told so, and can go on without an account', async ({ page }) => {
  await mockProject(page)
  await page.goto('')
  await page.getByLabel('La tua email').fill('sconosciuto@beta.it')
  await page.getByRole('button', { name: 'Inviami il codice' }).click()
  await expect(page.getByRole('alert')).toContainText('non è abilitata alla beta')
  await page.getByRole('button', { name: /^Salta/ }).click()
  await expect(page.getByTestId('login-page')).toBeHidden()
})

test('a wrong code says so; the right one signs in and uploads this phone’s data', async ({ page }) => {
  await page.addInitScript((w) => {
    if (localStorage.getItem('LSDita-workout-store')) return
    localStorage.setItem('LSDita-workout-store', JSON.stringify({ state: { completedWorkouts: [w] }, version: 0 }))
  }, { ...DONE_SESSION, id: 'phone-w1', dayTitle: 'Dal telefono' })
  const project = await mockProject(page)
  await page.goto('')
  await page.getByLabel('La tua email').fill(USER.email)
  await page.getByRole('button', { name: 'Inviami il codice' }).click()
  await expect(page.getByRole('heading', { name: 'Gira il biglietto' })).toBeVisible()
  await expect(page.getByTestId('code-box')).toHaveCount(6)
  await page.getByLabel('Codice di 6 cifre').fill('000000')
  await expect(page.getByRole('alert')).toContainText('Codice sbagliato o scaduto')
  await expect(page.getByLabel('Codice di 6 cifre')).toHaveValue('')

  await page.getByLabel('Codice di 6 cifre').fill(CODE)
  await expect(page.getByTestId('stamp')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Si entra.' })).toBeVisible()
  await page.getByRole('button', { name: 'Entra' }).click()
  await expect(page.getByTestId('login-page')).toBeHidden()
  await expect.poll(() => project.row?.data.completedWorkouts).toEqual([expect.objectContaining({ id: 'phone-w1' })])

  await page.goto('#/settings')
  await expect(page.getByTestId('account-email')).toHaveText(USER.email)
  await expect(page.getByTestId('sync-status')).toContainText('Salvato nel cloud')

  // A change goes up by itself
  const writes = project.writes.length
  await page.getByRole('switch', { name: 'Vibrazione' }).click()
  await expect.poll(() => project.writes.length, { timeout: 6_000 }).toBeGreaterThan(writes)
  expect(project.writes.at(-1)?.method).toBe('PATCH')
})

test('a new phone finds the account’s data after signing in', async ({ page }) => {
  await mockProject(page, {
    row: { user_id: USER.id, data: { version: 8, completedWorkouts: [DONE_SESSION] }, updated_at: '2026-12-16T09:00:00.000000+00:00' },
  })
  await page.goto('')
  await signInAndEnter(page)
  await page.goto('#/progress')
  await expect(page.getByText('Dal cloud').first()).toBeVisible()
})

test('data on both sides: the user picks which to keep', async ({ page }) => {
  await page.addInitScript((w) => {
    if (localStorage.getItem('LSDita-workout-store')) return
    localStorage.setItem('LSDita-workout-store', JSON.stringify({ state: { completedWorkouts: [w] }, version: 0 }))
  }, { ...DONE_SESSION, id: 'phone-w1', date: '2026-12-10', dayTitle: 'Dal telefono' })
  const project = await mockProject(page, {
    row: { user_id: USER.id, data: { version: 8, completedWorkouts: [DONE_SESSION] }, updated_at: '2026-12-16T09:00:00.000000+00:00' },
  })
  await page.goto('')
  await signIn(page)
  const sheet = page.getByTestId('sync-conflict')
  await expect(sheet).toBeVisible()
  await expect(page.getByTestId('sync-side-cloud')).toContainText('1 sessione')
  await expect(page.getByTestId('sync-side-cloud')).toContainText('14 dic')
  await expect(page.getByTestId('sync-side-phone')).toContainText('10 dic')

  await page.getByRole('button', { name: 'Tieni quelli di questo telefono' }).click()
  await expect(sheet).toBeHidden()
  await expect.poll(() => (project.row?.data.completedWorkouts as { id: string }[]).map((w) => w.id)).toEqual(['phone-w1'])
})

test('"Tieni quelli dell’account" replaces this phone’s data', async ({ page }) => {
  await page.addInitScript((w) => {
    if (localStorage.getItem('LSDita-workout-store')) return
    localStorage.setItem('LSDita-workout-store', JSON.stringify({ state: { completedWorkouts: [w] }, version: 0 }))
  }, { ...DONE_SESSION, id: 'phone-w1', date: '2026-12-10', dayTitle: 'Dal telefono' })
  const project = await mockProject(page, {
    row: { user_id: USER.id, data: { version: 8, completedWorkouts: [DONE_SESSION] }, updated_at: '2026-12-16T09:00:00.000000+00:00' },
  })
  await page.goto('')
  await signIn(page)
  await page.getByRole('button', { name: 'Tieni quelli dell’account' }).click()
  await expect(page.getByTestId('sync-conflict')).toBeHidden()
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-workout-store')!).state.completedWorkouts.map((w: { id: string }) => w.id)))
    .toEqual(['cloud-w1'])
  expect(project.writes).toEqual([])
})

test('"Esci" keeps the data on the phone and the login screen doesn’t come back at launch', async ({ page }) => {
  await mockProject(page)
  await page.goto('')
  await signInAndEnter(page)
  await page.goto('#/settings')
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Esci' }).click()
  await expect(page.getByRole('button', { name: 'Accedi' })).toBeVisible()
  await page.goto('')
  await page.reload()
  await page.waitForTimeout(500)
  await expect(page.getByTestId('login-page')).toBeHidden()
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the whole flow works and the stamp is there at once', async ({ page }) => {
    await mockProject(page)
    await page.goto('')
    await page.getByLabel('La tua email').fill(USER.email)
    await page.getByRole('button', { name: 'Inviami il codice' }).click()
    await page.getByLabel('Codice di 6 cifre').fill(CODE)
    await expect(page.getByTestId('stamp')).toBeVisible({ timeout: 2_000 })
    await page.getByRole('button', { name: 'Entra' }).click()
    await expect(page.getByTestId('login-page')).toBeHidden()
  })
})

test.describe('the account’s programs', () => {
  const settingsState = (page: Page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-settings') ?? '{}').state ?? {})

  test('the coach’s athlete signs in: PT mode with his program, no switch, no climbing programs', async ({ page }) => {
    await mockProject(page, { programs: ['chiurazzi_ottobre'] })
    await page.goto('')
    await signInAndEnter(page)
    await expect.poll(() => settingsState(page)).toMatchObject({ ptMode: true, selectedProgram: 'chiurazzi_ottobre' })

    await page.goto('#/settings')
    await expect(page.getByText('Scheda Ottobre')).toBeVisible()
    await expect(page.getByText('Margherita · 4 settimane')).toHaveCount(0)
    await expect(page.getByText('Giovanni Chiurazzi PT')).toHaveCount(0)

    // Signed out, every program and the switch are back
    page.once('dialog', (d) => void d.accept())
    await page.getByRole('button', { name: 'Esci' }).click()
    // (still in PT mode, now by choice: the list is the coach's until it's turned off)
    await expect(page.getByText('Giovanni Chiurazzi PT')).toBeVisible()
  })

  test('both kinds assigned: the switch stays, the lists hold only the assigned ones', async ({ page }) => {
    await mockProject(page, { programs: ['margherita', 'chiurazzi_ottobre'] })
    await page.goto('')
    await signInAndEnter(page)
    await expect.poll(() => settingsState(page)).toMatchObject({ ptMode: false, selectedProgram: 'margherita' })

    await page.goto('#/settings')
    await expect(page.getByText('Giovanni Chiurazzi PT')).toBeVisible()
    await expect(page.getByText('Margherita · 4 settimane')).toBeVisible()
    await expect(page.getByText('Lead Ott–Dic 2026')).toHaveCount(0)
  })

  test('nothing assigned: every program, as without an account', async ({ page }) => {
    await mockProject(page)
    await page.goto('')
    await signInAndEnter(page)
    await page.goto('#/settings')
    await expect(page.getByTestId('account-email')).toBeVisible()
    await expect(page.getByText('Lead Ott–Dic 2026')).toBeVisible()
    await expect(page.getByText('Margherita · 4 settimane')).toBeVisible()
    await expect(page.getByText('Giovanni Chiurazzi PT')).toBeVisible()
  })
})
