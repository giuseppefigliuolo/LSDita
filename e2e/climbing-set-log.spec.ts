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

test('last time with no kilos reads as reps, never "0 kg"', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-set-log')) return
    localStorage.setItem(
      'LSDita-set-log',
      JSON.stringify({
        state: {
          entries: [
            {
              id: 'lead_autumn_2026-piegamenti-con-piedi-rialzati:1',
              track: 'lead_autumn_2026-piegamenti-con-piedi-rialzati',
              exerciseName: 'Piegamenti con piedi rialzati',
              programId: 'lead_autumn_2026',
              weekNumber: 1,
              date: '2026-12-10',
              runId: '1',
              sets: [
                { kg: 0, reps: 12 },
                { kg: 0, reps: 12 },
                { kg: 0, reps: 10 },
              ],
            },
          ],
        },
        version: 0,
      }),
    )
  })
  await page.goto('#/workout/1/casa-a')
  await expect(page.getByText('Volta scorsa: 12 · 12 · 10 ripetizioni')).toBeVisible()
  await expect(page.getByText(/0 kg/)).toHaveCount(0)

  await page.goto('#/workout/1/casa-a/active')
  await expect(page.getByTestId('last-time')).toContainText('12 · 12 · 10 ripetizioni')
  await expect(page.getByText(/0 kg/)).toHaveCount(0)
})

test('each exercise of the session keeps its own colour', async ({ page }) => {
  await page.goto('#/workout/1/casa-a/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByTestId('set-stage')).toHaveAttribute('data-color', 'peach')

  await page.getByRole('button', { name: 'Serie non fatta' }).click()
  await page.getByRole('button', { name: "Tutto l'esercizio" }).click()
  await expect(page.getByRole('heading', { name: 'Alzate laterali con manubri' })).toBeVisible()
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByTestId('set-stage')).toHaveAttribute('data-color', 'mint')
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
