import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * A typo in the set log is fixed from Progressi: "Carichi" opens a lift's
 * every session, a set tapped opens its kilos and reps. 88 reps typed for 8
 * was a "record" no real set could ever beat; corrected, it stops being one.
 */

const setLog = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-set-log') ?? '{"state":{"entries":[]}}').state.entries)

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T18:00:00') })
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
    )
    const bench = (n: number, date: string, sets: { kg: number; reps: number }[]) => ({
      id: `gc-panca:${n}`,
      track: 'gc-panca',
      exerciseName: 'Panca piana',
      programId: 'chiurazzi_ottobre',
      weekNumber: n,
      date,
      runId: String(n),
      sets,
    })
    localStorage.setItem(
      'LSDita-set-log',
      JSON.stringify({
        state: {
          entries: [
            bench(1, '2026-11-11', [{ kg: 80, reps: 6 }]),
            bench(2, '2026-11-18', [{ kg: 80, reps: 8 }]),
            bench(3, '2026-11-25', [{ kg: 85, reps: 6 }]),
            // The typo: 88 reps for 8
            bench(4, '2026-12-02', [{ kg: 85, reps: 7 }, { kg: 85, reps: 88 }]),
          ],
        },
        version: 0,
      }),
    )
  })
})

test('a typo fixed from Carichi stops being a record', async ({ page }) => {
  await page.goto('#/progress')
  const records = page.getByTestId('records-list')
  await expect(records).toContainText('85 kg × 88')

  await page.getByRole('button', { name: 'Panca piana: storico e correzioni' }).click()
  const sheet = page.getByTestId('lift-history-sheet')
  await expect(sheet.getByTestId('lift-session')).toHaveCount(4)
  await sheet.getByRole('button', { name: 'Serie 2: 85 kg per 88. Correggi' }).click()
  const reps = sheet.getByTestId('lift-set-editor').getByRole('textbox', { name: 'Ripetizioni' })
  await reps.fill('8')
  await reps.press('Enter')
  await sheet.getByRole('button', { name: 'Salva' }).click()

  expect((await setLog(page))[3].sets).toEqual([{ kg: 85, reps: 7 }, { kg: 85, reps: 8 }])
  await expect(sheet.getByRole('button', { name: 'Serie 2: 85 kg per 8. Correggi' })).toBeVisible()
  await page.getByRole('button', { name: 'Chiudi' }).click()
  await expect(records).not.toContainText('85 kg × 88')
  await expect(records).toContainText('85 kg × 8')
})

test('a set or a whole session can go', async ({ page }) => {
  await page.goto('#/progress')
  await page.getByRole('button', { name: 'Panca piana: storico e correzioni' }).click()
  const sheet = page.getByTestId('lift-history-sheet')

  await sheet.getByRole('button', { name: 'Serie 2: 85 kg per 88. Correggi' }).click()
  await sheet.getByRole('button', { name: 'Togli serie' }).click()
  expect((await setLog(page))[3].sets).toEqual([{ kg: 85, reps: 7 }])

  page.once('dialog', (dialog) => void dialog.accept())
  await sheet.getByTestId('lift-session').first().getByRole('button', { name: 'Elimina sessione' }).click()
  await expect(sheet.getByTestId('lift-session')).toHaveCount(3)
  expect((await setLog(page)).map((e: { id: string }) => e.id)).toEqual(['gc-panca:1', 'gc-panca:2', 'gc-panca:3'])
})
