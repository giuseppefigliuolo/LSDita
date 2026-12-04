import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const workout = (id: string, date: string, durationSeconds: number) => ({
  id,
  date,
  weekNumber: 9,
  dayType: 'finger_strength',
  dayTitle: 'Forza · pausa pranzo',
  completedAt: `${date}T17:30:00.000Z`,
  durationSeconds,
  exercisesCompleted: 5,
  exercisesTotal: 5,
  skippedExercises: [],
})
const climbs = [
  { id: 'c1', date: '2026-11-28', name: 'Pancia', grade: '6b+', style: 'sport', ascentType: 'redpoint', rating: 3 },
  { id: 'c2', date: '2026-11-29', name: 'Il Tetto', grade: '7a', style: 'sport', ascentType: 'project', rating: 5 },
]

async function openSettings(page: Page, height = 812) {
  await page.setViewportSize({ width: 375, height })
  await page.addInitScript((seed) => {
    if (localStorage.getItem('LSDita-workout-store')) return
    localStorage.setItem(
      'LSDita-workout-store',
      JSON.stringify({ state: { programStartDate: null, completedWorkouts: seed.workouts, notes: [], exerciseNotes: [] }, version: 0 }),
    )
    localStorage.setItem('LSDita-logbook', JSON.stringify({ state: { climbs: seed.climbs }, version: 0 }))
  }, {
    workouts: Array.from({ length: 23 }, (_, i) => workout(`w${i}`, `2026-11-${String(1 + i).padStart(2, '0')}`, 2700)),
    climbs,
  })
  await page.goto('#/settings')
}

async function tapPicasass(page: Page, times: number) {
  const word = page.getByTestId('picasass')
  await word.scrollIntoViewIfNeeded()
  for (let i = 0; i < times; i++) await word.click()
}

test('five taps on "Picasass" open the tour poster, made of the user numbers', async ({ page }) => {
  await openSettings(page)
  // Four are not enough, and the word looks like the rest of the line
  await tapPicasass(page, 4)
  await page.waitForTimeout(300)
  await expect(page.getByTestId('picasass-tour')).toHaveCount(0)
  await expect(page.getByTestId('picasass')).toHaveCSS('cursor', 'text')
  await page.waitForTimeout(2200)
  // The window is two seconds: four old taps + one don't count
  await tapPicasass(page, 1)
  await expect(page.getByTestId('picasass-tour')).toHaveCount(0)

  await tapPicasass(page, 4)
  const poster = page.getByRole('dialog', { name: 'Picasass Tour 2026' })
  await expect(poster).toBeVisible()
  const dates = poster.getByTestId('tour-date')
  await expect(dates).toHaveCount(4)
  await expect(dates.nth(0)).toContainText('23')
  await expect(dates.nth(0)).toContainText('Sold out')
  await expect(dates.nth(1)).toContainText('17h 15′')
  // The project never headlines
  await expect(dates.nth(2)).toContainText('6b+')
  // Lead Ott–Dic: best CR pre-filled in the program
  await expect(dates.nth(3)).toContainText('77 kg')
  await expect.poll(() => page.evaluate(() => window.__spokenTexts)).toContain('Allez Picasass!')
  const photo = poster.getByRole('img', { name: /gruppo Picasass/ })
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(900)

  await poster.getByRole('button', { name: 'Chiudi' }).click()
  await expect(poster).toHaveCount(0)
  // Tap anywhere also closes it
  await tapPicasass(page, 5)
  await expect(poster).toBeVisible()
  await poster.click({ position: { x: 30, y: 300 } })
  await expect(poster).toHaveCount(0)
})

test('with the voice muted the poster stays silent', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('LSDita-settings', JSON.stringify({ state: { muted: true }, version: 0 }))
  })
  await openSettings(page)
  await tapPicasass(page, 5)
  await expect(page.getByTestId('picasass-tour')).toBeVisible()
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => window.__spokenTexts)).not.toContain('Allez Picasass!')
})

for (const height of [812, 667]) {
  test(`the poster fits 375×${height} without scrolling`, async ({ page }, info) => {
    await openSettings(page, height)
    await tapPicasass(page, 5)
    const poster = page.getByTestId('picasass-tour')
    await expect(poster).toBeVisible()
    // Let the pops and the confetti settle
    await page.waitForTimeout(5000)
    const photo = poster.getByRole('img')
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0)
    for (const el of [poster.getByRole('heading'), photo, poster.getByRole('list'), poster.getByText('Tocca per chiudere'), poster.getByRole('button', { name: 'Chiudi' })]) {
      const box = (await el.boundingBox())!
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height).toBeLessThanOrEqual(height)
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(375)
    }
    await page.screenshot({ path: info.outputPath(`picasass-375x${height}.png`) })
  })
}

test('under reduced motion the poster is still: no pop, no spin', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSettings(page)
  await tapPicasass(page, 5)
  const poster = page.getByTestId('picasass-tour')
  await expect(poster).toBeVisible()
  // Everything is in place at once
  await expect(poster.getByRole('heading')).toHaveCSS('opacity', '1')
  expect(await poster.locator('.poster-sunburst').evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
})
