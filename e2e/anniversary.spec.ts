import { expect, test } from './fixtures'

/**
 * "Un anno di LSDita": on the anniversary of the first finished session the
 * party shows on the Home, once, and never over a session under way.
 */

const FIRST = {
  id: 'first',
  date: '2025-12-20',
  weekNumber: 1,
  programId: 'lead_autumn_2026',
  dayType: 'finger_strength',
  dayTitle: 'Prima',
  completedAt: '2025-12-20T18:00:00.000Z',
  durationSeconds: 3600,
  exercisesCompleted: 3,
  exercisesTotal: 3,
  skippedExercises: [],
}

async function seedFirstSession(page: import('@playwright/test').Page) {
  await page.addInitScript((workout) => {
    localStorage.setItem(
      'LSDita-workout-store',
      JSON.stringify({
        state: { programStartDates: {}, completedWorkouts: [workout], notes: [], exerciseNotes: [] },
        version: 1,
      }),
    )
  }, FIRST)
}

test('on the anniversary the Home throws the party, then not again the same day', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-20T10:00:00+01:00') })
  await seedFirstSession(page)
  await page.goto('')
  await page.clock.runFor(1000)
  const party = page.getByTestId('anniversary-celebration')
  await expect(party).toBeVisible()
  await expect(party).toContainText('DI LSDITA')
  await expect(party).toContainText('Dal 20 dicembre 2025')
  await party.click()
  await expect(party).toHaveCount(0)

  await page.reload()
  await page.clock.runFor(1200)
  await expect(page.getByTestId('anniversary-celebration')).toHaveCount(0)
})

test('the party stays off while a session is under way', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-20T10:00:00+01:00') })
  await seedFirstSession(page)
  await page.goto('#/workout/1/casa-a/active')
  await expect(page.getByRole('heading', { name: 'Piegamenti con piedi rialzati' })).toBeVisible()
  await page.clock.runFor(1500)
  await expect(page.getByTestId('anniversary-celebration')).toHaveCount(0)
})

test('leaving the session on the anniversary lets the party start', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-20T10:00:00+01:00') })
  await seedFirstSession(page)
  await page.goto('#/workout/1/casa-a')
  await page.goto('#/workout/1/casa-a/active')
  await expect(page.getByRole('heading', { name: 'Piegamenti con piedi rialzati' })).toBeVisible()
  await page.clock.runFor(1500)
  await expect(page.getByTestId('anniversary-celebration')).toHaveCount(0)

  await page.getByRole('button', { name: 'Chiudi' }).first().click()
  await page.getByRole('button', { name: 'Esci', exact: true }).click()
  await expect(page).toHaveURL(/#\/workout\/1\/casa-a$/)
  await page.clock.runFor(1200)
  await expect(page.getByTestId('anniversary-celebration')).toBeVisible()
})
