import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const climbs = [
  { id: 'r1', date: '2026-11-20', name: 'Spigolo', grade: '6c', style: 'sport', ascentType: 'redpoint', attempts: 3, location: 'Ferentillo', rating: 4 },
  // A project from before v1.14.0: not followed until the user says so
  { id: 'p1', date: '2026-11-22', name: 'Il Tetto', grade: '7a', style: 'sport', ascentType: 'project', attempts: 4, location: 'Ferentillo', rating: 5 },
]

async function openLogbook(page: Page) {
  await page.addInitScript((seed) => {
    if (!localStorage.getItem('LSDita-logbook')) {
      localStorage.setItem('LSDita-logbook', JSON.stringify({ state: { climbs: seed }, version: 0 }))
    }
  }, climbs)
  await page.goto('#/logbook')
}

const strip = (page: Page) => page.getByTestId('projects-in-progress')

test('pin a project, count a go, close it: the strip celebrates and goes away', async ({ page }) => {
  await openLogbook(page)
  // Projects are not followed by default
  await expect(page.getByTestId('logbook-stats')).toBeVisible()
  await expect(strip(page)).toHaveCount(0)

  // The toggle lives in the climb's sheet, only for projects, off by default
  await page.getByText('Il Tetto').click()
  const pin = page.getByRole('switch', { name: /Segui in Progetti in corso/ })
  await expect(pin).toHaveAttribute('aria-checked', 'false')
  await pin.click()
  await expect(pin).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Salva modifiche' }).click()

  const card = strip(page).getByTestId('project-card')
  await expect(card).toHaveCount(1)
  await expect(card).toContainText('Il Tetto')
  await expect(card.getByTestId('project-attempts')).toHaveText('4')

  await card.getByRole('button', { name: '+1 tentativo' }).click()
  await expect(card.getByTestId('project-attempts')).toHaveText('5')

  // 7a beats the 6c max
  await card.getByRole('button', { name: 'Chiusa!' }).click()
  const overlay = page.getByTestId('new-max-celebration')
  await expect(overlay).toBeVisible()
  await expect(overlay.getByTestId('new-max-progression')).toHaveText('6c7a')
  await overlay.click()
  await expect(strip(page)).toHaveCount(0)
  await expect(page.getByTestId('logbook-max')).toHaveText('7aMAX')
  // Logged as a redpoint with its attempts, and no longer pinned
  await expect(page.getByRole('button', { name: /Il Tetto/ })).toContainText('Lavorato 5T')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-logbook')!).state.climbs[1])
  expect(saved).toMatchObject({ ascentType: 'redpoint', attempts: 5 })
  expect(saved.pinned).toBeUndefined()
})

test('unpinning from the sheet takes the project out of the strip', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'LSDita-logbook',
      JSON.stringify({
        state: {
          climbs: [{ id: 'p1', date: '2026-11-22', name: 'Il Tetto', grade: '7a', style: 'sport', ascentType: 'project', attempts: 4, location: 'Ferentillo', rating: 5, pinned: true }],
        },
        version: 0,
      }),
    )
  })
  await page.goto('#/logbook')
  await expect(strip(page).getByTestId('project-card')).toHaveCount(1)
  await strip(page).getByRole('button', { name: 'Modifica Il Tetto' }).click()
  await page.getByRole('switch', { name: /Segui in Progetti in corso/ }).click()
  await page.getByRole('button', { name: 'Salva modifiche' }).click()
  await expect(strip(page)).toHaveCount(0)
})
