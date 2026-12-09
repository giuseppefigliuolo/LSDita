import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// "Appeso" on Home: the seconds hung in the sessions finished this week,
// Monday to Sunday, next to Completati, Streak and Settimana.

/** A session saved the way the app saves it */
const session = (id: string, date: string, hangSeconds?: number, extra = {}) => ({
  id,
  date,
  weekNumber: 10,
  dayType: 'finger_strength',
  dayTitle: 'Forza · pausa pranzo',
  completedAt: `${date}T17:30:00.000Z`,
  durationSeconds: 2400,
  exercisesCompleted: 5,
  exercisesTotal: 5,
  skippedExercises: [],
  ...(hangSeconds === undefined ? {} : { hangSeconds }),
  ...extra,
})

// Tuesday 8 December 2026: this week runs from Monday 7 to Sunday 13
const workouts = [
  session('last-sunday', '2026-12-06', 999),
  session('monday', '2026-12-07', 410),
  session('today', '2026-12-08', 340),
  session('interrupted', '2026-12-08', 200, { partial: true }),
  session('before-1.19', '2026-12-08'),
]

async function openHome(page: Page, size: { width: number; height: number }, seed: unknown[]) {
  await page.setViewportSize(size)
  await page.clock.setFixedTime(new Date('2026-12-08T10:00:00+01:00'))
  await page.addInitScript((seed) => {
    if (localStorage.getItem('LSDita-workout-store')) return
    localStorage.setItem(
      'LSDita-workout-store',
      JSON.stringify({ state: { programStartDate: null, completedWorkouts: seed, notes: [], exerciseNotes: [] }, version: 0 }),
    )
  }, seed)
  await page.goto('#/')
}

const stat = (page: Page) => page.getByTestId('week-hang')

test('adds up this week\'s finished sessions, like the end-of-session tile', async ({ page }) => {
  await openHome(page, { width: 375, height: 812 }, workouts)
  // 410 + 340: not last Sunday, not the interrupted one, nothing from a session without the count
  await expect(stat(page).locator('p').first()).toHaveText('12′30″')
  // On screen "Appeso", for screen readers "Appeso questa settimana"
  await expect(stat(page).locator('p').nth(1)).toHaveText('Appeso questa settimana')
  await expect(stat(page).getByText('questa settimana')).toHaveClass(/sr-only/)
})

test('reads 0′ in a week with nothing hung yet', async ({ page }) => {
  await openHome(page, { width: 375, height: 812 }, [session('last-sunday', '2026-12-06', 999)])
  await expect(stat(page).locator('p').first()).toHaveText('0′')
})

for (const size of [{ width: 320, height: 568 }, { width: 375, height: 812 }]) {
  test(`the four stats fit ${size.width}×${size.height}, each on one line`, async ({ page }) => {
    // A long week: over an hour, the widest the value gets
    await openHome(page, size, [session('long', '2026-12-07', 3900), ...workouts])
    await expect(stat(page).locator('p').first()).toHaveText('1h 17′')

    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(sideways).toBeLessThanOrEqual(0)

    const strip = stat(page).locator('xpath=..')
    const card = (await strip.boundingBox())!
    expect(card.x + card.width).toBeLessThanOrEqual(size.width)
    const cells = strip.locator(':scope > div')
    await expect(cells).toHaveCount(4)
    // Two by two: Completati · Streak, then Settimana · Appeso
    await expect(cells.locator('p:nth-child(2)')).toHaveText(['Completati', 'Streak', 'Settimana', /^Appeso/])
    const boxes = await Promise.all([0, 1, 2, 3].map(async (i) => (await cells.nth(i).boundingBox())!))
    expect(Math.round(boxes[0].y)).toBe(Math.round(boxes[1].y))
    expect(Math.round(boxes[2].y)).toBe(Math.round(boxes[3].y))
    expect(boxes[2].y).toBeGreaterThan(boxes[0].y)

    for (let i = 0; i < 4; i++) {
      for (const text of [cells.nth(i).locator('p').first(), cells.nth(i).locator('p').nth(1)]) {
        const name = `${i}: ${await text.textContent()}`
        const box = (await text.boundingBox())!
        // Inside its cell, not cut, on one line
        expect(box.x, name).toBeGreaterThanOrEqual(boxes[i].x)
        expect(box.x + box.width, name).toBeLessThanOrEqual(boxes[i].x + boxes[i].width)
        expect(await text.evaluate((el) => el.scrollWidth <= el.clientWidth), name).toBe(true)
        const fontSize = await text.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
        expect(box.height, `${name} on one line`).toBeLessThan(fontSize * 2)
      }
    }
  })
}
