import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * "Nuovo record!" in PT mode: the set reads with its unit ("10kg×14", not
 * "10×14", which reads as two counts), and only once the lift has 3 weeks of
 * history: in the first weeks almost every set beat the last one.
 */

const TODAY = '2026-12-09T18:00:00'

/** Weighted pull-ups logged once at 10 kg × 10, on `date`, then today's first set at 10 kg × 14 */
async function beatLastTime(page: Page, date: string) {
  await page.clock.install({ time: new Date(TODAY) })
  await page.addInitScript((date) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
    )
    localStorage.setItem(
      'LSDita-set-log',
      JSON.stringify({
        state: {
          entries: [
            {
              id: 'gc-trazioni:1',
              track: 'gc-trazioni',
              exerciseName: 'Trazioni zavorrate',
              programId: 'chiurazzi_ottobre',
              weekNumber: 1,
              date,
              runId: '1',
              sets: [{ kg: 10, reps: 10 }],
            },
          ],
        },
        version: 0,
      }),
    )
  }, date)
  await page.goto('#/workout/1/a/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByRole('textbox', { name: 'Chili' })).toHaveValue('10')
  await page.getByRole('textbox', { name: 'Ripetizioni' }).fill('14')
  await page.getByRole('button', { name: 'Serie fatta' }).click()
}

test('a record after 3 weeks of a lift shows its kilos with the unit', async ({ page }) => {
  await beatLastTime(page, '2026-11-18') // 21 days ago
  const poster = page.getByTestId('new-record-celebration')
  await expect(poster).toBeVisible()
  await expect(poster).toContainText('10kg×14')
  await expect(page.getByTestId('new-record-progression')).toContainText('10kg×10')
  await expect(page.getByTestId('new-record-progression')).toContainText('10kg×14')
})

test('no record in the first 3 weeks of a lift', async ({ page }) => {
  await beatLastTime(page, '2026-11-19') // 20 days ago
  // On to the jumpset partner, no poster
  await expect(page.getByText('Spinte con manubri').first()).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Chili' })).toHaveValue('24')
  await expect(page.getByTestId('new-record-celebration')).toHaveCount(0)
})
