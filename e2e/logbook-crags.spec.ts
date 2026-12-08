import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const CLIMBS = [
  { id: 'f1', date: '2026-11-22', name: 'Spigolo Giallo', grade: '6b+', style: 'sport', ascentType: 'redpoint', attempts: 3, location: 'Ferentillo · Precipizio', rating: 4 },
  { id: 'f2', date: '2026-11-22', name: 'Il Tetto', grade: '7a', style: 'sport', ascentType: 'project', attempts: 4, location: 'Ferentillo · Precipizio', rating: 5 },
  { id: 'f3', date: '2026-10-12', name: 'Diedro', grade: '6a+', style: 'sport', ascentType: 'flash', location: 'ferentillo', rating: 3 },
  { id: 'f4', date: '2026-09-01', name: 'Placchetta', grade: '6a', style: 'boulder', ascentType: 'onsight', location: 'FERENTILLO · Sx', rating: 2 },
  { id: 's1', date: '2026-11-30', name: 'Grotta Azzurra', grade: '7a+', style: 'sport', ascentType: 'redpoint', attempts: 6, location: 'Sperlonga', rating: 5 },
  { id: 'g1', date: '2026-12-02', name: 'Blocco giallo', grade: '6c', style: 'gym', ascentType: 'flash', location: '', rating: 3 },
]

async function openLogbook(page: Page, climbs: unknown[] = CLIMBS, { fakeClock = true } = {}) {
  await page.addInitScript((seed) => {
    if (!localStorage.getItem('LSDita-logbook')) {
      localStorage.setItem('LSDita-logbook', JSON.stringify({ state: { climbs: seed }, version: 0 }))
    }
  }, climbs)
  // The frozen clock pins "22 nov" to this year; screenshots run on real time so animations settle
  if (fakeClock) await page.clock.install({ time: new Date('2026-12-04T10:00:00+01:00') })
  await page.goto('#/logbook')
}

const cragRow = (page: Page) => page.getByTestId('crag-filter')
const climbCards = (page: Page) => page.locator('button').filter({ has: page.locator('p.truncate') })

