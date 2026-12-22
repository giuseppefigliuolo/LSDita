import type { Page } from '@playwright/test'
import { expect, PT_SETTINGS, seedStorage, test } from './fixtures'

/**
 * "Registra a mano": a session done without the phone, written down after
 * (the same evening, or a week gone by from Home's arrows), and corrected.
 * Saved, it's a session like a timer's: the day is done, its sets are in the
 * log, a record is celebrated.
 */

type Seed = {
  time: string
  settings: Record<string, unknown>
  startDates?: Record<string, string>
  setLog?: unknown[]
  benchmarks?: unknown
  completedWorkouts?: unknown[]
}

async function seed(page: Page, { time, settings, startDates = {}, setLog = [], benchmarks, completedWorkouts = [] }: Seed) {
  await page.clock.install({ time: new Date(time) })
  await seedStorage(page, settings, {
    'LSDita-workout-store': { state: { programStartDates: startDates, completedWorkouts, notes: [], exerciseNotes: [] }, version: 1 },
    'LSDita-set-log': { state: { entries: setLog, kgSteps: {} }, version: 0 },
    ...(benchmarks ? { 'LSDita-benchmarks': { state: benchmarks, version: 0 } } : {}),
  })
}

type StoredWorkout = { id: string; date: string; weekNumber: number; manual?: boolean; feeling?: number; skippedExercises: string[]; exercises?: { exerciseId: string; setsDone: number; load?: { total: number; planned?: number } }[] }
type StoredEntry = { track: string; date: string; weekNumber: number; runId: string; sets: { kg: number; reps: number }[] }

const workouts = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-workout-store')!).state.completedWorkouts as StoredWorkout[])
const entries = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-set-log')!).state.entries as StoredEntry[])

