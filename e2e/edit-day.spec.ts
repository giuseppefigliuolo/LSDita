import { expect, test } from './fixtures'

test('editing a day saves overrides, invalidates stale checkpoints, and restores original', async ({ page }) => {
  // Seed a resumable checkpoint on Lead W2 monday before editing its exercises
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-session-progress')) return
    localStorage.setItem(
      'LSDita-session-progress',
      JSON.stringify({
        state: {
          sessions: {
            'lead_autumn_2026:2:monday': {
              exerciseIds: ['la-s1-trave-hc', 'la-s1-trave-oh'],
              exerciseIndex: 1,
              currentSet: 1,
              overrides: {},
              skippedExercises: [],
              completedExercises: 1,
              elapsedSeconds: 60,
              startedAt: 1234,
              dateStr: '2026-10-12',
              updatedAt: '2026-10-12T10:00:00.000Z',
            },
          },
        },
        version: 0,
      }),
    )
  })

  await page.goto('#/workout/2/monday')
  await expect(page.getByRole('heading', { name: 'Forza · pausa pranzo' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Riprendi · 2\/2/ })).toBeVisible()

  await page.getByRole('button', { name: 'Modifica sessione' }).click()
  await expect(page.getByRole('heading', { name: 'Modifica giornata' })).toBeVisible()

  // Update title
  const titleInput = page.locator('label', { hasText: 'Titolo' }).locator('input')
  await titleInput.fill('Forza personalizzata')

  // Move second exercise up (its card has two arrow buttons before the expand toggle)
  const cards = page.locator('.space-y-3.mb-6 > div')
  await cards.nth(1).locator('button').first().click()

  // Expand the newly-first exercise and change sets to 3
  await cards.nth(0).locator('button').nth(2).click()
  await page.locator('label', { hasText: 'Serie' }).locator('input').fill('3')

  await page.getByRole('button', { name: 'Salva modifiche' }).click()

  // Updated title and order show on WorkoutDay; stale Riprendi is gone
  await expect(page.getByRole('heading', { name: 'Forza personalizzata' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Riprendi/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Avvia esercizi/ })).toBeVisible()

  const firstExerciseRow = page.locator('ul li').first()
  await expect(firstExerciseRow).toContainText('Trave mano aperta 20 mm')
  await expect(firstExerciseRow).toContainText('3×10s')

  // Reopen and restore original
  await page.getByRole('button', { name: 'Modifica sessione' }).click()
  await page.getByRole('button', { name: 'Ripristina originale' }).click()

  await expect(page.getByRole('heading', { name: 'Forza · pausa pranzo' })).toBeVisible()
  await expect(page.locator('ul li').first()).toContainText('Trave semi-arcuata 20 mm')

  const overrides = await page.evaluate(
    () => JSON.parse(localStorage.getItem('LSDita-settings')!).state.dayOverrides,
  )
  expect(overrides).toEqual({})
})
