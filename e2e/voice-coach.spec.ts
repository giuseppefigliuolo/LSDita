import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * What the voice coach says, read from the silent speech stub (e2e/fixtures.ts):
 * the last set and rep, how long the rest is, and the next exercise with its load.
 * Real time on a short edited day with no "Preparati" countdown.
 */

const SHORT_DAY = {
  dayOfWeek: 'monday',
  type: 'finger_strength',
  title: 'Forza corta',
  icon: 'hangboard',
  description: '',
  exercises: [
    {
      id: 'short-hang',
      name: 'Trave corta',
      description: '',
      equipment: 'hangboard',
      type: 'timed_hang',
      illustration: 'max-hang',
      sets: 2,
      repsPerSet: 2,
      hangTime: 2,
      restBetweenReps: 1,
      restBetweenSets: 3,
    },
    {
      id: 'la-s1-trave-hc',
      name: 'Trave semi-arcuata 20 mm',
      description: '',
      equipment: 'hangboard',
      type: 'timed_hang',
      illustration: 'max-hang',
      sets: 5,
      repsPerSet: 1,
      hangTime: 10,
      restBetweenReps: 0,
      restBetweenSets: 90,
      // Lead W2: CR 77 × 85% = 65,5 kg on 67 kg of bodyweight → "Togli 1,5 kg"
      load: { test: 'cr_half_crimp', percent: 85 },
    },
  ],
}

const spoken = (page: Page) => page.evaluate(() => window.__spokenTexts ?? [])

test('calls the last rep and set, says how long the rest is, then announces the next exercise', async ({ page }) => {
  test.setTimeout(45_000)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.addInitScript((day) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({
        state: { selectedProgram: 'lead_autumn_2026', countdownDuration: 0, dayOverrides: { 'lead_autumn_2026:2:monday': day } },
        version: 0,
      }),
    )
  }, SHORT_DAY)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  const next =
    'Esercizio completato! Prossimo: Trave semi-arcuata 20 millimetri. Togli un chilo e mezzo. Cinque serie da dieci secondi.'
  await expect.poll(() => spoken(page), { timeout: 30_000 }).toContain(next)
  expect(await spoken(page)).toEqual([
    'Vai!',
    'Riposa',
    'Ultima ripetizione, vai!',
    'Riposo, tre secondi',
    'Ultima serie, vai!',
    'Riposa',
    'Ultima, vai!',
    next,
  ])
  // The screen keeps the written form. The heading is on the next exercise's preview,
  // which comes 5 seconds after this announcement ("Esercizio completato" pause): the
  // default 5s expect would race that pause and fail whenever the poll above caught
  // the announcement promptly (as on CI), so the wait covers the pause.
  await expect(page.getByRole('heading', { name: 'Trave semi-arcuata 20 mm' })).toBeVisible({ timeout: 10_000 })
})

test('the rest between sets of the real Lead day says "un minuto e mezzo"', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByLabel('Salta timer').click()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()
  expect(await spoken(page)).toEqual(['Preparati!', 'Vai!', 'Riposo, un minuto e mezzo'])
})

test('Impostazioni names the voice in use under the Voce toggle', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('#/settings')
  await expect(page.getByRole('switch', { name: 'Voce' })).toBeVisible()
  await expect(page.getByTestId('voice-name')).toHaveText(/^Voce: \S/)
})
