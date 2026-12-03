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

const maxCell = (page: Page) => page.getByTestId('logbook-max')
const pick = (page: Page, scale: 'vie' | 'blocchi') =>
  page.getByRole('button', { name: `Massimo ${scale}`, exact: true })

test('MAX shows one grade, follows the style filter and switches scale under "Tutto"', async ({ page }) => {
  await openLogbook(page)
  const statsHeight = async () => (await page.getByTestId('logbook-stats').boundingBox())!.height
  const tuttoHeight = await statsHeight()

  // Starts on the scale of the latest send, both options written out
  await expect(pick(page, 'blocchi')).toHaveAttribute('aria-pressed', 'true')
  await expect(pick(page, 'vie')).toHaveAttribute('aria-pressed', 'false')
  await expect(maxCell(page)).toContainText('6B')
  await pick(page, 'vie').click()
  await expect(pick(page, 'vie')).toHaveAttribute('aria-pressed', 'true')
  await expect(maxCell(page)).toContainText('6c')
  await pick(page, 'vie').click()
  await expect(maxCell(page)).toContainText('6c')
  await pick(page, 'blocchi').click()
  await expect(maxCell(page)).toContainText('6B')

  await page.getByRole('button', { name: 'Sport', exact: true }).click()
  await expect(pick(page, 'vie')).toHaveCount(0)
  await expect(maxCell(page)).toContainText('MAX VIE')
  await expect(maxCell(page)).toContainText('6c')
  // The switch's row stays reserved: switching filter doesn't move the page
  expect(await statsHeight()).toBe(tuttoHeight)

  await page.getByRole('button', { name: 'Boulder', exact: true }).click()
  await expect(maxCell(page)).toContainText('MAX BLOC')
  await expect(maxCell(page)).toContainText('6B')
  expect(await statsHeight()).toBe(tuttoHeight)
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
  // The voice line goes through the silent fixture instead of the speakers
  await expect
    .poll(() => page.evaluate(() => window.__spokenTexts))
    .toContain('Allez! Nuovo massimo, 7a')
  await overlay.click()
  await expect(overlay).toHaveCount(0)
  await expect(pick(page, 'vie')).toHaveAttribute('aria-pressed', 'true')
  await expect(maxCell(page)).toContainText('7a')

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
