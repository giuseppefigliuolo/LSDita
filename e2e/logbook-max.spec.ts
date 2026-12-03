import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const climbs = [
  { id: 'r1', date: '2026-11-20', name: 'Spigolo', grade: '6c', style: 'sport', ascentType: 'redpoint', attempts: 3, location: 'Ferentillo', rating: 4 },
  { id: 'p1', date: '2026-11-22', name: 'Il Tetto', grade: '7a', style: 'sport', ascentType: 'project', attempts: 4, location: 'Ferentillo', rating: 5 },
  // Most recent send: MAX starts on BLOC under "Tutto"
  { id: 'b1', date: '2026-11-28', name: 'Pancia', grade: '6B', style: 'boulder', ascentType: 'flash', location: 'Meschia', rating: 3 },
]

async function openLogbook(page: Page) {
  await page.addInitScript((seed) => {
    if (!localStorage.getItem('LSDita-logbook')) {
      localStorage.setItem('LSDita-logbook', JSON.stringify({ state: { climbs: seed }, version: 0 }))
    }
  }, climbs)
  await page.goto('#/logbook')
}

/** Sheet fields are <label> blocks wrapping their control */
const field = (page: Page, label: string) => page.locator('label', { hasText: label })

const maxToggle = (page: Page) => page.getByRole('button', { name: /^Grado massimo/ })

test('MAX shows one grade, follows the style filter and switches scale under "Tutto"', async ({ page }) => {
  await openLogbook(page)
  const statsHeight = async () => (await page.getByTestId('logbook-stats').boundingBox())!.height
  const tuttoHeight = await statsHeight()

  await expect(maxToggle(page)).toHaveAccessibleName(/blocchi: 6B\./)
  await maxToggle(page).click()
  await expect(maxToggle(page)).toHaveAccessibleName(/vie: 6c\./)
  await expect(maxToggle(page)).toContainText('MAX VIE')

  await page.getByRole('button', { name: 'Sport', exact: true }).click()
  await expect(maxToggle(page)).toHaveCount(0)
  await expect(page.getByText('MAX VIE')).toBeVisible()
  // The dots' row stays reserved: switching filter doesn't move the page
  expect(await statsHeight()).toBe(tuttoHeight)

  await page.getByRole('button', { name: 'Boulder', exact: true }).click()
  await expect(page.getByText('MAX BLOC')).toBeVisible()
  await expect(page.getByText('6B', { exact: true }).first()).toBeVisible()
})

test('a send harder than the max celebrates, then MAX shows it', async ({ page }) => {
  await openLogbook(page)

  // Turning the 7a project into a send beats the route max (6c)
  await page.getByText('Il Tetto').click()
  await field(page, 'Tipo di salita').getByRole('button', { name: 'Lavorato', exact: true }).click()
  await page.getByRole('button', { name: 'Salva modifiche' }).click()

  const overlay = page.getByTestId('new-max-celebration')
  await expect(overlay).toBeVisible()
  await expect(overlay).toContainText('NUOVO MAX')
  await expect(overlay).toContainText('7a')
  await expect(overlay.getByTestId('new-max-progression')).toHaveText('6c7a')
  await overlay.click()
  await expect(overlay).toHaveCount(0)
  await expect(maxToggle(page)).toHaveAccessibleName(/vie: 7a\./)

  // Matching the max is not a new max
  await page.getByRole('button', { name: '+ Aggiungi' }).click()
  await page.getByPlaceholder('es. Luna Nascente').fill('Gemella')
  await field(page, 'Grado').locator('select').selectOption('7a')
  await page.getByPlaceholder(/Finale Ligure/).fill('Ferentillo')
  await page.getByRole('button', { name: 'Aggiungi al logbook' }).click()
  await expect(page.getByText('Gemella')).toBeVisible()
  await expect(overlay).toHaveCount(0)
})

test('the celebration closes by itself', async ({ page }) => {
  await openLogbook(page)
  await page.getByRole('button', { name: '+ Aggiungi' }).click()
  await page.getByPlaceholder('es. Luna Nascente').fill('Volo')
  await field(page, 'Stile').locator('select').selectOption('boulder')
  await field(page, 'Grado').locator('select').selectOption('6C')
  await page.getByPlaceholder(/Finale Ligure/).fill('Meschia')
  await page.getByRole('button', { name: 'Aggiungi al logbook' }).click()

  const overlay = page.getByTestId('new-max-celebration')
  await expect(overlay).toContainText(/max bloc/i)
  await expect(overlay).toHaveCount(0, { timeout: 6_000 })
})
