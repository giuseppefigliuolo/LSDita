import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * PT mode: the gym app of the coach. Turning it on brands the app, drops the
 * logbook and picks the Scheda Ottobre; a jumpset alternates set by set and
 * every set is logged as kg × reps.
 */

const setLog = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-set-log') ?? '{"state":{"entries":[]}}').state.entries)

test('turning PT mode on brands the app and hides the logbook', async ({ page }) => {
  await page.goto('#/settings')
  await page.getByRole('switch', { name: 'Giovanni Chiurazzi PT' }).click()

  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByTestId('pt-wordmark')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Logbook' })).toHaveCount(0)
  await expect(page).toHaveTitle('Giovanni Chiurazzi PT')
  // A, B, C as the week's tiles
  for (const title of ['Dorso, spalle e braccia', 'Petto, dorsali e femorali', 'Braccia, petto alto e gambe']) {
    await expect(page.getByText(title)).toBeVisible()
  }

  // Off: back to the climbing app
  await page.getByRole('button', { name: 'Impostazioni' }).click()
  await page.getByRole('switch', { name: 'Giovanni Chiurazzi PT' }).click()
  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByAltText('LSDita')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Logbook' })).toBeVisible()
})

test('a jumpset alternates set by set and logs kg × reps', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
    )
  })
  await page.goto('#/workout/1/a/active')

  // Preview of the first exercise names its partner
  await expect(page.getByText('In coppia con')).toContainText('Spinte con manubri')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  // Set 1 of the pull-ups: starts from the planned load
  const kg = page.getByRole('textbox', { name: 'Chili' })
  const reps = page.getByRole('textbox', { name: 'Ripetizioni' })
  await expect(kg).toHaveValue('10')
  await expect(reps).toHaveValue('10')
  await page.getByRole('button', { name: 'Chili: più 2,5' }).click()
  await page.getByRole('button', { name: 'Ripetizioni: meno 1' }).click()
  await page.getByRole('button', { name: 'Serie fatta' }).click()

  // The rest says who's next: the partner
  await expect(page.getByText('Poi: Spinte con manubri · serie 1')).toBeVisible()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Spinte con manubri' })).toBeVisible()
  await expect(kg).toHaveValue('24')
  await page.getByRole('button', { name: 'Serie fatta' }).click()

  // …and back to the pull-ups, set 2, with the kilos of set 1
  await expect(page.getByText('Poi: Trazioni zavorrate · serie 2')).toBeVisible()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Trazioni zavorrate' })).toBeVisible()
  await expect(kg).toHaveValue('12,5')

  const entries = await setLog(page)
  expect(entries.map((e: { track: string; sets: unknown[] }) => [e.track, e.sets])).toEqual([
    ['gc-trazioni', [{ kg: 12.5, reps: 9 }]],
    ['gc-spinte', [{ kg: 24, reps: 10 }]],
  ])

  // T2, S2, T3, S3: then the pair is over and the third exercise comes, not the second
  for (const next of ['Spinte con manubri', 'Trazioni zavorrate', 'Spinte con manubri']) {
    await page.getByRole('button', { name: 'Serie fatta' }).click()
    await page.getByLabel('Salta timer').click()
    await expect(page.getByRole('button', { name: `Info esercizio: ${next}` })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  await page.getByRole('button', { name: 'Passa al prossimo esercizio' }).click()
  await expect(page.getByRole('heading', { name: 'Deltoidi posteriori' })).toBeVisible()
  expect((await setLog(page)).map((e: { sets: unknown[] }) => e.sets.length)).toEqual([3, 3])
})

test('"oppure" swaps the exercise in the preview, and last time shows up next time', async ({ page }) => {
  await page.addInitScript(() => {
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
              id: 'gc-stacchi-rumeni:1',
              track: 'gc-stacchi-rumeni',
              exerciseName: 'Stacchi a gambe semitese',
              programId: 'chiurazzi_ottobre',
              weekNumber: 1,
              date: '2026-12-01',
              runId: '1',
              sets: [{ kg: 90, reps: 8 }, { kg: 90, reps: 8 }, { kg: 90, reps: 7 }],
            },
          ],
        },
        version: 0,
      }),
    )
  })
  await page.goto('#/workout/1/b')
  await expect(page.getByText('Volta scorsa: 90 kg × 8 · 8 · 7')).toBeVisible()
  await expect(page.getByText(/oppure Hyperextension/)).toBeVisible()

  await page.goto('#/workout/1/b/active')
  // Skip to the 5th exercise
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'Salta', exact: true }).click()
    await page.getByRole('button', { name: 'Salta', exact: true }).last().click()
  }
  await expect(page.getByRole('heading', { name: 'Stacchi a gambe semitese' })).toBeVisible()
  await expect(page.getByTestId('last-time')).toContainText('90 kg × 8 · 8 · 7')
  await page.getByRole('button', { name: 'Fai questo' }).click()
  await expect(page.getByRole('heading', { name: 'Hyperextension' })).toBeVisible()
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByRole('textbox', { name: 'Chili' })).toHaveValue('50')
})
