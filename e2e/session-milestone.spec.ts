import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * The 50th, 100th and 200th finished session: over the end screen, the
 * poster stamp with the number, and the voice says "Allez" as "Alé".
 */

function seedSessions(page: Page, count: number) {
  return page.addInitScript((n) => {
    const completedWorkouts = Array.from({ length: n }, (_, i) => ({
      id: `old-${i}`, date: '2026-11-01', weekNumber: 1, dayType: 'finger_strength', dayTitle: 'Forza',
      completedAt: '2026-11-01T12:00:00.000Z', durationSeconds: 900, exercisesCompleted: 1,
      exercisesTotal: 1, skippedExercises: [], partial: false,
    }))
    // An interrupted run doesn't count towards the milestone
    completedWorkouts.push({ ...completedWorkouts[0], id: 'interrupted', partial: true })
    localStorage.setItem(
      'LSDita-workout-store',
      JSON.stringify({ state: { programStartDates: {}, completedWorkouts, notes: [], exerciseNotes: [] }, version: 1 }),
    )
  }, count)
}

async function finishSession(page: Page) {
  await page.goto('#/workout/10/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  const done = page.getByText('Allenamento Completato!')
  // Skip timer after timer, each once its phase is on screen, until the end screen
  await expect(async () => {
    if (!(await done.isVisible())) await page.getByLabel('Salta timer').click({ timeout: 1000 })
    await expect(done).toBeVisible({ timeout: 500 })
  }).toPass({ timeout: 20_000 })
}

test('the 100th session gets the poster stamp and an "Allez" said as "Alé"', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.clock.install({ time: new Date('2026-12-07T13:00:00+01:00') })
  await seedSessions(page, 99)
  await finishSession(page)

  const poster = page.getByTestId('milestone-celebration')
  await expect(poster).toBeVisible()
  await expect(poster).toContainText('100')
  await expect(poster).toContainText('TRAGUARDO!')
  await expect(poster).toContainText('100 allenamenti completati')
  const spoken = await page.evaluate(() => window.__spokenTexts ?? [])
  expect(spoken).toContain('Alé! 100 allenamenti!')

  await poster.click()
  await expect(poster).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Salva' })).toBeVisible()
})

test('any other count: no stamp', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.clock.install({ time: new Date('2026-12-07T13:00:00+01:00') })
  await seedSessions(page, 100)
  await finishSession(page)
  await page.clock.runFor(3000)
  await expect(page.getByTestId('milestone-celebration')).toHaveCount(0)
})
