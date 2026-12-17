import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * "Nuovo record!" in PT mode: the set reads with its unit ("10kg×14", not
 * "10×14", which reads as two counts), and only from a lift's 4th day: in
 * the first sessions almost every set beat the last one. Days, not weeks: a
 * try-out session a month ago is still one day of history.
 */

const TODAY = '2026-12-09T18:00:00'

/** Weighted pull-ups logged at 10 kg × 10 on `dates`, then today's first set at 10 kg × 14 */
async function beatLastTime(page: Page, dates: string[]) {
  await page.clock.install({ time: new Date(TODAY) })
  await page.addInitScript((dates) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
    )
    localStorage.setItem(
      'LSDita-set-log',
      JSON.stringify({
        state: {
          entries: dates.map((date, i) => ({
            id: `gc-trazioni:${i + 1}`,
            track: 'gc-trazioni',
            exerciseName: 'Trazioni zavorrate',
            programId: 'chiurazzi_ottobre',
            weekNumber: i + 1,
            date,
            runId: String(i + 1),
            sets: [{ kg: 10, reps: 10 }],
          })),
        },
        version: 0,
      }),
    )
  }, dates)
  await page.goto('#/workout/1/a/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByRole('textbox', { name: 'Chili' })).toHaveValue('10')
  await page.getByRole('textbox', { name: 'Ripetizioni' }).fill('14')
  // Notes whether the poster ever shows, even if it has closed by itself since
  await page.evaluate(() => {
    const w = window as unknown as { sawRecord: boolean }
    w.sawRecord = false
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="new-record-celebration"]')) w.sawRecord = true
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.getByRole('button', { name: 'Serie fatta' }).click()
}

const sawRecord = (page: Page) => page.evaluate(() => (window as unknown as { sawRecord: boolean }).sawRecord)

test('a record on the 4th day of a lift shows its kilos with the unit', async ({ page }) => {
  await beatLastTime(page, ['2026-11-18', '2026-11-25', '2026-12-02'])
  const poster = page.getByTestId('new-record-celebration')
  await expect(poster).toBeVisible()
  await expect(poster).toContainText('10kg×14')
  await expect(page.getByTestId('new-record-progression')).toContainText('10kg×10')
  await expect(page.getByTestId('new-record-progression')).toContainText('10kg×14')
})

test('no record in the first 3 days of a lift, however long ago the first one was', async ({ page }) => {
  // A try-out session two months ago and one last week: today is only the 3rd day
  await beatLastTime(page, ['2026-10-07', '2026-12-02'])
  // On to the jumpset partner after its minute's rest, no poster
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Spinte con manubri').first()).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Chili' })).toHaveValue('24')
  expect(await sawRecord(page)).toBe(false)
})
