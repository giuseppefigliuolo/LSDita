import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * The kilos a set starts from: what you lifted last time, not the card again.
 * Session A of week 1 done last week with 12,5 kg on the pull-ups (the card
 * says 10) and 26 kg on the presses (24): the next one starts from 12,5 and
 * 26. When the coach raises the load (pull-ups: 10 → 15 in week 2) the card's
 * new load wins, unless you were already past it.
 */

async function lastWeek(page: Page, { trazioni, spinte }: { trazioni: number; spinte: number }) {
  await page.clock.install({ time: new Date('2026-12-10T18:00:00') })
  await page.addInitScript(
    ({ trazioni, spinte }) => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem(
        'LSDita-settings',
        JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
      )
      const entry = (track: string, exerciseName: string, kg: number) => ({
        id: `${track}:1`,
        track,
        exerciseName,
        programId: 'chiurazzi_ottobre',
        weekNumber: 1,
        date: '2026-12-03',
        runId: '1',
        sets: [{ kg, reps: 10 }, { kg, reps: 9 }, { kg, reps: 8 }],
      })
      localStorage.setItem(
        'LSDita-set-log',
        JSON.stringify({
          state: {
            entries: [
              entry('gc-trazioni', 'Trazioni zavorrate', trazioni),
              entry('gc-spinte', 'Spinte con manubri', spinte),
            ],
          },
          version: 0,
        }),
      )
    },
    { trazioni, spinte },
  )
}

const kg = (page: Page) => page.getByRole('textbox', { name: 'Chili' })

test('the same session again starts from the kilos of last time, not the card', async ({ page }) => {
  await lastWeek(page, { trazioni: 12.5, spinte: 26 })
  await page.goto('#/workout/1/a/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(kg(page)).toHaveValue('12,5')
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  // The jumpset partner too, after its minute's rest
  await page.getByLabel('Salta timer').click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Spinte con manubri' })).toBeVisible()
  await expect(kg(page)).toHaveValue('26')
})

test('a load raised by the coach starts from the card, unless you were already past it', async ({ page }) => {
  // Week 2: the pull-ups go 10 → 15 on the card, the presses stay at 24
  await lastWeek(page, { trazioni: 10, spinte: 26 })
  await page.goto('#/workout/2/a/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(kg(page)).toHaveValue('15')
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Spinte con manubri' })).toBeVisible()
  await expect(kg(page)).toHaveValue('26')
})

test('already past the raised load: what you lifted', async ({ page }) => {
  await lastWeek(page, { trazioni: 17.5, spinte: 24 })
  await page.goto('#/workout/2/a/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(kg(page)).toHaveValue('17,5')
})
