import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * The × at the top of a run leaves it: a tester lost a session to it, so it
 * asks first. It isn't the skip button of the bar either: that one is a
 * "skip forward", not a second ×.
 */

async function pt(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
    )
  })
}

const close = (page: Page) => page.getByTestId('workout-screen').getByRole('button', { name: 'Chiudi' }).first()

test('the × at the top asks before leaving the run, on the preview and on a set', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/b')
  await page.goto('#/workout/1/b/active')

  // On the preview
  await close(page).click()
  await expect(page.getByText("Uscire dall'allenamento?")).toBeVisible()
  await page.getByRole('button', { name: 'Annulla' }).click()
  await expect(page.getByText("Uscire dall'allenamento?")).toHaveCount(0)
  await expect(page).toHaveURL(/\/active$/)

  // On a set: Annulla keeps the set on screen
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByRole('textbox', { name: 'Chili' })).toBeVisible()
  await close(page).click()
  await page.getByRole('button', { name: 'Annulla' }).click()
  await expect(page.getByRole('textbox', { name: 'Chili' })).toBeVisible()

  // Esci leaves
  await close(page).click()
  await page.getByRole('button', { name: 'Esci', exact: true }).click()
  await expect(page).not.toHaveURL(/\/active$/)
})

test('the skip button of the bar is not a second ×', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  const skip = page.getByRole('button', { name: 'Serie non fatta' })
  await expect(skip.locator('polygon')).toHaveCount(1)
  await expect(close(page).locator('polygon')).toHaveCount(0)
})

test('in the bar the notes sit on the left, the skip button on the right', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  const skip = (await page.getByRole('button', { name: 'Serie non fatta' }).boundingBox())!
  const done = (await page.getByRole('button', { name: 'Serie fatta' }).boundingBox())!
  const notes = (await page.getByRole('button', { name: 'Aggiungi nota' }).boundingBox())!
  expect(notes.x).toBeLessThan(done.x)
  expect(skip.x).toBeGreaterThan(done.x)
})
