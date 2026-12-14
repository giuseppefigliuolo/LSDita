import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

let n = 0
const climb = (grade: string, ascentType: string, style = 'sport', extra: object = {}) => ({
  id: `c${++n}`,
  date: '2026-11-22',
  name: `Via ${n}`,
  grade,
  style,
  ascentType,
  location: 'Ferentillo · Precipizio',
  rating: 3,
  ...extra,
})

const CLIMBS = [
  climb('6b+', 'redpoint'),
  climb('6b', 'flash'),
  climb('6b', 'onsight'),
  climb('6b', 'redpoint'),
  climb('6a+', 'onsight'),
  climb('7a', 'project'),
  climb('6c', 'flash', 'boulder'),
  climb('6a', 'redpoint', 'gym'),
]

async function openLogbook(page: Page, climbs: unknown[] = CLIMBS) {
  await page.addInitScript((seed) => {
    if (!localStorage.getItem('LSDita-logbook')) {
      localStorage.setItem('LSDita-logbook', JSON.stringify({ state: { climbs: seed }, version: 0 }))
    }
  }, climbs)
  await page.clock.install({ time: new Date('2026-12-14T10:00:00+01:00') })
  await page.goto('#/logbook')
}

const pyramid = (page: Page) => page.getByTestId('grade-pyramid')

test('the pyramid stacks the sends under the next grade and says what is missing', async ({ page }) => {
  await openLogbook(page)
  const p = pyramid(page)
  await expect(p.getByRole('heading', { name: 'Verso il 6c' })).toBeVisible()
  await expect(p.getByText('Il grado dopo il tuo massimo, 6b+')).toBeVisible()
  // One step per grade, goal on top: what's there and what's missing
  await expect(p.getByTestId('pyramid-step')).toHaveCount(4)
  const steps = await p.getByTestId('pyramid-step').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
  expect(steps).toEqual([
    '6c: 0 su 1, ne manca 1',
    '6b+: 1 su 2, ne manca 1',
    '6b: 3 su 4, ne manca 1',
    '6a+: 1 su 8, ne mancano 7',
  ])
  // The 6b step: a vista, flash, lavorato, then the one to do
  const squares = await p
    .getByTestId('pyramid-step')
    .nth(2)
    .locator('[data-send]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-send')))
  expect(squares).toEqual(['onsight', 'flash', 'redpoint', 'todo'])
  await expect(p.getByTestId('pyramid-verdict')).toHaveText('Per il 6c ti mancano 1 × 6b+, 1 × 6b e 7 × 6a+.')

  // Boulders and the gym have their own
  const kinds = p.getByRole('radiogroup', { name: 'Salite' })
  await expect(kinds.getByRole('radio')).toHaveText(['Falesia', 'Boulder', 'Palestra'])
  await kinds.getByRole('radio', { name: 'Boulder' }).click()
  await expect(p.getByRole('heading', { name: 'Verso il 6c+' })).toBeVisible()
  await kinds.getByRole('radio', { name: 'Falesia' }).click()

  // Only first-go sends: the 6b+ lavorato drops out
  await p.getByRole('radio', { name: 'A vista e flash' }).click()
  await expect(p.getByRole('heading', { name: 'Verso il 6b+' })).toBeVisible()
  await expect(p.getByTestId('pyramid-verdict')).toHaveText('Per il 6b+ ti mancano 3 × 6a+ e 8 × 6a.')
  await expect(p.getByRole('list', { name: 'Legenda' }).getByRole('listitem')).toHaveText(['A vista', 'Flash', 'Da chiudere'])

  // The logbook's own filters keep their names to themselves
  await expect(page.getByRole('button', { name: 'Boulder', exact: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Flash', exact: true })).toHaveCount(1)
})

test('a goal picked with the arrows stays, and goes back to the next grade on request', async ({ page }) => {
  await openLogbook(page)
  const p = pyramid(page)
  await p.getByRole('button', { name: 'Obiettivo più difficile' }).click()
  await p.getByRole('button', { name: 'Obiettivo più difficile' }).click()
  await expect(p.getByRole('heading', { name: 'Verso il 7a' })).toBeVisible()
  await expect(p.getByTestId('pyramid-verdict')).toHaveText('Per il 7a ti mancano 2 × 6c+, 4 × 6c e 7 × 6b+.')

  await page.reload()
  await expect(p.getByRole('heading', { name: 'Verso il 7a' })).toBeVisible()
  await p.getByRole('button', { name: 'Torna al prossimo grado' }).click()
  await expect(p.getByRole('heading', { name: 'Verso il 6c' })).toBeVisible()
  await expect(p.getByText('Il grado dopo il tuo massimo, 6b+')).toBeVisible()

  // Stepping back onto the next grade follows it again too
  await p.getByRole('button', { name: 'Obiettivo più facile' }).click()
  await expect(p.getByRole('heading', { name: 'Verso il 6b+' })).toBeVisible()
  await p.getByRole('button', { name: 'Obiettivo più difficile' }).click()
  await expect(p.getByText('Il grado dopo il tuo massimo, 6b+')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-logbook')!).state.pyramidGoals)).toEqual({})
})

test('the pyramid is shared as a poster', async ({ page }) => {
  await openLogbook(page)
  await pyramid(page).getByRole('button', { name: 'Condividi la piramide' }).click()
  const sheet = page.getByTestId('share-pyramid-sheet')
  await expect(sheet).toContainText('Falesia · Chiuse · obiettivo 6c')
  const image = sheet.getByTestId('share-pyramid-image')
  await expect(image).toBeVisible()
  const size = await image.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])
  expect(size).toEqual([1080, 1350])
  await expect(sheet.getByRole('button', { name: 'Scarica PNG' })).toBeEnabled()
})

test('no pyramid until there is a send', async ({ page }) => {
  await openLogbook(page, [climb('7a', 'project')])
  await expect(page.getByTestId('logbook-stats')).toBeVisible()
  await expect(pyramid(page)).toHaveCount(0)
})
