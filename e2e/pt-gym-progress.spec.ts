import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import type { TrainingProgram } from '../src/types'
import { expect, test } from './fixtures'

/**
 * v1.27 in PT mode: the coach's rep range on screen while you lift, the card
 * that goes on past its last week, "Com'è andata" at the end of a session,
 * "Andamento" in a lift's history, and Progressi counted in the gym's terms
 * (sessions, sets, volume, records; Carichi by A, B, C).
 */

const PT_SETTINGS = { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }

const CARD: TrainingProgram = JSON.parse(
  readFileSync(new URL('../src/data/training-program-chiurazzi-ottobre.json', import.meta.url), 'utf8'),
)

interface Seed {
  settings?: Record<string, unknown>
  start?: string
  workouts?: unknown[]
  entries?: unknown[]
}

async function seed(page: Page, { settings = {}, start, workouts = [], entries = [] }: Seed) {
  await page.addInitScript(
    ({ settings, start, workouts, entries }) => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem('LSDita-settings', JSON.stringify({ state: settings, version: 0 }))
      localStorage.setItem(
        'LSDita-workout-store',
        JSON.stringify({
          state: { programStartDates: start ? { chiurazzi_ottobre: start } : {}, completedWorkouts: workouts, notes: [], exerciseNotes: [] },
          version: 1,
        }),
      )
      localStorage.setItem('LSDita-set-log', JSON.stringify({ state: { entries, kgSteps: {} }, version: 0 }))
    },
    { settings: { ...PT_SETTINGS, ...settings }, start, workouts, entries },
  )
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

/** A session of a lift: run `runId` on `date`, week `weekNumber` */
function lift(track: string, name: string, runId: number, date: string, sets: { kg: number; reps: number }[], weekNumber = runId) {
  return { id: `${track}:${runId}`, track, exerciseName: name, programId: 'chiurazzi_ottobre', weekNumber, date, runId: String(runId), sets }
}

/** Bench press on four Wednesdays at 80 kg, adding reps */
const BENCH = [
  lift('gc-panca', 'Panca piana', 1, '2026-11-11', [{ kg: 80, reps: 6 }, { kg: 80, reps: 6 }]),
  lift('gc-panca', 'Panca piana', 2, '2026-11-18', [{ kg: 80, reps: 7 }, { kg: 80, reps: 6 }]),
  lift('gc-panca', 'Panca piana', 3, '2026-11-25', [{ kg: 80, reps: 8 }, { kg: 80, reps: 7 }]),
  lift('gc-panca', 'Panca piana', 4, '2026-12-02', [{ kg: 82.5, reps: 8 }, { kg: 82.5, reps: 6 }]),
]

test.describe('the rep range while you lift', () => {
  test.use({ viewport: { width: 320, height: 568 } })

  test('says the range as the coach writes it, the reps to log big and whole on a 320px phone', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-09T18:00:00') })
    await seed(page, { start: '2026-12-09' })
    await page.goto('#/workout/1/a/active')
    await page.getByRole('button', { name: /^Inizia/ }).click()

    // Weighted pull-ups, 3×8–10: the big number is the reps to log, changed
    // where it's read; the range is said once, under the weight, as written
    await expect(page.getByText('Obiettivo 8–10', { exact: true })).toBeVisible()
    // The log starts from the top of the range
    const reps = page.getByRole('textbox', { name: 'Ripetizioni' })
    await expect(reps).toHaveValue('10')
    // −, the number and + all on the screen
    for (const control of [page.getByRole('button', { name: 'Meno ripetizioni' }), reps, page.getByRole('button', { name: 'Più ripetizioni' })]) {
      const box = (await control.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(320)
    }
  })
})

