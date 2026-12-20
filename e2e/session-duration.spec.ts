import { expect, test } from './fixtures'

/**
 * How long a session takes is worked out from its exercises, as the runner
 * leads them (sets, rests, a jumpset's minute, the warm-ups, the rest before
 * each exercise), not written by hand: a session's card could say 25′ for a
 * session the runner keeps going for 35. Only a climbing session, whose time
 * isn't in its exercises, keeps the duration written on it.
 */

// The app's own default: every warm-up on, and counted in the estimate
test.use({ liftWarmupOff: null })

test('the coach\'s session A: the same estimate on the card and on the start button', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
    )
  })
  await page.goto('#/workout/1/a')
  await expect(page.getByText('~55′', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Inizia allenamento/ })).toContainText('· ~55′')
  await expect(page.getByText(/60–75/)).toHaveCount(0)
})

test('Lead, casa A: the rests the runner keeps, not the hand-written 25′', async ({ page }) => {
  await page.goto('#/workout/1/casa-a')
  await expect(page.getByText('~35′', { exact: true })).toBeVisible()
  await expect(page.getByText("25'", { exact: true })).toHaveCount(0)
})

test('a climbing session keeps its own duration, the button the time of its exercises', async ({ page }) => {
  await page.goto('#/workout/1/monday')
  await expect(page.getByText('1 h', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Avvia esercizi/ })).toContainText(/· ~\d+′/)
})

test('beside the estimate, how long the session took the last time it was done to the end', async ({ page }) => {
  const run = (date: string, startedAt: number, durationSeconds: number, extra = {}) => ({
    id: `1-a-${date}-${startedAt}`,
    date,
    weekNumber: 1,
    programId: 'chiurazzi_ottobre',
    dayType: 'weights',
    dayTitle: 'Dorso, spalle e braccia',
    completedAt: `${date}T19:00:00.000Z`,
    durationSeconds,
    exercisesCompleted: 7,
    exercisesTotal: 7,
    skippedExercises: [],
    ...extra,
  })
  await page.addInitScript(
    (workouts) => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem(
        'LSDita-settings',
        JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
      )
      localStorage.setItem(
        'LSDita-workout-store',
        JSON.stringify({ state: { programStartDates: {}, completedWorkouts: workouts, notes: [], exerciseNotes: [] }, version: 1 }),
      )
    },
    [
      run('2026-12-01', 1, 3100),
      run('2026-12-08', 2, 2900),
      // Later, but cut short: it doesn't count
      run('2026-12-15', 3, 1500, { skippedExercises: ['gc-affondi'], exercisesCompleted: 6 }),
    ],
  )
  await page.goto('#/workout/1/a')
  await expect(page.getByText('~55′', { exact: true })).toBeVisible()
  await expect(page.getByTestId('last-duration')).toHaveText('l\'ultima volta 48′')
})

test('a session never done to the end shows the estimate alone', async ({ page }) => {
  await page.goto('#/workout/1/casa-a')
  await expect(page.getByText('~35′', { exact: true })).toBeVisible()
  await expect(page.getByTestId('last-duration')).toHaveCount(0)
})
