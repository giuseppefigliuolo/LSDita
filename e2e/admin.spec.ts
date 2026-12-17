import { expect, test } from './fixtures'
import { betaUser, mockProject, seedSession, USER } from './cloudMock'

/**
 * Impostazioni › Account › "Gestisci la beta": only for the admin. The list
 * of accounts with their programs and activity, the detail with the programs
 * to tick, invites and "Togli dalla beta". Supabase is mocked (cloudMock.ts).
 */

const GIO = betaUser({
  id: '6c1f9c1e-0000-4000-8000-000000000002',
  email: 'gio@beta.it',
  synced_at: '2026-12-16T09:00:00Z',
  sessions: 14,
  last_session: '2026-12-15',
})
const NEW = betaUser({ id: '6c1f9c1e-0000-4000-8000-000000000003', email: 'nuovo@beta.it', last_sign_in_at: null })
const ME = betaUser({ id: USER.id, email: USER.email, programs: ['home', 'margherita'] })

test.beforeEach(async ({ page }) => {
  await seedSession(page)
})

test('anyone but the admin: no button, and the page says so', async ({ page }) => {
  await mockProject(page, { admin: false })
  await page.goto('#/settings')
  await expect(page.getByTestId('account-email')).toBeVisible()
  await page.waitForTimeout(300)
  await expect(page.getByRole('button', { name: 'Gestisci la beta' })).toHaveCount(0)
  await page.goto('#/admin')
  await expect(page.getByTestId('not-admin')).toBeVisible()
})

test('the admin sees every account, its programs and activity', async ({ page }) => {
  await mockProject(page, { admin: true, users: [GIO, NEW, ME] })
  await page.goto('#/settings')
  await page.getByRole('button', { name: 'Gestisci la beta' }).click()
  const rows = page.getByTestId('beta-user')
  await expect(rows).toHaveCount(3)
  // Me first, then the active one, then who never came in
  await expect(rows.nth(0)).toContainText(USER.email)
  await expect(rows.nth(0)).toContainText('2 schede')
  await expect(rows.nth(1)).toContainText('gio@beta.it')
  await expect(rows.nth(1)).toContainText('Tutte le schede')
  await expect(rows.nth(1)).toContainText('14 sessioni · ultima 15 dic')
  await expect(rows.nth(2)).toContainText('Invitato, mai entrato')
})

test('ticking only the coach’s program: PT mode, saved for that account', async ({ page }) => {
  const project = await mockProject(page, { admin: true, users: [GIO, ME] })
  await page.goto('#/admin')
  await page.getByTestId('beta-user').filter({ hasText: 'gio@beta.it' }).click()
  await expect(page.getByTestId('admin-user-email')).toHaveText('gio@beta.it')
  await expect(page.getByTestId('mode-summary')).toContainText('tutte le schede')
  const save = page.getByRole('button', { name: 'Salva' })
  await expect(save).toBeDisabled()

  await page.getByRole('checkbox', { name: /Scheda Ottobre/ }).check()
  await expect(page.getByTestId('mode-summary')).toContainText('modalità PT, senza interruttore')
  await save.click()
  await expect(page.getByRole('status')).toContainText('prossima apertura')
  expect(project.adminCalls).toEqual([
    { name: 'admin_set_programs', body: { target: GIO.id, programs: ['chiurazzi_ottobre'] } },
  ])

  await page.goBack()
  await expect(page.getByTestId('beta-user').filter({ hasText: 'gio@beta.it' })).toContainText('PT · Scheda Ottobre')
})

test('inviting a friend opens their page, ready for the programs and the message', async ({ page }) => {
  const project = await mockProject(page, { admin: true, users: [ME] })
  await page.goto('#/admin')
  await page.getByRole('button', { name: '+ Invita un amico' }).click()
  const sheet = page.getByTestId('invite-sheet')
  await sheet.getByLabel('La sua email').fill('Amica@Beta.it ')
  await sheet.getByRole('button', { name: 'Invita' }).click()
  await expect(page.getByTestId('admin-user-email')).toHaveText('amica@beta.it')
  await expect(page.getByText('Invitato!')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copia messaggio d’invito' })).toBeVisible()
  expect(project.adminCalls).toEqual([{ name: 'invite', body: { action: 'invite', email: 'amica@beta.it' } }])
})

test('an email already in the beta is told so', async ({ page }) => {
  await mockProject(page, { admin: true, users: [ME, GIO] })
  await page.goto('#/admin')
  await page.getByRole('button', { name: '+ Invita un amico' }).click()
  const sheet = page.getByTestId('invite-sheet')
  await sheet.getByLabel('La sua email').fill('gio@beta.it')
  await sheet.getByRole('button', { name: 'Invita' }).click()
  await expect(sheet.getByRole('alert')).toHaveText('Questa email è già nella beta.')
})

test('"Togli dalla beta" after a confirm, then "Riammetti"; never on my own account', async ({ page }) => {
  const project = await mockProject(page, { admin: true, users: [ME, GIO] })
  await page.goto(`#/admin/${ME.id}`)
  await expect(page.getByTestId('admin-user-email')).toHaveText(USER.email)
  await expect(page.getByRole('button', { name: 'Togli dalla beta' })).toHaveCount(0)

  await page.goto(`#/admin/${GIO.id}`)
  page.once('dialog', (d) => void d.dismiss())
  await page.getByRole('button', { name: 'Togli dalla beta' }).click()
  expect(project.adminCalls).toEqual([])

  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Togli dalla beta' }).click()
  await expect(page.getByRole('button', { name: 'Riammetti nella beta' })).toBeVisible()
  await expect(page.getByText('Fuori dalla beta')).toBeVisible()

  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Riammetti nella beta' }).click()
  await expect(page.getByRole('button', { name: 'Togli dalla beta' })).toBeVisible()
  expect(project.adminCalls.map((c) => c.name)).toEqual(['ban', 'unban'])
})
