import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const session = (id: string, date: string, dayType: string, dayTitle: string, extra = {}) => ({
  id,
  date,
  weekNumber: 10,
  dayType,
  dayTitle,
  completedAt: `${date}T17:30:00.000Z`,
  durationSeconds: 2460,
  exercisesCompleted: 6,
  exercisesTotal: 7,
  skippedExercises: [],
  ...extra,
})

const workouts = [
  session('w1', '2026-12-08', 'finger_strength', 'Forza dita CR'),
  session('w2', '2026-12-08', 'mobility', 'Mobilità spalle', { completedAt: '2026-12-08T19:00:00.000Z' }),
  session('w3', '2026-12-07', 'pull_strength', 'Trazioni zavorrate', { partial: true, exercisesCompleted: 2 }),
  session('w4', '2026-11-24', 'lead', 'Continuità su via'),
]
const notes = [
  { id: 'n1', workoutId: 'w1', date: '2026-12-08', text: 'Tacche da 20mm pulite', feeling: 4 },
]
const climbs = [
  { id: 'c1', date: '2026-12-08', name: 'Pancia', grade: '6b', style: 'boulder', ascentType: 'flash', location: 'Bside Roma', rating: 3 },
  { id: 'c2', date: '2026-12-08', name: 'Il Tetto', grade: '7a', style: 'sport', ascentType: 'project', location: 'Ferentillo', rating: 5 },
]

async function openProgress(page: Page) {
  await page.clock.setFixedTime(new Date('2026-12-10T10:00:00+01:00'))
  await page.addInitScript((seed) => {
    if (localStorage.getItem('LSDita-workout-store')) return
    localStorage.setItem(
      'LSDita-workout-store',
      JSON.stringify({ state: { programStartDate: null, completedWorkouts: seed.workouts, notes: seed.notes, exerciseNotes: [] }, version: 0 }),
    )
    localStorage.setItem('LSDita-logbook', JSON.stringify({ state: { climbs: seed.climbs }, version: 0 }))
  }, { workouts, notes, climbs })
  await page.goto('#/progress')
}

test('the calendar opens on this month, moves between months and opens a day', async ({ page }) => {
  await openProgress(page)
  const calendar = page.getByTestId('training-calendar')
  const month = calendar.getByTestId('calendar-month')
  await expect(month).toHaveText('Dicembre')

  // Today and the busy days say what they hold
  await expect(calendar.getByTestId('cal-day-2026-12-10')).toHaveAccessibleName(/oggi: riposo/)
  const busy = calendar.getByTestId('cal-day-2026-12-08')
  await expect(busy).toHaveAccessibleName(/2 allenamenti, arrampicata, massimo 6b/)
  // The project (7a) never counts as the day's grade
  await expect(busy).toContainText('6b')
  await expect(busy).not.toContainText('7a')
  await expect(calendar.getByTestId('cal-day-2026-12-07')).toHaveAccessibleName(/1 interrotto/)

  // The legend sits in the card, under the grid: only this month's colours
  const legend = calendar.getByTestId('calendar-legend')
  await expect(legend).toContainText('Forza Dita')
  await expect(legend).toContainText('Trazione + Core')
  await expect(legend).toContainText('Interrotta')
  await expect(legend).not.toContainText('Lead')
  const gridBottom = (await calendar.getByTestId('calendar-grid').boundingBox())!
  expect((await legend.boundingBox())!.y).toBeGreaterThan(gridBottom.y + gridBottom.height - 1)

  // Every day is a real tap target
  const box = (await busy.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(44)
  expect(box.height).toBeGreaterThanOrEqual(44)

  // Back to November and its lead session, then forward again
  await calendar.getByRole('button', { name: 'Mese precedente' }).click()
  await expect(month).toHaveText('Novembre')
  await expect(calendar.getByTestId('cal-day-2026-11-24')).toHaveAccessibleName(/1 allenamento/)
  await calendar.getByRole('button', { name: 'Mese precedente' }).click()
  await expect(month).toHaveText('Ottobre')
  await expect(calendar.getByTestId('calendar-empty')).toBeVisible()
  await calendar.getByRole('button', { name: 'Torna a oggi' }).click()
  await expect(month).toHaveText('Dicembre')
  await expect(calendar.getByRole('button', { name: 'Torna a oggi' })).toHaveCount(0)

  // The day sheet: both sessions with their details, then the climbs
  await calendar.getByTestId('cal-day-2026-12-08').click()
  const sheet = page.getByTestId('calendar-day-sheet')
  await expect(sheet).toContainText('8 dicembre 2026')
  await expect(sheet.getByTestId('day-session')).toHaveCount(2)
  const first = sheet.getByTestId('day-session').first()
  await expect(first).toContainText('Forza dita CR')
  await expect(first).toContainText('Settimana 10')
  await expect(first).toContainText('6/7 esercizi')
  await expect(first).toContainText('41:00')
  await expect(first).toContainText('Forte')
  await expect(first).toContainText('Tacche da 20mm pulite')
  await expect(sheet.getByTestId('day-climb')).toHaveCount(2)
  await expect(sheet.getByTestId('day-climb').first()).toContainText('Progetto')
  await expect(sheet.getByTestId('day-climb').last()).toContainText('Bside Roma')

  await page.getByRole('button', { name: 'Chiudi' }).click()
  await expect(sheet).toHaveCount(0)

  // An empty day says so
  await calendar.getByTestId('cal-day-2026-12-09').click()
  await expect(page.getByTestId('day-empty')).toContainText('Giorno di riposo')
})

test('a swipe changes month', async ({ page }) => {
  await openProgress(page)
  const calendar = page.getByTestId('training-calendar')
  const grid = calendar.getByTestId('calendar-grid')
  const box = (await grid.boundingBox())!
  const y = box.y + box.height / 2
  const swipe = (from: number, to: number) =>
    grid.evaluate(
      (el, { from, to, y }) => {
        const touch = (x: number) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y })
        el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch(from)], changedTouches: [touch(from)] }))
        el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [touch(to)] }))
      },
      { from, to, y },
    )
  await swipe(box.x + box.width - 20, box.x + 20)
  await expect(calendar.getByTestId('calendar-month')).toHaveText('Gennaio')
  await swipe(box.x + 20, box.x + box.width - 20)
  await expect(calendar.getByTestId('calendar-month')).toHaveText('Dicembre')
})
