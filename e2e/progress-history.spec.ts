import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/** A run of a Lead Ott–Dic day, saved the way the app saves it */
const run = (week: number, dayOfWeek: string, date: string, dayType: string, dayTitle: string, extra = {}) => ({
  id: `${week}-${dayOfWeek}-${date}-1`,
  date,
  weekNumber: week,
  dayType,
  dayTitle,
  completedAt: `${date}T17:30:00.000Z`,
  durationSeconds: 2400,
  exercisesCompleted: 5,
  exercisesTotal: 6,
  skippedExercises: [],
  ...extra,
})

const workouts = [
  run(7, 'monday', '2026-11-16', 'finger_strength', 'Forza · pausa pranzo'),
  run(8, 'monday', '2026-11-23', 'finger_strength', 'Forza · pausa pranzo'),
  run(8, 'thursday', '2026-11-26', 'boulder', 'Boulder · svase e strapiombo'),
  run(9, 'monday', '2026-11-30', 'finger_strength', 'Forza · pausa pranzo', { skippedExercises: ['x'] }),
  run(9, 'tuesday', '2026-12-01', 'lead', 'Lead con Mario', { partial: true, exercisesCompleted: 2, durationSeconds: 1200 }),
  run(9, 'casa-a', '2026-12-02', 'antagonists', 'Antagonisti e spalle'),
  run(10, 'monday', '2026-12-07', 'finger_strength', 'Forza · pausa pranzo'),
]
const notes = [{ id: 'n1', workoutId: '9-monday-2026-11-30-1', date: '2026-11-30', text: 'Tacche asciutte, carico pieno', feeling: 4 }]

async function openProgress(page: Page, height: number) {
  await page.setViewportSize({ width: 375, height })
  await page.clock.setFixedTime(new Date('2026-12-08T10:00:00+01:00'))
  await page.addInitScript((seed) => {
    if (localStorage.getItem('LSDita-workout-store')) return
    localStorage.setItem(
      'LSDita-workout-store',
      JSON.stringify({ state: { programStartDate: null, completedWorkouts: seed.workouts, notes: seed.notes, exerciseNotes: [] }, version: 0 }),
    )
  }, { workouts, notes })
  await page.goto('#/progress')
}

test('Storico: sessions by plan week, latest two open, the rest behind "Mostra tutto"', async ({ page }) => {
  await openProgress(page, 812)
  const history = page.getByTestId('history')
  const weeks = history.getByTestId('history-week')
  await expect(weeks).toHaveCount(2)
  await expect(weeks.nth(0).getByRole('heading')).toHaveAccessibleName(/^Settimana 10 · Blocco 3 · .* · 1\/6 sessioni$/)
  await expect(weeks.nth(1).getByRole('heading')).toHaveAccessibleName('Settimana 9 · Scarico 2 · Consolidamento · 2/6 sessioni')

  // W9: newest first, with what each session holds
  const w9 = weeks.nth(1).getByTestId('history-session')
  await expect(w9).toHaveCount(3)
  await expect(w9.nth(0)).toContainText('mer 2 dic')
  await expect(w9.nth(1)).toContainText('Interrotta')
  await expect(w9.nth(2)).toContainText('5/6 esercizi')
  await expect(w9.nth(2)).toContainText('1 saltati')
  await expect(w9.nth(2)).toContainText('Tacche asciutte, carico pieno')

  const more = history.getByRole('button', { name: /Mostra tutto/ })
  await expect(more).toHaveText(/altre 2 settimane/)
  await more.click()
  await expect(weeks).toHaveCount(4)
  await expect(weeks.nth(3).getByRole('heading')).toHaveAccessibleName(/^Settimana 7 · .* · 1\/6 sessioni$/)
  await history.getByRole('button', { name: 'Mostra meno' }).click()
  await expect(weeks).toHaveCount(2)
})

test('the totals count finished sessions only', async ({ page }) => {
  await openProgress(page, 812)
  // 6 finished × 40′ (the interrupted 20′ and its 2 exercises are left out)
  await expect(page.getByText('Allenamenti', { exact: true }).locator('..')).toContainText('6')
  await expect(page.getByText('Tempo totale', { exact: true }).locator('..')).toContainText('240:00')
  await expect(page.getByText('Esercizi', { exact: true }).locator('..')).toContainText('30')
})

for (const height of [812, 667]) {
  test(`Storico fits 375×${height}, collapsed and expanded`, async ({ page }, info) => {
    await openProgress(page, height)
    const history = page.getByTestId('history')
    await history.scrollIntoViewIfNeeded()
    const box = (await history.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(375)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
    const more = history.getByRole('button', { name: /Mostra tutto/ })
    const btn = (await more.boundingBox())!
    expect(btn.height).toBeGreaterThanOrEqual(44)
    await page.waitForTimeout(400)
    await history.screenshot({ path: info.outputPath(`storico-375x${height}-collapsed.png`), animations: 'disabled' })
    await more.click()
    await page.waitForTimeout(400)
    await history.screenshot({ path: info.outputPath(`storico-375x${height}-expanded.png`), animations: 'disabled' })
  })
}
