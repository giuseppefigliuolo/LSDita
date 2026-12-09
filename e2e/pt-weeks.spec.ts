import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * The weeks of the coach's card: picked by hand they go on by themselves,
 * every program keeps its own start, the last week ends the card, and
 * "Serie" and "Condividi settimana" count the card's week (not Monday to
 * Sunday: a card started on a Wednesday has weeks from Wednesday).
 */

const PT_SETTINGS = { state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }

async function seed(page: Page, items: Record<string, unknown>) {
  await page.addInitScript((items) => {
    if (localStorage.getItem('LSDita-settings')) return
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, JSON.stringify(value))
  }, items)
}

function workout(day: string, date: string, weekNumber: number) {
  return {
    id: `${weekNumber}-${day}-${date}-${Date.parse(date)}`,
    date,
    weekNumber,
    dayType: 'weights',
    dayTitle: day.toUpperCase(),
    completedAt: `${date}T18:00:00.000Z`,
    durationSeconds: 3600,
    exercisesCompleted: 7,
    exercisesTotal: 7,
    skippedExercises: [],
    partial: false,
  }
}

const startDates = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-workout-store') ?? '{}').state?.programStartDates)

test('a week picked by hand is where the card goes on from, a week later the next one', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T10:00:00') })
  await seed(page, { 'LSDita-settings': PT_SETTINGS })
  await page.goto('#/')
  await expect(page.getByText('Pronto per iniziare?')).toBeVisible()

  await page.goto('#/settings')
  const weeks = page.getByTestId('week-picker')
  await expect(weeks.getByRole('button', { name: '1', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await weeks.getByRole('button', { name: '4', exact: true }).click()
  await expect(weeks.getByRole('button', { name: '4', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await startDates(page)).toEqual({ chiurazzi_ottobre: '2026-11-18' })

  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByText(/Settimana 4/).first()).toBeVisible()
  await expect(page.getByText('Pronto per iniziare?')).toHaveCount(0)

  await page.clock.setSystemTime(new Date('2026-12-16T10:00:00'))
  await page.reload()
  await expect(page.getByText(/Settimana 5/).first()).toBeVisible()
})

test('every program keeps its own start: the card starts at week 1 after another program', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T10:00:00') })
  await seed(page, {
    'LSDita-settings': { state: { ptMode: false, selectedProgram: 'margherita' }, version: 0 },
    // Version 0: one start date, Margherita's (the program selected)
    'LSDita-workout-store': {
      state: { programStartDate: '2026-11-04', completedWorkouts: [], notes: [], exerciseNotes: [] },
      version: 0,
    },
  })
  await page.goto('#/settings')
  await page.getByRole('switch', { name: 'Giovanni Chiurazzi PT' }).click()
  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByText(/Settimana 1/).first()).toBeVisible()
  await expect(page.getByText('Pronto per iniziare?')).toBeVisible()
  expect(await startDates(page)).toEqual({ margherita: '2026-11-04' })

  // Back to Margherita's program: still under way (5 weeks in, her last week 4), no "Pronto per iniziare?"
  await page.getByRole('button', { name: 'Impostazioni' }).click()
  await page.getByRole('switch', { name: 'Giovanni Chiurazzi PT' }).click()
  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByText(/Settimana 4/).first()).toBeVisible()
  await expect(page.getByText('Pronto per iniziare?')).toHaveCount(0)
})

test('the last week done ends the card instead of "see you next week"', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T10:00:00') })
  await seed(page, {
    'LSDita-settings': PT_SETTINGS,
    'LSDita-workout-store': {
      state: {
        // Started 6 weeks ago: past the end, the card stays on week 6
        programStartDates: { chiurazzi_ottobre: '2026-10-28' },
        completedWorkouts: [workout('a', '2026-12-02', 6), workout('b', '2026-12-04', 6), workout('c', '2026-12-07', 6)],
        notes: [],
        exerciseNotes: [],
      },
      version: 1,
    },
  })
  await page.goto('#/')
  const next = page.getByTestId('pt-next')
  await expect(next).toContainText('Scheda finita!')
  await expect(next).toContainText('Chiedi a Giovanni Chiurazzi la prossima scheda')
  await expect(next).not.toContainText('settimana prossima')
})

test('"Serie" and "Condividi settimana" count the week of the card, across the weekend', async ({ page }) => {
  // Started Wednesday 2 Dec: week 1 runs to Tuesday 8. Today is Monday 7.
  await page.clock.install({ time: new Date('2026-12-07T20:00:00') })
  const bench = (n: number, date: string) => ({
    id: `gc-panca:${n}`,
    track: 'gc-panca',
    exerciseName: 'Panca piana',
    programId: 'chiurazzi_ottobre',
    weekNumber: 1,
    date,
    runId: String(n),
    sets: [{ kg: 80, reps: 6 }, { kg: 80, reps: 6 }, { kg: 80, reps: 5 }],
  })
  await seed(page, {
    'LSDita-settings': PT_SETTINGS,
    'LSDita-workout-store': {
      state: {
        programStartDates: { chiurazzi_ottobre: '2026-12-02' },
        completedWorkouts: [workout('a', '2026-12-02', 1), workout('b', '2026-12-04', 1), workout('c', '2026-12-07', 1)],
        notes: [],
        exerciseNotes: [],
      },
      version: 1,
    },
    // Bench on Friday: last calendar week, this week of the card
    'LSDita-set-log': { state: { entries: [bench(1, '2026-12-04')] }, version: 0 },
  })
  await page.goto('#/')
  await expect(page.getByTestId('week-sets')).toContainText('3')

  await page.getByRole('button', { name: 'Progressi', exact: true }).click()
  await page.getByRole('button', { name: 'Condividi settimana' }).click()
  const sheet = page.getByTestId('share-week-sheet')
  await expect(sheet).toContainText('Settimana 1 · 2–8 dic')
  await expect(sheet.getByTestId('share-week-image')).toHaveAttribute('alt', 'Riepilogo della settimana 1, 2–8 dic')
})
