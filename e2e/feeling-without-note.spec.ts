import { expect, test } from './fixtures'

test('the feeling is saved with the session even without a note', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  // Lead W2 "Forza": two hangboard exercises, both skipped to reach the end quickly
  await page.goto('#/workout/2/monday/active')
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Salta', exact: true }).first().click()
    await page.getByRole('button', { name: 'Salta', exact: true }).last().click()
  }
  await expect(page.getByText('Come ti senti?')).toBeVisible()
  await page.getByRole('radio', { name: /Forte/ }).click()
  await expect(page.getByLabel("Note sull'allenamento")).toHaveValue('')
  await page.getByRole('button', { name: 'Salva' }).click()
  await expect(page).toHaveURL(/#\/$/)

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-workout-store')!).state)
  expect(stored.completedWorkouts).toHaveLength(1)
  expect(stored.completedWorkouts[0]).toMatchObject({ feeling: 4, partial: false })
  expect(stored.notes).toEqual([])

  await page.goto('#/progress')
  await page.getByTestId('training-calendar').getByTestId('cal-day-2026-10-12').click()
  const session = page.getByTestId('calendar-day-sheet').getByTestId('day-session')
  await expect(session).toContainText('Forza · pausa pranzo')
  await expect(session).toContainText('Forte')
})