test('past its last week the card goes on, repeating the last one', async ({ page }) => {
  // Week 1 began on 21 Oct: 9 Dec is week 8 of a 6-week card
  await page.clock.install({ time: new Date('2026-12-09T10:00:00') })
  await seed(page, { start: '2026-10-21' })
  await page.goto('#/')
  await expect(page.getByText('Settimana 8').first()).toBeVisible()
  await expect(page.getByText('Oltre la scheda')).toBeVisible()
  await expect(page.getByTestId('pt-next')).toContainText('Oggi tocca a')

  await page.getByRole('button', { name: 'Allenati' }).click()
  await expect(page.getByText('Workout non trovato')).toHaveCount(0)
  await expect(page.getByText('Trazioni zavorrate').first()).toBeVisible()

  await page.goto('#/settings')
  const weeks = page.getByTestId('week-picker')
  await expect(weeks.getByRole('button', { name: '8', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(/Dopo la settimana 6 la scheda continua/)).toBeVisible()
})

test('the last week done closes the progression, not the card', async ({ page }) => {
  // Week 6 is 2–8 Dec; A, B and C done
  await page.clock.install({ time: new Date('2026-12-07T20:00:00') })
  await seed(page, {
    start: '2026-10-28',
    workouts: [workout('a', '2026-12-02', 6), workout('b', '2026-12-04', 6), workout('c', '2026-12-07', 6)],
  })
  await page.goto('#/')
  const next = page.getByTestId('pt-next')
  await expect(next).toContainText('Progressione completata!')
  await expect(next).toContainText('Dalla prossima si ripete l\'ultima')
  await expect(next).not.toContainText('Scheda finita!')

  // A week later: week 7, the sessions to do again
  await page.clock.setSystemTime(new Date('2026-12-09T10:00:00'))
  await page.reload()
  await expect(page.getByText('Settimana 7').first()).toBeVisible()
  await expect(page.getByTestId('pt-next')).toContainText('Oggi tocca a')
})

test('"Com\'è andata" sets every lift of the session against the last time', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T18:00:00') })
  // B of week 5 cut to bench and lat machine, one set each, as the day editor saves an edit
  const b = CARD.weeks[4].days.find((d) => d.dayOfWeek === 'b')!
  const shortB = { ...b, exercises: b.exercises.slice(0, 2).map((e) => ({ ...e, sets: 1 })) }
  await seed(page, {
    start: '2026-11-11',
    settings: { dayOverrides: { 'chiurazzi_ottobre:5:b': shortB } },
    entries: [...BENCH, lift('gc-lat-machine', 'Lat machine', 4, '2026-12-02', [{ kg: 90, reps: 6 }])],
  })
  await page.goto('#/workout/5/b/active')
  for (const [kg, reps] of [['85', '8'], ['90', '6']]) {
    await page.getByRole('button', { name: /^Inizia/ }).click()
    await page.getByRole('textbox', { name: 'Chili' }).fill(kg)
    await page.getByRole('textbox', { name: 'Ripetizioni' }).fill(reps)
    await page.getByRole('textbox', { name: 'Ripetizioni' }).press('Enter')
    await page.getByRole('button', { name: 'Serie fatta' }).click()
    // 85 × 8 on the bench's 5th day is a record: its poster closes on a tap
    const poster = page.getByTestId('new-record-celebration')
    if (kg === '85') {
      await expect(poster).toBeVisible()
      await poster.click()
    }
  }

  const card = page.getByTestId('session-lifts')
  await expect(card).toContainText('Com\'è andata')
  await expect(card.getByTestId('session-records')).toHaveText('🏆 1 record')
  const rows = card.getByTestId('session-lift')
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(0)).toContainText('Panca piana')
  await expect(rows.nth(0)).toContainText('85 kg × 8')
  await expect(rows.nth(0)).toContainText('prima 82,5 kg × 8')
  await expect(rows.nth(0).getByTestId('change-pill')).toHaveText('+2,5 kg')
  await expect(rows.nth(0).getByRole('img', { name: 'Record' })).toBeVisible()
  await expect(rows.nth(1)).toContainText('prima 90 kg × 6')
  await expect(rows.nth(1).getByTestId('change-pill')).toContainText('=')
})