test('crag chips merge spellings, and picking one filters the list and shows its card', async ({ page }) => {
  await openLogbook(page)

  // One chip per crag, the most climbed first; climbs without location have none
  await expect(cragRow(page).getByRole('button')).toHaveText(['Tutte', 'Ferentillo4', 'Sperlonga1'])
  await expect(cragRow(page).getByRole('button', { name: 'Tutte' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('crag-card')).toHaveCount(0)
  await expect(climbCards(page)).toHaveCount(6)

  await cragRow(page).getByRole('button', { name: /Ferentillo/ }).click()
  const card = page.getByTestId('crag-card')
  await expect(card).toContainText('Ferentillo')
  await expect(card.getByTestId('crag-climbs')).toHaveText('4Salite')
  await expect(card.getByTestId('crag-sends')).toHaveText('3Chiuse')
  await expect(card.getByTestId('crag-projects')).toHaveText('1Progetto')
  // The 7a project doesn't count: the best send is the 6b+
  await expect(card.getByTestId('crag-best')).toHaveText('6b+Max')
  await expect(card.getByTestId('crag-last-visit')).toHaveText('Ultima visita 22 nov')
  await expect(card.getByTestId('crag-mix').getByRole('listitem')).toHaveText(['A vista 1', 'Flash 1', 'Lavorato 1', 'Progetto 1'])
  await expect(climbCards(page)).toHaveCount(4)
  await expect(page.getByText('Grotta Azzurra')).toHaveCount(0)
  // The global stats stay the logbook's
  await expect(page.getByTestId('logbook-max')).toHaveText('7a+MAX')

  // Combines with the style and ascent filters
  await page.getByRole('button', { name: 'Boulder', exact: true }).click()
  await expect(climbCards(page)).toHaveCount(1)
  await expect(page.getByText('Placchetta')).toBeVisible()
  await page.getByRole('button', { name: 'Tutto', exact: true }).click()
  await page.getByRole('button', { name: 'Flash', exact: true }).click()
  await expect(climbCards(page)).toHaveCount(1)
  await expect(page.getByText('Diedro')).toBeVisible()
  await page.getByRole('button', { name: 'Lavorato', exact: true }).click()
  await expect(climbCards(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Progetto', exact: true }).click()
  await expect(page.getByText('Il Tetto')).toBeVisible()

  // Nothing matches: the empty state says why
  await cragRow(page).getByRole('button', { name: /Sperlonga/ }).click()
  await expect(page.getByText('Nessuna scalata con questi filtri')).toBeVisible()

  await cragRow(page).getByRole('button', { name: 'Tutte' }).click()
  await page.getByRole('button', { name: 'Tutti gli stili' }).click()
  await expect(page.getByTestId('crag-card')).toHaveCount(0)
  await expect(climbCards(page)).toHaveCount(6)
})

test('a logbook without locations has no crag row', async ({ page }) => {
  await openLogbook(page, CLIMBS.map((c) => ({ ...c, location: '' })))
  await expect(page.getByTestId('logbook-stats')).toBeVisible()
  await expect(page.getByText('Le mie falesie')).toHaveCount(0)
  await expect(cragRow(page)).toHaveCount(0)
})

for (const height of [812, 667]) {
  test(`crag chips and card at 375×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 375, height })
    await openLogbook(page, CLIMBS, { fakeClock: false })
    await expect(cragRow(page)).toBeVisible()
    await page.waitForTimeout(400)
    if (height === 812) await page.screenshot({ path: info.outputPath('logbook-crag-chips-375x812.png') })

    await cragRow(page).getByRole('button', { name: /Ferentillo/ }).click()
    const card = page.getByTestId('crag-card')
    await expect(card).toBeVisible()
    const box = (await card.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(375)
    // No sideways scroll on the page
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
    await card.scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)
    await page.screenshot({ path: info.outputPath(`logbook-crag-card-375x${height}.png`) })
  })
}

const CERCHIARA = [
  { id: 'c1', date: '2026-11-29', name: 'Pilastro', grade: '6b', style: 'sport', ascentType: 'redpoint', attempts: 2, location: 'cerchiara - settore 1', rating: 4 },
  { id: 'c2', date: '2026-11-15', name: 'Spigolo', grade: '6a+', style: 'sport', ascentType: 'flash', location: 'Cerchiara settore 2', rating: 3 },
  { id: 'c3', date: '2026-10-25', name: 'Tetto rosso', grade: '7a', style: 'sport', ascentType: 'project', attempts: 5, location: 'CERCHIARA – Sett. 3', rating: 5 },
  ...CLIMBS,
]

test('a crag\'s sectors are one crag: one "Cerchiara" chip, its card, and each climb keeps its full location', async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await openLogbook(page, CERCHIARA, { fakeClock: false })

  await expect(cragRow(page).getByRole('button')).toHaveText(['Tutte', 'Ferentillo4', 'Cerchiara3', 'Sperlonga1'])
  await cragRow(page).getByRole('button', { name: /Cerchiara/ }).click()
  const card = page.getByTestId('crag-card')
  await expect(card.getByRole('heading')).toHaveText('Cerchiara')
  await expect(card.getByTestId('crag-climbs')).toHaveText('3Salite')
  // The 7a is a project: the best send is the 6b
  await expect(card.getByTestId('crag-best')).toHaveText('6bMax')
  await expect(climbCards(page)).toHaveCount(3)
  // The cards still say which sector, as typed; the date headers name the crag
  for (const location of ['cerchiara - settore 1', 'Cerchiara settore 2', 'CERCHIARA – Sett. 3']) {
    await expect(climbCards(page).filter({ hasText: location })).toHaveCount(1)
  }
  // The card and the three date headers: never the raw "cerchiara" or "CERCHIARA"
  await expect(page.getByText('Cerchiara', { exact: true })).toHaveCount(4)
  await expect(page.getByText('cerchiara', { exact: true })).toHaveCount(0)
  await expect(page.getByText('CERCHIARA', { exact: true })).toHaveCount(0)

  await page.waitForTimeout(400)
  await cragRow(page).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('logbook-cerchiara-375x812.png') })
})

test.describe('in New York time', () => {
  test.use({ timezoneId: 'America/New_York' })

  test('the date headers and "this month" read the day as written, not as UTC', async ({ page }) => {
    await openLogbook(page, [
      { id: 'd1', date: '2026-12-01', name: 'Primo del mese', grade: '6a', style: 'sport', ascentType: 'flash', location: 'Arco', rating: 3 },
      { id: 'd2', date: '2026-11-30', name: 'Fine novembre', grade: '6a', style: 'sport', ascentType: 'flash', location: 'Arco', rating: 3 },
    ])
    await expect(page.getByText('1 dicembre', { exact: true })).toBeVisible()
    await expect(page.getByText('30 novembre', { exact: true })).toBeVisible()
    await expect(page.getByTestId('logbook-stats')).toContainText('1DICEMBRE')
  })
})