const card = (page: Page, name: string) => page.getByTestId('manual-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

test("the same evening: today's gym session written down, set 1 carries to the sets after it", async ({ page }) => {
  await seed(page, { time: '2026-12-10T21:00:00', settings: PT_SETTINGS, startDates: { chiurazzi_ottobre: '2026-12-07' } })
  await page.goto('#/workout/1/a')

  const link = page.getByTestId('manual-log-link')
  await expect(link).toContainText('Fatta senza telefono?')
  await link.click()

  await expect(page.getByRole('heading', { name: 'Registra a mano' })).toBeVisible()
  // A "quando vuoi" session of the week under way: today
  await expect(page.getByRole('radio', { name: 'Oggi' })).toHaveAttribute('aria-checked', 'true')

  // Weighted pull-ups start from the card: +10 kg, then set 1 changed to 12 × 9
  const pulls = card(page, 'Trazioni zavorrate')
  await expect(pulls.getByRole('button', { name: /^Serie \d/ })).toHaveText(['S1+10 kg × 10', 'S2+10 kg × 10', 'S3+10 kg × 10'])
  await pulls.getByRole('button', { name: /^Serie 1/ }).click()
  await pulls.getByRole('textbox', { name: 'Chili' }).fill('12')
  await pulls.getByRole('textbox', { name: 'Chili' }).blur()
  await pulls.getByRole('textbox', { name: 'Ripetizioni' }).fill('9')
  await pulls.getByRole('textbox', { name: 'Ripetizioni' }).blur()
  await pulls.getByRole('button', { name: 'OK' }).click()
  await expect(pulls.getByRole('button', { name: /^Serie \d/ })).toHaveText(['S1+12 kg × 9', 'S2+12 kg × 9', 'S3+12 kg × 9'])

  // The last set was a rep short
  await pulls.getByRole('button', { name: /^Serie 3/ }).click()
  await pulls.getByRole('textbox', { name: 'Ripetizioni' }).fill('7')
  await pulls.getByRole('textbox', { name: 'Ripetizioni' }).blur()
  await pulls.getByRole('button', { name: 'OK' }).click()

  // The lunges were skipped
  await page.getByRole('button', { name: 'Affondi posteriori al Multipower: fatto' }).click()
  await expect(page.getByRole('button', { name: 'Affondi posteriori al Multipower: saltato' })).toBeVisible()

  await page.getByRole('radio', { name: /Forte/ }).click()
  await page.getByRole('button', { name: '✓ Salva la sessione' }).click()

  // Back on the day: it's done, the link now corrects it
  await expect(page).toHaveURL(/#\/workout\/1\/a$/)
  await expect(page.getByTestId('manual-log-link')).toContainText('Modifica la sessione')

  const [w] = await workouts(page)
  expect(w).toMatchObject({ date: '2026-12-10', weekNumber: 1, manual: true, feeling: 4, skippedExercises: ['gc-w1-a-affondi'] })
  expect(w.id).toMatch(/^1-a-2026-12-10-\d+$/)
  const log = await entries(page)
  expect(log).toHaveLength(6)
  expect(log.find((e) => e.track === 'gc-trazioni')).toMatchObject({
    date: '2026-12-10',
    weekNumber: 1,
    sets: [{ kg: 12, reps: 9 }, { kg: 12, reps: 9 }, { kg: 12, reps: 7 }],
  })
  expect(log.every((e) => e.runId === log[0].runId)).toBe(true)

  // Home ticks session A off
  await page.goto('#/')
  await expect(page.getByRole('button', { name: /^A: Dorso, spalle e braccia, fatta/ })).toBeVisible()
})

test('a session corrected: it opens as saved, moves to another day, and can be taken out', async ({ page }) => {
  await seed(page, { time: '2026-12-10T21:00:00', settings: PT_SETTINGS, startDates: { chiurazzi_ottobre: '2026-12-07' } })
  await page.goto('#/workout/1/a/log')
  await card(page, 'Spinte con manubri').getByRole('button', { name: /^Serie 2/ }).click()
  await card(page, 'Spinte con manubri').getByRole('textbox', { name: 'Chili' }).fill('26')
  await card(page, 'Spinte con manubri').getByRole('textbox', { name: 'Chili' }).blur()
  await page.getByRole('textbox', { name: "Note sull'allenamento" }).fill('Palestra piena')
  await page.getByRole('button', { name: '✓ Salva la sessione' }).click()
  await expect(page.getByTestId('manual-log-link')).toContainText('Modifica la sessione')

  await page.getByTestId('manual-log-link').click()
  await expect(page.getByRole('heading', { name: 'Modifica la sessione' })).toBeVisible()
  await expect(card(page, 'Spinte con manubri').getByRole('button', { name: /^Serie \d/ })).toHaveText(['S124 kg × 10', 'S226 kg × 10', 'S326 kg × 10'])
  await expect(page.getByRole('textbox', { name: "Note sull'allenamento" })).toHaveValue('Palestra piena')

  // It was yesterday
  await page.getByRole('radio', { name: 'Ieri' }).click()
  await page.getByRole('button', { name: '✓ Salva le modifiche' }).click()
  await expect(page).toHaveURL(/#\/workout\/1\/a$/)

  const saved = await workouts(page)
  expect(saved).toHaveLength(1)
  expect(saved[0].date).toBe('2026-12-09')
  expect(saved[0].id).toMatch(/^1-a-2026-12-09-/)
  const log = await entries(page)
  expect(log).toHaveLength(7)
  expect(new Set(log.map((e) => e.date))).toEqual(new Set(['2026-12-09']))
  const notes = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-workout-store')!).state.notes)
  expect(notes).toEqual([expect.objectContaining({ workoutId: saved[0].id, text: 'Palestra piena' })])

  // Taken out: two taps
  await page.getByTestId('manual-log-link').click()
  await page.getByRole('button', { name: 'Elimina questa sessione' }).click()
  await page.getByRole('button', { name: 'Tocca di nuovo per eliminarla' }).click()
  await expect(page.getByTestId('manual-log-link')).toContainText('Fatta senza telefono?')
  expect(await workouts(page)).toEqual([])
  expect(await entries(page)).toEqual([])
})

test("a week gone by from Home's arrows: its sessions, written down on its last day, back to it after", async ({ page }) => {
  // Started on 26 Nov: on 10 Dec it's week 3
  await seed(page, { time: '2026-12-10T21:00:00', settings: PT_SETTINGS, startDates: { chiurazzi_ottobre: '2026-11-26' } })
  await page.goto('#/')
  await expect(page.getByRole('button', { name: 'Settimana successiva' })).toBeDisabled()
  await page.getByRole('button', { name: 'Settimana precedente' }).click()

  await expect(page.getByRole('heading', { name: 'Settimana 2' })).toBeVisible()
  await expect(page.getByTestId('past-week')).toContainText('3–9 dic')
  // No "Oggi tocca a" in a week gone by; what's not done asks to be written down
  await expect(page.getByTestId('pt-next')).toHaveCount(0)
  await expect(page.getByTestId('pt-week').getByText('Da registrare?')).toHaveCount(3)

  await page.getByRole('button', { name: /^B: Petto, dorsali e femorali/ }).click()
  await expect(page).toHaveURL(/#\/workout\/2\/b$/)
  await page.getByTestId('manual-log-link').click()
  // A "quando vuoi" session of a week gone by: its last day
  await expect(page.getByRole('radio', { name: 'mer 9 dic' })).toHaveCount(0)
  await expect(page.getByLabel('Altro giorno')).toHaveValue('2026-12-09')
  await expect(page.getByRole('radio', { name: 'Ieri' })).toHaveAttribute('aria-checked', 'true')

  // Another day, from the phone's date picker
  await page.getByLabel('Altro giorno').fill('2026-12-05')
  await expect(page.getByText('📅 sab 5 dic')).toBeVisible()
  await page.getByRole('button', { name: '✓ Salva la sessione' }).click()

  await page.getByRole('button', { name: 'Indietro' }).click()
  await expect(page).toHaveURL(/#\/\?week=2$/)
  await expect(page.getByRole('button', { name: /^B: Petto, dorsali e femorali, fatta/ })).toBeVisible()
  const [w] = await workouts(page)
  expect(w).toMatchObject({ date: '2026-12-05', weekNumber: 2 })

  await page.getByRole('button', { name: 'Torna a questa settimana' }).click()
  await expect(page.getByTestId('pt-next')).toBeVisible()
})

test('a record in a session written down is celebrated', async ({ page }) => {
  const history = ['2026-11-12', '2026-11-19', '2026-11-26'].map((date, i) => ({
    id: `gc-trazioni:${i + 1}`,
    track: 'gc-trazioni',
    exerciseName: 'Trazioni zavorrate',
    programId: 'chiurazzi_ottobre',
    weekNumber: 1,
    date,
    runId: String(i + 1),
    sets: [{ kg: 10, reps: 8 }],
  }))
  await seed(page, { time: '2026-12-10T21:00:00', settings: PT_SETTINGS, startDates: { chiurazzi_ottobre: '2026-12-07' }, setLog: history })
  await page.goto('#/workout/1/a/log')
  const pulls = card(page, 'Trazioni zavorrate')
  await pulls.getByRole('button', { name: /^Serie 1/ }).click()
  await pulls.getByRole('textbox', { name: 'Chili' }).fill('15')
  await pulls.getByRole('textbox', { name: 'Chili' }).blur()
  await page.getByRole('button', { name: '✓ Salva la sessione' }).click()

  const poster = page.getByTestId('new-record-celebration')
  await expect(poster).toBeVisible()
  await expect(poster).toContainText('Trazioni zavorrate')
  await poster.click()
  await expect(page).toHaveURL(/#\/workout\/1\/a$/)
})

test('climbing: a hangboard day of last week, on its planned day, with the load as hung and the time estimated', async ({ page }) => {
  await seed(page, {
    time: '2026-12-14T20:00:00',
    settings: { selectedProgram: 'lead_autumn_2026' },
    benchmarks: { results: { lead_autumn_2026: { w0: { cr_open_hand: '60' } } }, bodyweightKg: 68 },
  })
  await page.goto('#/')
  await page.getByRole('button', { name: 'Settimana precedente' }).click()
  await expect(page.getByRole('heading', { name: 'Settimana 10' })).toBeVisible()
  await page.getByRole('button', { name: /Forza · pausa pranzo/ }).click()
  await page.getByTestId('manual-log-link').click()

  // Monday of week 10, the day the program had it
  await expect(page.getByRole('radio', { name: 'lun 7 dic · prevista' })).toHaveAttribute('aria-checked', 'true')

  const hang = page.getByTestId('manual-exercise').first()
  const load = await hang.getByLabel(/^Carico di .*: \d/).textContent()
  await hang.getByRole('button', { name: /^Carico di .*: più$/ }).click()
  await expect(hang.getByText('+1 kg sulla scheda')).toBeVisible()
  await hang.getByRole('button', { name: /^Serie di .*: meno$/ }).click()
  await expect(page.getByTestId('log-estimate')).toContainText('appeso')
  await page.getByRole('button', { name: '✓ Salva la sessione' }).click()

  const [w] = await workouts(page)
  expect(w).toMatchObject({ date: '2026-12-07', weekNumber: 10, manual: true })
  const planned = Number.parseFloat(load!)
  expect(w.exercises?.[0].load).toMatchObject({ total: planned + 1, planned })
  expect(w.exercises?.[0].setsDone).toBeGreaterThan(0)
})

test("climbing: the hangboard load moves by the grip's step, the one picked in \"Il carico di oggi\"", async ({ page }) => {
  await seed(page, {
    time: '2026-12-14T20:00:00',
    settings: { selectedProgram: 'lead_autumn_2026', hangSteps: { 'Trave mano aperta 20 mm': 1.25 } },
    benchmarks: { results: { lead_autumn_2026: { w0: { cr_open_hand: '60' } } }, bodyweightKg: 68 },
  })
  await page.goto('#/workout/10/monday/log')
  const hang = page.getByTestId('manual-exercise').first()
  await hang.getByRole('button', { name: /^Carico di .*: più$/ }).click()
  await hang.getByRole('button', { name: /^Carico di .*: più$/ }).click()
  await expect(hang.getByText('+2,5 kg sulla scheda')).toBeVisible()
  await hang.getByRole('button', { name: /^Carico di .*: meno$/ }).click()
  await expect(hang.getByText('+1,25 kg sulla scheda')).toBeVisible()
})

test('the 50th session written down gets the milestone stamp, a correction does not', async ({ page }) => {
  const old = Array.from({ length: 49 }, (_, i) => ({
    id: `old-${i}`, date: '2026-11-01', weekNumber: 1, dayType: 'finger_strength', dayTitle: 'Forza',
    completedAt: '2026-11-01T12:00:00.000Z', durationSeconds: 900, exercisesCompleted: 1,
    exercisesTotal: 1, skippedExercises: [], partial: false,
  }))
  await seed(page, { time: '2026-12-10T21:00:00', settings: PT_SETTINGS, startDates: { chiurazzi_ottobre: '2026-12-07' }, completedWorkouts: old })
  await page.goto('#/workout/1/a/log')
  await page.getByRole('button', { name: '✓ Salva la sessione' }).click()

  const poster = page.getByTestId('milestone-celebration')
  await expect(poster).toBeVisible()
  await expect(poster).toContainText('50 allenamenti completati')
  expect(await page.evaluate(() => window.__spokenTexts ?? [])).toContain('Alé! 50 allenamenti!')
  await poster.click()
  await expect(page).toHaveURL(/#\/workout\/1\/a$/)
  // Back on the session (its page in place) before opening it again
  await expect(page.getByTestId('manual-log-link')).toBeVisible()

  // Corrected, it is still the 50th: no second stamp
  await page.goto('#/workout/1/a/log')
  await page.getByRole('button', { name: '✓ Salva le modifiche' }).click()
  await expect(page).toHaveURL(/#\/workout\/1\/a$/)
  await expect(poster).toHaveCount(0)
})

/**
 * "Registra a mano" estimates the session as the day page does (1.52.1): the
 * warm-ups and the rests counted, and the lifts whose warm-up is switched off
 * left without it (1.52.0). The coach's day B, written down as planned: its
 * warm-ups are about 12 minutes, "~65′" on, "~50′" off.
 */
async function dayAndLogEstimates(page: Page) {
  await seed(page, { time: '2026-12-10T21:00:00', settings: PT_SETTINGS, startDates: { chiurazzi_ottobre: '2026-12-07' } })
  await page.goto('#/workout/1/b')
  const start = page.getByRole('button', { name: /Inizia allenamento/ })
  await expect(start).toContainText(/· ~\d/)
  const day = (await start.textContent())!.match(/~\d+(?:h(?: \d+′)?|′)/)![0]
  await page.getByTestId('manual-log-link').click()
  await expect(page.getByRole('heading', { name: 'Registra a mano' })).toBeVisible()
  return { day, log: page.getByTestId('log-estimate') }
}

test.describe('the estimate of a session written down, as on the day page', () => {
  test.describe('every warm-up on', () => {
    test.use({ liftWarmupOff: null })

    test('the same estimate as the day page', async ({ page }) => {
      const { day, log } = await dayAndLogEstimates(page)
      await expect(log).toContainText(`Stima: ${day} di sessione`)
    })
  })

  // e2e/fixtures.ts: every lift of the built-in programs has its warm-up off
  test('every warm-up switched off: left out, the same estimate as the day page', async ({ page }) => {
    const { day, log } = await dayAndLogEstimates(page)
    await expect(log).toContainText(`Stima: ${day} di sessione`)
  })
})
