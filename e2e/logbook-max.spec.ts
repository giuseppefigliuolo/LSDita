import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const climbs = [
  { id: 'r1', date: '2026-11-20', name: 'Spigolo', grade: '6c', style: 'sport', ascentType: 'redpoint', attempts: 3, location: 'Ferentillo', rating: 4 },
  { id: 'p1', date: '2026-11-22', name: 'Il Tetto', grade: '7a', style: 'sport', ascentType: 'project', attempts: 4, location: 'Ferentillo', rating: 5 },
  // Logged in v1.9.0–v1.9.2 with a Font grade
  { id: 'b1', date: '2026-11-28', name: 'Pancia', grade: '6B+', style: 'boulder', ascentType: 'flash', location: 'Meschia', rating: 3 },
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

const stats = (page: Page) => page.getByTestId('logbook-stats')
const maxCell = (page: Page) => page.getByTestId('logbook-max')

test('one MAX for routes and boulders, the same under every filter', async ({ page }) => {
  await openLogbook(page)
  const card = stats(page)
  // Projects don't count: the 7a project stays out, the old 6B+ boulder reads 6b+
  await expect(maxCell(page)).toHaveText('6cMAX')
  await expect(page.getByRole('button', { name: /Pancia/ })).toContainText('6b+')
  await expect(card).not.toContainText(/VIE|BLOC/)
  await expect(card.getByRole('button')).toHaveCount(0)

  // Four equal blocks: MAX is as tall as the other stats
  const cellHeights = await card.locator(':scope > div').evaluateAll((cells) =>
    cells.map((c) => c.getBoundingClientRect().height),
  )
  expect(cellHeights).toHaveLength(4)
  expect(new Set(cellHeights).size).toBe(1)
  // Whole pixels: the card's entrance animation can leave a sub-pixel crumb on the first read
  const height = Math.round((await card.boundingBox())!.height)

  for (const filter of ['Sport', 'Boulder']) {
    await page.getByRole('button', { name: filter, exact: true }).click()
    await expect(maxCell(page)).toHaveText('6cMAX')
    expect(Math.round((await card.boundingBox())!.height)).toBe(height)
  }
})

test('a route send harder than the max celebrates, then MAX shows it', async ({ page }) => {
  await openLogbook(page)

  // Turning the 7a project into a send beats the max (6c)
  await page.getByText('Il Tetto').click()
  await field(page, 'Tipo di salita').getByRole('button', { name: 'Lavorato', exact: true }).click()
  await page.getByRole('button', { name: 'Salva modifiche' }).click()

  const overlay = page.getByTestId('new-max-celebration')
  await expect(overlay).toBeVisible()
  await expect(overlay).toContainText('NUOVO MAX')
  await expect(overlay).not.toContainText(/VIE|BLOC/)
  await expect(overlay.getByTestId('new-max-progression')).toHaveText('6c7a')
  // The voice line goes through the silent fixture instead of the speakers
  await expect
    .poll(() => page.evaluate(() => window.__spokenTexts))
    .toContain('Alé! Nuovo massimo, sette a')
  await overlay.click()
  await expect(overlay).toHaveCount(0)
  await expect(maxCell(page)).toHaveText('7aMAX')

  // A boulder matching the max is not a new max
  await page.getByRole('button', { name: '+ Aggiungi' }).click()
  await page.getByPlaceholder('es. Luna Nascente').fill('Gemella')
  await field(page, 'Stile').locator('select').selectOption('boulder')
  await field(page, 'Grado').locator('select').selectOption('7a')
  await page.getByPlaceholder(/Finale Ligure/).fill('Meschia')
  await page.getByRole('button', { name: 'Aggiungi al logbook' }).click()
  await expect(page.getByText('Gemella')).toBeVisible()
  await expect(overlay).toHaveCount(0)
})

test('boulders use the French grades and celebrate against the same max', async ({ page }) => {
  await openLogbook(page)
  await page.getByRole('button', { name: '+ Aggiungi' }).click()
  await page.getByPlaceholder('es. Luna Nascente').fill('Volo')
  await field(page, 'Stile').locator('select').selectOption('boulder')
  const grade = field(page, 'Grado').locator('select')
  await expect(grade.locator('option', { hasText: '6c+' })).toHaveCount(1)
  await expect(grade.locator('option', { hasText: /[ABC]/ })).toHaveCount(0)
  await grade.selectOption('6c+')
  await page.getByPlaceholder(/Finale Ligure/).fill('Meschia')
  await page.getByRole('button', { name: 'Aggiungi al logbook' }).click()

  const overlay = page.getByTestId('new-max-celebration')
  await expect(overlay.getByTestId('new-max-progression')).toHaveText('6c6c+')
  // It closes by itself
  await expect(overlay).toHaveCount(0, { timeout: 6_000 })
  await expect(maxCell(page)).toHaveText('6c+MAX')
})

test('an old Font boulder opens on its French grade', async ({ page }) => {
  await openLogbook(page)
  await page.getByText('Pancia').click()
  await expect(field(page, 'Grado').locator('select')).toHaveValue('6b+')
})
