import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * The hangboard load as hung: Lead W10 "Forza" is open hand at 80% CR (74 kg
 * → 59 kg tot, take off 8 kg at 67 kg). Tapping the load opens "−1 / +1":
 * twice "+1" while getting ready makes it 61 kg (take off 6), one "−1" in the
 * rest 60; the session saves it, and Progressi → Trave shows it against the card.
 */

const adjust = (page: Page) => page.getByTestId('hang-load-adjust')

test('tapping the hangboard load moves it for the sets to come, and the session keeps it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.clock.install({ time: new Date('2026-12-07T13:00:00+01:00') })
  await page.goto('#/workout/10/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  // While getting ready: the card's load is a button
  const load = page.getByTestId('edit-load')
  await expect(load).toContainText('8 kg')
  await load.click()
  // The countdown waits under the sheet
  await expect(page.getByText('In pausa')).toBeAttached()
  const sheet = page.getByTestId('hang-load-sheet')
  await expect(adjust(page)).toHaveText('Come la scheda')
  await sheet.getByRole('button', { name: 'Un chilo in più sulla trave' }).click()
  await sheet.getByRole('button', { name: 'Un chilo in più sulla trave' }).click()
  await expect(adjust(page)).toHaveText('+2 kg sulla scheda')
  await sheet.getByRole('button', { name: 'Fatto' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(load).toContainText('6 kg')
  await expect(load).toContainText('scheda 59')

  // Mid-hang the hands are busy: the one-line tag, not a button
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()
  await expect(page.getByTestId('edit-load')).toHaveCount(0)
  await expect(page.getByTestId('load-tag')).toContainText('6 kg')

  // Between sets: one back to +1
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()
  await load.click()
  await expect(adjust(page)).toHaveText('+2 kg sulla scheda')
  await sheet.getByRole('button', { name: 'Un chilo in meno sulla trave' }).click()
  await expect(adjust(page)).toHaveText('+1 kg sulla scheda')
  await sheet.getByRole('button', { name: 'Fatto' }).click()
  await expect(load).toContainText('7 kg')

  // The other two sets, then the end screen: the first time on the grip, no record to beat
  for (let i = 0; i < 5; i++) await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Allenamento Completato!')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('hang-record-celebration')).toHaveCount(0)
  await page.getByRole('button', { name: 'Salva' }).click()

  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem('LSDita-workout-store')!).state.completedWorkouts,
  )
  expect(saved.at(-1).exercises[0].load).toEqual({ total: 60, offload: 7, planned: 59 })

  await page.goto('#/progress')
  const row = page.getByTestId('hang-progress').getByTestId('hang-row')
  await expect(row).toContainText('Trave mano aperta 20 mm')
  // 60 kg at 67 kg of bodyweight
  await expect(row.getByTestId('hang-row-load')).toHaveText('60 kg tot · 90% PC')
  await expect(row).toContainText('togli 7 kg')
  await expect(row).toContainText('+1 kg sulla scheda')
})

test('the next time, "L\'ultima volta" says the load as hung', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-14T13:00:00+01:00') })
  await page.addInitScript(() => {
    localStorage.setItem(
      'LSDita-workout-store',
      JSON.stringify({
        state: {
          programStartDate: null,
          completedWorkouts: [
            {
              id: 'w10', date: '2026-12-07', weekNumber: 10, dayType: 'finger_strength', dayTitle: 'Forza',
              completedAt: '2026-12-07T12:30:00.000Z', durationSeconds: 900, exercisesCompleted: 1,
              exercisesTotal: 1, skippedExercises: [], partial: false,
              exercises: [{ exerciseId: 'la-s1-trave-oh', name: 'Trave mano aperta 20 mm', setsDone: 3, setsPlanned: 3, load: { total: 60, offload: 7, planned: 59 } }],
            },
          ],
          notes: [], exerciseNotes: [],
        },
        version: 1,
      }),
    )
  })
  await page.goto('#/workout/10/monday/active')
  await expect(page.getByTestId('last-time')).toContainText('togli 7 kg')
})
