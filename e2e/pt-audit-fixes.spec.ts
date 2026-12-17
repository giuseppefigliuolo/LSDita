import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/** Bugs found stressing the gym mode (v1.28.0), one case each */

async function pt(page: Page, storage: Record<string, unknown> = {}, time = '2026-12-10T18:00:00') {
  await page.clock.install({ time: new Date(time) })
  await page.addInitScript((storage) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem('LSDita-settings', JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }))
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, JSON.stringify(value))
  }, storage)
}

const kg = (page: Page) => page.getByRole('textbox', { name: 'Chili' })
const reps = (page: Page) => page.getByRole('textbox', { name: 'Ripetizioni' })
const spoken = (page: Page) => page.evaluate(() => window.__spokenTexts ?? [])
const setLog = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-set-log') ?? '{"state":{"entries":[]}}').state.entries as { track: string; sets: unknown[] }[])

test('Info during a set keeps the kilos and reps typed, and counts no rep', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await kg(page).fill('85')
  await reps(page).fill('5')
  const from = (await spoken(page)).length
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Info esercizio: Panca piana' }).click()
    await page.getByRole('button', { name: 'Chiudi info' }).click()
  }
  await expect(kg(page)).toHaveValue('85')
  await expect(reps(page)).toHaveValue('5')
  expect((await spoken(page)).slice(from)).toEqual([])
})

test('an exercise skipped during its rest leaves no rest running into the next one', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  await page.getByRole('button', { name: 'Serie non fatta' }).click()
  await page.getByRole('button', { name: 'Salta', exact: true }).last().click()
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Lat machine' })).toBeVisible()
  const from = (await spoken(page)).length
  await page.clock.runFor(240_000)
  expect((await spoken(page)).slice(from)).not.toContain('Vai!')
  await expect(page.getByRole('button', { name: 'Serie fatta' })).toBeVisible()
})

test('kilos typed, then +: the step goes on top of what was typed', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await kg(page).fill('85')
  await page.getByRole('button', { name: 'Chili: più 2,5' }).click()
  await expect(kg(page)).toHaveValue('87,5')
})

test('a double tap on "Fatto" in a jumpset logs one set, not the partner\'s too', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/a/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('button', { name: 'Serie fatta' }).dblclick()
  // The minute's rest before the partner (the second tap may land on its pause)
  await expect(page.getByRole('timer', { name: /^Recupero/ })).toBeVisible()
  const resume = page.getByRole('button', { name: 'Riprendi' })
  if (await resume.isVisible()) await resume.click()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Spinte con manubri' })).toBeVisible()
  await page.waitForTimeout(500)
  expect((await setLog(page)).map((e) => e.track)).toEqual(['gc-trazioni'])
})

test('a body measure needs its day, and one saved without it no longer blanks Progressi', async ({ page }) => {
  await pt(page, { 'LSDita-body': { state: { entries: [{ id: 'bad', date: '', weightKg: 79 }] }, version: 0 } })
  await page.goto('#/progress')
  await expect(page.getByRole('heading', { name: 'Corpo' })).toBeVisible()
  await page.getByRole('button', { name: '+ Nuova misura' }).click()
  const sheet = page.getByTestId('body-entry-sheet')
  // The picker's "Cancella": an empty date (fill('') can't type one)
  await sheet.locator('input[type="date"]').evaluate((el: HTMLInputElement) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '')
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await sheet.getByPlaceholder('es. 78,5').fill('78,5 kg')
  await expect(sheet.getByText('Scegli il giorno della misura')).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Salva misura' })).toBeDisabled()
})

test('PT mode counts the gym sessions only, not the climbing ones', async ({ page }) => {
  const workout = (id: string, extra: object) => ({
    id, date: '2026-12-08', weekNumber: 1, dayTitle: '', completedAt: '2026-12-08T18:00:00.000Z', durationSeconds: 3600,
    exercisesCompleted: 5, exercisesTotal: 5, skippedExercises: [], ...extra,
  })
  await pt(page, {
    'LSDita-workout-store': {
      state: {
        programStartDates: { chiurazzi_ottobre: '2026-12-08' },
        completedWorkouts: [
          workout('1-a-2026-12-08-1', { programId: 'chiurazzi_ottobre', dayType: 'weights' }),
          workout('9-monday-2026-12-07-1', { programId: 'lead_autumn_2026', dayType: 'lead' }),
          workout('3-tuesday-2026-12-09', { dayType: 'finger_strength' }),
        ],
        notes: [], exerciseNotes: [],
      },
      version: 1,
    },
  })
  await page.goto('#/')
  await expect(page.getByTestId('completed-count')).toContainText('1')
  await page.goto('#/progress')
  await expect(page.getByTestId('gym-totals')).toContainText('1Sessioni')
})

test('Home left open overnight moves to the new week', async ({ page }) => {
  // Started on Wed 4 Nov: Tue 15 Dec is week 6, Wed 16 week 7
  await pt(page, { 'LSDita-workout-store': { state: { programStartDates: { chiurazzi_ottobre: '2026-11-04' }, completedWorkouts: [], notes: [], exerciseNotes: [] }, version: 1 } }, '2026-12-15T22:30:00')
  await page.goto('#/')
  await expect(page.getByTestId('week-number')).toHaveText(/^Settimana 6(?!\d)/)
  await page.clock.setSystemTime(new Date('2026-12-16T08:30:00'))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByTestId('week-number')).toHaveText(/^Settimana 7(?!\d)/)
})

test('a reload on the final screen goes back to the day, not to a new run', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/b/active')
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Salta', exact: true }).click()
    await page.getByRole('button', { name: 'Salta', exact: true }).last().click()
  }
  await expect(page.getByText('Allenamento Completato!')).toBeVisible()
  await page.reload()
  await expect(page).toHaveURL(/#\/workout\/1\/b$/)
})

test("a card start from before the coach wrote it (the climbing app's date) restarts from the first gym set", async ({ page }) => {
  // An update to 1.26 in PT mode gave the card the climbing app's March date: week 38
  await pt(page, {
    'LSDita-workout-store': { state: { programStartDates: { chiurazzi_ottobre: '2026-03-19' }, completedWorkouts: [], notes: [], exerciseNotes: [] }, version: 1 },
    'LSDita-set-log': {
      state: { entries: [{ id: 'gc-panca:1', track: 'gc-panca', exerciseName: 'Panca piana', programId: 'chiurazzi_ottobre', weekNumber: 38, date: '2026-11-26', runId: '1', sets: [{ kg: 80, reps: 8 }] }] },
      version: 0,
    },
  })
  await page.goto('#/')
  // From Thu 26 Nov, 10 Dec is week 3
  await expect(page.getByTestId('week-number')).toHaveText(/^Settimana 3(?!\d)/)
})

test('with many weeks the week picker closes to the week under way', async ({ page }) => {
  await pt(page, { 'LSDita-workout-store': { state: { programStartDates: { chiurazzi_ottobre: '2026-10-21' }, completedWorkouts: [], notes: [], exerciseNotes: [] }, version: 1 } }, '2027-03-10T18:00:00')
  await page.goto('#/settings')
  const toggle = page.getByRole('button', { name: /Settimana attiva · 21/ })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByTestId('week-picker')).toBeHidden()
  await toggle.click()
  await expect(page.getByTestId('week-picker').getByRole('button', { name: '21', exact: true })).toHaveAttribute('aria-pressed', 'true')
})
