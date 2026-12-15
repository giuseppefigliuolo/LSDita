import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const hang = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  description: '',
  equipment: 'hangboard',
  type: 'timed_hang',
  illustration: 'max-hang',
  sets: 1,
  repsPerSet: 1,
  hangTime: 3,
  restBetweenReps: 0,
  restBetweenSets: 0,
  ...extra,
})

const DAY = {
  dayOfWeek: 'monday',
  type: 'finger_strength',
  title: 'Bozze',
  icon: 'hangboard',
  description: '',
  exercises: [hang('draft-one', 'Primo esercizio', { sets: 2, restBetweenSets: 10 }), hang('draft-two', 'Secondo esercizio')],
}

async function seed(page: Page, exerciseNotes: unknown[] = []) {
  await page.addInitScript(
    ({ day, exerciseNotes }) => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem(
        'LSDita-settings',
        JSON.stringify({
          state: { selectedProgram: 'lead_autumn_2026', countdownDuration: 0, dayOverrides: { 'lead_autumn_2026:2:monday': day } },
          version: 0,
        }),
      )
      localStorage.setItem(
        'LSDita-workout-store',
        JSON.stringify({ state: { programStartDate: null, completedWorkouts: [], notes: [], exerciseNotes }, version: 0 }),
      )
    },
    { day: DAY, exerciseNotes },
  )
}

const sheet = (page: Page) => page.getByRole('dialog', { name: /^Note:/ })
const draft = (page: Page) => page.getByPlaceholder(/Fatto con manubrio/)
const closeSheet = (page: Page) => sheet(page).getByRole('button', { name: 'Chiudi' }).click()

/** Exercise notes saved so far, as the store keeps them */
function savedNotes(page: Page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('LSDita-workout-store')
    return (JSON.parse(raw ?? '{}').state?.exerciseNotes ?? []) as { exerciseId: string; text: string }[]
  })
}

test('a half-written note stays with its exercise: the next one starts empty', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await seed(page)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  await page.getByLabel('Aggiungi nota').click()
  await expect(sheet(page)).toHaveAccessibleName('Note: Primo esercizio')
  await draft(page).fill('Bozza del primo')
  await closeSheet(page)
  // Closed and reopened on the same exercise, the draft is still there
  await page.getByLabel('Aggiungi nota').click()
  await expect(draft(page)).toHaveValue('Bozza del primo')
  await closeSheet(page)

  await page.getByLabel('Serie non fatta').click()
  await page.getByRole('button', { name: /^(Salta|Tutto l'esercizio)$/ }).last().click()

  // The second exercise's preview, then its runner: empty both times
  await expect(page.getByRole('heading', { name: 'Secondo esercizio' })).toBeVisible()
  await page.getByLabel('Aggiungi nota').click()
  await expect(sheet(page)).toHaveAccessibleName('Note: Secondo esercizio')
  await expect(draft(page)).toHaveValue('')
  await closeSheet(page)
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(sheet(page)).toHaveCount(0)
  await page.getByLabel('Aggiungi nota').click()
  await expect(sheet(page)).toHaveAccessibleName('Note: Secondo esercizio')
  await expect(draft(page)).toHaveValue('')
  expect(await savedNotes(page)).toEqual([])
})

test('notes open when the exercise ends: the sheet stays on that exercise and saves there', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  await seed(page)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  // Into the second (last) set of the first exercise
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()

  await page.getByLabel('Aggiungi nota').click()
  await draft(page).fill('Ultima serie a fatica')
  // The hang runs out and the runner moves on to the next exercise underneath
  await expect(async () => {
    await page.clock.runFor(1000)
    await expect(page.getByRole('heading', { name: 'Secondo esercizio' })).toBeAttached({ timeout: 200 })
  }).toPass({ timeout: 20_000 })

  await expect(sheet(page)).toHaveAccessibleName('Note: Primo esercizio')
  await expect(draft(page)).toHaveValue('Ultima serie a fatica')
  await sheet(page).getByRole('button', { name: 'Aggiungi', exact: true }).click()
  expect(await savedNotes(page)).toEqual([expect.objectContaining({ exerciseId: 'draft-one', text: 'Ultima serie a fatica' })])
  await closeSheet(page)

  // The second exercise: the sheet doesn't come back by itself, and it is empty
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByLabel('Salta timer')).toBeVisible()
  await expect(sheet(page)).toHaveCount(0)
  await page.getByLabel('Aggiungi nota').click()
  await expect(sheet(page)).toHaveAccessibleName('Note: Secondo esercizio')
  await expect(draft(page)).toHaveValue('')
  await expect(sheet(page).getByText('Nessuna nota per questo esercizio.')).toBeVisible()
})

test('over the info sheet, Esc closes the notes only, Tab stays in them, focus goes back to the info sheet', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await seed(page, [
    { id: 'n1', exerciseId: 'draft-one', date: '2026-11-12', createdAt: '2026-11-12T18:00:00.000Z', text: 'Presa scivolosa' },
  ])
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  await page.getByLabel('Info esercizio: Primo esercizio').click()
  const info = page.getByRole('dialog', { name: /Info esercizio/ })
  await expect(info).toBeVisible()
  const slip = info.getByTestId('latest-note-slip')
  await slip.focus()
  await page.keyboard.press('Enter')
  await expect(sheet(page)).toBeVisible()
  await expect(sheet(page).getByRole('button', { name: 'Chiudi' })).toBeFocused()

  const focusInNotes = () =>
    page.evaluate(() => !!document.activeElement?.closest('[role="dialog"][aria-label^="Note:"]'))
  // Round and round the notes: Tab never reaches the info sheet underneath
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    expect(await focusInNotes()).toBe(true)
  }
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Shift+Tab')
    expect(await focusInNotes()).toBe(true)
  }

  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(info).toBeVisible()
  await expect(slip).toBeFocused()

  // A second Esc is the info sheet's
  await page.keyboard.press('Escape')
  await expect(info).toHaveCount(0)
})

test('Esc closes the notes on the preview too', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await seed(page)
  await page.goto('#/workout/2/monday/active')
  await page.getByLabel('Aggiungi nota').click()
  await expect(sheet(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(page.getByLabel('Aggiungi nota')).toBeFocused()
})
