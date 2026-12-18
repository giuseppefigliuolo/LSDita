import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * The set log outside PT mode: the climbing programs' lifts (Lead, casa B:
 * wrist flexion first) log kg × reps like the gym's, and Progressi → Carichi
 * shows them, without the gym's lifts (those stay in PT mode).
 */

async function seed(page: Page) {
  await page.clock.install({ time: new Date('2026-12-10T18:00:00') })
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-set-log')) return
    localStorage.setItem(
      'LSDita-set-log',
      JSON.stringify({
        state: {
          entries: [
            {
              id: 'gc-panca:1',
              track: 'gc-panca',
              exerciseName: 'Panca piana',
              programId: 'chiurazzi_ottobre',
              weekNumber: 1,
              date: '2026-12-03',
              runId: '1',
              sets: [{ kg: 80, reps: 6 }],
            },
          ],
        },
        version: 0,
      }),
    )
  })
}

const kg = (page: Page) => page.getByRole('textbox', { name: 'Chili' })
const reps = (page: Page) => page.getByRole('textbox', { name: 'Ripetizioni' })

test('a Lead lift logs kilos and reps, and the next set starts from them', async ({ page }) => {
  await seed(page)
  await page.goto('#/workout/1/casa-b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  await expect(page.getByTestId('weight-pill')).toBeVisible()
  await kg(page).fill('6')
  await reps(page).fill('11')
  await page.getByRole('button', { name: 'Serie fatta' }).click()

  // The rest, then set 2 starts from the 6 kg just logged
  await page.getByRole('button', { name: /Salta/ }).first().click()
  await expect(kg(page)).toHaveValue('6')

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-set-log')!).state.entries)
  const wrist = stored.find((e: { track: string }) => e.track === 'lead_autumn_2026-flessione-del-polso-con-manubrio')
  expect(wrist).toMatchObject({ programId: 'lead_autumn_2026', weekNumber: 1, sets: [{ kg: 6, reps: 11 }] })
})

test("Progressi → Carichi lists the climbing program's lifts, not the gym's", async ({ page }) => {
  await seed(page)
  await page.addInitScript(() => {
    const log = JSON.parse(localStorage.getItem('LSDita-set-log')!)
    if (log.state.entries.length > 1) return
    log.state.entries.push({
      id: 'lead_autumn_2026-trazioni-zavorrate:2',
      track: 'lead_autumn_2026-trazioni-zavorrate',
      exerciseName: 'Trazioni zavorrate',
      programId: 'lead_autumn_2026',
      weekNumber: 1,
      date: '2026-12-08',
      runId: '2',
      sets: [{ kg: 8, reps: 5 }, { kg: 8, reps: 5 }],
    })
    localStorage.setItem('LSDita-set-log', JSON.stringify(log))
  })
  await page.goto('#/progress')
  const lifts = page.getByTestId('lifts-progress')
  await expect(lifts.getByText('Trazioni zavorrate')).toBeVisible()
  await expect(lifts.getByText('Panca piana')).toHaveCount(0)
})
