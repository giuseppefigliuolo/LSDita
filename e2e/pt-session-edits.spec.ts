import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * Changing a gym session on the spot: a jumpset moves as a pair in
 * "Modifica giornata" (pairs go by position, a split one would quietly become
 * two exercises), and "Fai questo" on the "oppure" stops the auto-start like
 * any other tap in the preview.
 */

async function ptMode(page: Page, extra: Record<string, unknown> = {}) {
  await page.addInitScript((extra) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
    )
    for (const [key, value] of Object.entries(extra)) localStorage.setItem(key, JSON.stringify(value))
  }, extra)
}

test('a jumpset moves as a pair, and an exercise steps over it', async ({ page }) => {
  await ptMode(page)
  await page.goto('#/workout/1/a')
  await page.getByRole('button', { name: 'Modifica sessione' }).click()

  // The lunges step over the whole curl ⇄ push down pair, not between them
  await page.getByRole('button', { name: 'Sposta su Affondi posteriori al Multipower' }).click()
  // The second of a pair moves the pair
  await expect(page.getByRole('button', { name: 'Sposta su Spinte con manubri' })).toBeDisabled()
  await page.getByRole('button', { name: 'Sposta giù Spinte con manubri' }).click()
  await expect(page.getByTestId('edit-jumpset').first()).toContainText('Jumpset con')
  await page.getByRole('button', { name: 'Salva modifiche' }).click()

  const order = await page.evaluate(() => {
    const day = JSON.parse(localStorage.getItem('LSDita-settings')!).state.dayOverrides['chiurazzi_ottobre:1:a']
    return day.exercises.map((e: { name: string }) => e.name)
  })
  expect(order).toEqual([
    'Deltoidi posteriori',
    'Alzate laterali',
    'Trazioni zavorrate',
    'Spinte con manubri',
    'Affondi posteriori al Multipower',
    'Curl bicipiti alla lat machine',
    'Push down',
  ])
})

test('"Fai questo" on the "oppure" stops the auto-start', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T18:00:00') })
  const startedAt = new Date('2026-12-09T17:00:00').getTime()
  await ptMode(page, {
    // Session B under way: last set of the cable raises, then the deadlifts
    'LSDita-session-progress': {
      state: {
        sessions: {
          'chiurazzi_ottobre:1:b': {
            exerciseIds: ['gc-w1-b-panca', 'gc-w1-b-lat-machine', 'gc-w1-b-pullover', 'gc-w1-b-alzate-cavo', 'gc-w1-b-stacchi-rumeni'],
            exerciseIndex: 3,
            currentSet: 3,
            overrides: {},
            skippedExercises: [],
            completedExercises: 3,
            elapsedSeconds: 2400,
            startedAt,
            dateStr: '2026-12-09',
            updatedAt: '2026-12-09T17:40:00.000Z',
          },
        },
      },
      version: 0,
    },
  })
  await page.goto('#/workout/1/b')
  await page.getByRole('button', { name: /Riprendi/ }).click()
  await page.getByRole('button', { name: 'Riprendi · serie 3' }).click()
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  await page.getByRole('button', { name: 'Passa al prossimo esercizio' }).click()

  // The deadlifts' preview starts by itself after the rest…
  await expect(page.getByRole('heading', { name: 'Stacchi a gambe semitese' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Inizia tra/ })).toBeVisible()
  // …until the hyperextension is picked instead
  await page.getByRole('button', { name: 'Fai questo' }).click()
  await expect(page.getByRole('heading', { name: 'Hyperextension' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Inizia tra/ })).toHaveCount(0)
  await page.clock.runFor(240_000)
  await expect(page.getByRole('heading', { name: 'Hyperextension' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Inizia/ })).toBeVisible()
})
