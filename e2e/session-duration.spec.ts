import { expect, test } from './fixtures'

/**
 * How long a session takes is worked out from its exercises, as the runner
 * leads them (sets, rests, a jumpset's minute, the warm-ups, the rest before
 * each exercise), not written by hand: a session's card could say 25′ for a
 * session the runner keeps going for 35. Only a climbing session, whose time
 * isn't in its exercises, keeps the duration written on it.
 */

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
