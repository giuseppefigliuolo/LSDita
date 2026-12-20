import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * PT mode: the gym app of the coach. Turning it on brands the app, drops the
 * logbook and picks the Scheda Ottobre; a jumpset rests a minute from A to B,
 * then the set rest after the pair, and every set is logged as kg × reps.
 */

const setLog = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-set-log') ?? '{"state":{"entries":[]}}').state.entries)

test('turning PT mode on brands the app and hides the logbook', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T10:00:00+01:00') })
  await page.goto('#/settings')
  await page.getByRole('switch', { name: 'Giovanni Chiurazzi PT' }).click()

  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByTestId('pt-wordmark')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Logbook' })).toHaveCount(0)
  await expect(page).toHaveTitle('Giovanni Chiurazzi PT')
  // The next session as a scaletta (A), then A, B, C as one row
  await expect(page.getByTestId('pt-next')).toContainText('Oggi tocca a')
  await expect(page.getByTestId('pt-next')).toContainText('Jumpset 1: Trazioni zavorrate e Spinte con manubri')
  const week = page.getByTestId('pt-week')
  for (const name of ['A: Dorso, spalle e braccia', 'B: Petto, dorsali e femorali', 'C: Braccia, petto alto e gambe']) {
    await expect(week.getByRole('button', { name })).toBeVisible()
  }
  await expect(page.getByText('Quando vuoi')).toHaveCount(0)

  // Off: back to the climbing app
  await page.getByRole('button', { name: 'Impostazioni' }).click()
  await page.getByRole('switch', { name: 'Giovanni Chiurazzi PT' }).click()
  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByAltText('LSDita')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Logbook' })).toBeVisible()
})

test('a jumpset rests a minute from A to B (skippable), the set rest after B, and logs kg × reps', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T10:00:00+01:00') })
  await page.addInitScript(() => {
    localStorage.clear()
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
    )
  })
  await page.goto('#/workout/1/a')
  // The rests are told from the exercises, as the runner keeps them
  await expect(page.getByTestId('exercises-note')).toHaveText(
    'I jumpset sono uniti: una serie di ciascuno a turno, con 1′ di recupero tra i due esercizi e 2′ dopo la coppia. Dopo ogni serie segna kg e ripetizioni.',
  )

  await page.goto('#/workout/1/a/active')

  // Preview of the first exercise names its partner, and the same rests
  await expect(page.getByTestId('jumpset-plan')).toHaveText(
    'Jumpset ⇄In coppia con Spinte con manubri: una serie di ciascuno a turno, 1′ di recupero tra i due esercizi e 2′ dopo la coppia.',
  )
  await page.getByRole('button', { name: /^Inizia/ }).click()

  // Set 1 of the pull-ups: starts from the planned load
  const kg = page.getByRole('textbox', { name: 'Chili' })
  const reps = page.getByRole('textbox', { name: 'Ripetizioni' })
  await expect(kg).toHaveValue('10')
  await expect(reps).toHaveValue('10')
  // The step of the kilos is picked by tapping it: 2,5 → 5 → 0,5 → 1 → 1,25
  const step = page.getByRole('button', { name: /^Passo del peso/ })
  await expect(step).toHaveText('±2,5 kg')
  for (let i = 0; i < 4; i++) await step.click()
  await expect(step).toHaveText('±1,25 kg')
  await expect(step).toHaveAccessibleName('Passo del peso: 1,25 kg. Tocca per cambiare')
  await page.getByRole('button', { name: 'Più peso' }).click()
  await page.getByRole('button', { name: 'Più peso' }).click()
  await page.getByRole('button', { name: 'Meno ripetizioni' }).click()
  await page.getByRole('button', { name: 'Serie fatta' }).click()

  // A minute's rest before the partner, not the set rest (2 minutes), and "Salta" cuts it
  await expect(page.getByTestId('last-set')).toContainText('Trazioni zavorrate serie 1 · +12,5 kg × 9')
  await expect(page.getByTestId('next-card')).toContainText('Spinte con manubri')
  await expect(page.getByTestId('next-card')).toContainText('Serie 1 di 3')
  await expect(page.getByTestId('next-numbers')).toHaveText(/^24 kg\s*× 10\s*per manubrio$/)
  await expect
    .poll(() => page.evaluate(() => window.__spokenTexts ?? []))
    .toContain('Riposo, un minuto. Poi Spinte con manubri')
  await page.getByLabel('Salta timer').click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Spinte con manubri' })).toBeVisible()
  await expect(kg).toHaveValue('24')
  await page.getByRole('button', { name: 'Serie fatta' }).click()

  // …then the set rest, and back to the pull-ups, set 2, with the kilos of set 1
  await expect(page.getByTestId('next-card')).toContainText('Trazioni zavorrate')
  await expect(page.getByTestId('next-card')).toContainText('Serie 2 di 3')
  await expect(page.getByTestId('next-numbers')).toHaveText(/^\+12,5 kg\s*× 8–10\s*zavorra$/)
  await expect
    .poll(() => page.evaluate(() => window.__spokenTexts ?? []))
    .toContain('Riposo, due minuti. Poi Trazioni zavorrate')
  await page.getByLabel('Salta timer').click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Trazioni zavorrate' })).toBeVisible()
  await expect(kg).toHaveValue('12,5')

  const entries = await setLog(page)
  expect(entries.map((e: { track: string; sets: unknown[] }) => [e.track, e.sets])).toEqual([
    ['gc-trazioni', [{ kg: 12.5, reps: 9 }]],
    ['gc-spinte', [{ kg: 24, reps: 10 }]],
  ])

  // T2, 1′, S2, rest, T3, 1′, S3: then the pair is over and the third exercise comes, not the second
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
  await page.clock.install({ time: new Date('2026-12-09T10:00:00+01:00') })
  await page.addInitScript(() => {
    localStorage.clear()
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