test('"Andamento": the heaviest set and the estimated max of every session, explained', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T18:00:00') })
  await seed(page, { start: '2026-11-11', entries: BENCH })
  await page.goto('#/progress')
  await page.getByRole('button', { name: 'Panca piana: storico e correzioni' }).click()
  const sheet = page.getByTestId('lift-history-sheet')
  const chart = sheet.getByTestId('lift-chart')
  await expect(chart).toBeVisible()
  // It starts on the latest session
  const readout = chart.getByTestId('lift-chart-readout')
  await expect(readout).toContainText('2 dic · sett. 4')
  await expect(readout).toContainText('Carico 82,5 kg × 8')
  // 82,5 × (1 + 8/30) = 104,5
  await expect(readout).toContainText('Massimale stimato 104,5 kg')
  await expect(chart).toContainText('i kg della serie più pesante di ogni sessione')
  await expect(chart).toContainText('i kg che alzeresti per una sola ripetizione')

  // A tap on the left edge reads the first session; the arrows move from there
  const plot = chart.getByRole('img')
  // A locator click waits for the sheet to stop sliding up; a raw mouse click could land under the plot
  const box = (await plot.boundingBox())!
  await plot.click({ position: { x: 40, y: box.height / 2 } })
  await expect(readout).toContainText('11 nov · sett. 1')
  await expect(readout).toContainText('Carico 80 kg × 6')
  await plot.press('ArrowRight')
  await expect(readout).toContainText('18 nov · sett. 2')
})

test('one session is not a line yet', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T18:00:00') })
  await seed(page, { start: '2026-11-11', entries: BENCH.slice(0, 1) })
  await page.goto('#/progress')
  await page.getByRole('button', { name: 'Panca piana: storico e correzioni' }).click()
  await expect(page.getByTestId('lift-chart-empty')).toHaveText('Il grafico parte dalla seconda sessione.')
})

test('Progressi counts the gym: sessions, sets, volume, records; Carichi by A, B, C', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T18:00:00') })
  await seed(page, {
    start: '2026-11-11',
    workouts: [workout('b', '2026-11-11', 1), workout('b', '2026-11-18', 2)],
    entries: [
      ...BENCH,
      lift('gc-trazioni', 'Trazioni zavorrate', 5, '2026-12-07', [{ kg: 10, reps: 10 }]),
      lift('gc-trazioni', 'Trazioni zavorrate', 6, '2026-12-09', [{ kg: 12.5, reps: 8 }]),
    ],
  })
  await page.goto('#/progress')
  const totals = page.getByTestId('gym-totals')
  await expect(totals).toContainText('Sessioni')
  // 8 bench sets and 2 of pull-ups: 80 × (6+6+7+6+8+7) + 82,5 × (8+6) + 10×10 + 12,5×8 = 4555 kg
  await expect(totals).toContainText('10Serie')
  await expect(totals).toContainText('4,6 tVolume')
  await expect(totals).not.toContainText('Tempo totale')

  const carichi = page.getByTestId('lifts-progress')
  const rows = carichi.getByRole('button', { name: /storico e correzioni/ })
  // The card's order: A's pull-ups before B's bench, whatever was done last
  await expect(rows).toHaveText([/Trazioni zavorrate/, /Panca piana/])
  // Last session against the one before
  await expect(rows.nth(0).getByTestId('change-pill')).toHaveText('+2,5 kg')
  await expect(rows.nth(1).getByTestId('change-pill')).toHaveText('+2,5 kg')

  const filters = carichi.getByTestId('lift-filters')
  await expect(filters.getByRole('button')).toHaveText(['Tutti', 'A', 'B'])
  await filters.getByRole('button', { name: 'B: Petto, dorsali e femorali' }).click()
  await expect(filters.getByRole('button', { name: 'B: Petto, dorsali e femorali' })).toHaveAttribute('aria-pressed', 'true')
  await expect(carichi.getByTestId('lift-filter-title')).toHaveText('Petto, dorsali e femorali')
  await expect(rows).toHaveText([/Panca piana/])
  await filters.getByRole('button', { name: 'Tutti' }).click()
  await expect(rows).toHaveCount(2)
})
