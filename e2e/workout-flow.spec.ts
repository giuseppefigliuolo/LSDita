import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const MIXED_DAY = {
  dayOfWeek: 'monday',
  type: 'finger_strength',
  title: 'Test flussi timer',
  icon: 'hangboard',
  description: '',
  exercises: [
    {
      id: 'flow-hang',
      name: 'Trave con pausa',
      description: 'Tieni 10 secondi con calma.',
      equipment: 'hangboard',
      type: 'timed_hang',
      illustration: 'max-hang',
      sets: 3,
      repsPerSet: 1,
      hangTime: 10,
      restBetweenReps: 0,
      restBetweenSets: 20,
      canFinishEarly: true,
    },
    {
      id: 'flow-reps',
      name: 'Trazioni a sbarra',
      description: 'Trazioni pulite.',
      equipment: 'pull_up_bar',
      type: 'reps',
      illustration: 'pullups',
      sets: 2,
      repsPerSet: 5,
      hangTime: 0,
      restBetweenReps: 0,
      restBetweenSets: 15,
    },
  ],
}

async function seedShortDay(page: Page, day = MIXED_DAY) {
  await page.addInitScript((d) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({
        state: {
          selectedProgram: 'lead_autumn_2026',
          countdownDuration: 3,
          dayOverrides: { 'lead_autumn_2026:2:monday': d },
        },
        version: 0,
      }),
    )
  }, day)
}

const spoken = (page: Page) => page.evaluate(() => window.__spokenTexts ?? [])

test('pausing mid-hang re-enters via countdown, while pausing a rest resumes directly', async ({ page }) => {
  await seedShortDay(page)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  // Skip initial countdown to enter the hang
  await expect(page.getByText('Preparati', { exact: true })).toBeVisible()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()

  // Pause mid-hang -> Riprendi must restart via "Preparati!" countdown
  await page.getByLabel('Pausa', { exact: true }).click()
  await expect(page.getByText('In pausa')).toBeVisible()
  const beforeResume = (await spoken(page)).length
  await page.getByLabel('Riprendi', { exact: true }).click()
  await expect(page.getByText('Preparati', { exact: true })).toBeVisible()
  expect((await spoken(page)).slice(beforeResume)).toEqual(['Preparati!'])

  // Skip countdown and hang to reach set_rest
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()

  // Pause during rest -> Riprendi goes straight back to Recupero without countdown
  await page.getByLabel('Pausa', { exact: true }).click()
  await expect(page.getByText('In pausa')).toBeVisible()
  const restResumeFrom = (await spoken(page)).length
  await page.getByLabel('Riprendi', { exact: true }).click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()
  expect((await spoken(page)).slice(restResumeFrom)).toEqual([])
})

test('opening info mid-timer pauses the session and closing it resumes', async ({ page }) => {
  await seedShortDay(page)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Info esercizio: Trave con pausa' }).click()
  const dialog = page.getByRole('dialog', { name: 'Info esercizio: Trave con pausa' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Timer in pausa')).toBeVisible()
  await expect(dialog.getByText('Tieni 10 secondi con calma.')).toBeVisible()

  await dialog.getByRole('button', { name: 'Riprendi' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('Preparati', { exact: true })).toBeVisible()
})

test('canFinishEarly and reps exercises complete accurately into the workout summary', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  await seedShortDay(page)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  // Complete set 1 -> enter set_rest where "Ho finito" is offered
  await page.getByLabel('Salta timer').click()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Ho finito' }).click()
  await expect(page.getByText('Esercizio finito?')).toBeVisible()
  await page.getByRole('button', { name: 'Completato' }).click()

  // Advance past exercise_complete overlay into exercise 2 (reps)
  await expect(page.getByLabel('Passa al prossimo esercizio')).toBeVisible()
  await page.getByLabel('Passa al prossimo esercizio').click()
  await expect(page.getByText('Esercizio 2 di 2')).toBeVisible()
  await page.getByRole('button', { name: /^Inizia/ }).click()

  // Reps view: tap Allez for set 1 -> rest -> skip rest -> Allez for set 2 -> workout complete
  await expect(page.getByText('Ripetizioni')).toBeVisible()
  await page.getByLabel('Serie fatta').click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Ripetizioni')).toBeVisible()
  await page.getByLabel('Serie fatta').click()

  await expect(page.getByText('Allenamento Completato!')).toBeVisible()
  await expect(page.getByText('2/2')).toBeVisible()
  await page.getByRole('button', { name: 'Salva' }).click()
  await expect(page).toHaveURL(/#\/$/)

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-workout-store')!).state)
  expect(stored.completedWorkouts[0]).toMatchObject({
    exercisesCompleted: 2,
    exercisesTotal: 2,
    skippedExercises: [],
    partial: false,
  })
})

test('exercise notes can be added, edited and deleted from preview and persist', async ({ page }) => {
  await seedShortDay(page)
  await page.goto('#/workout/2/monday/active')

  await page.getByLabel('Aggiungi nota').click()
  // The latest note also shows on the preview's slip: look inside the sheet
  const sheet = page.getByRole('dialog', { name: 'Note: Trave con pausa' })
  await expect(sheet.getByText('Nessuna nota per questo esercizio.')).toBeVisible()

  await page.getByPlaceholder(/Fatto con manubrio/).fill('Prima nota')
  await page.getByRole('button', { name: 'Aggiungi', exact: true }).click()
  await expect(sheet.getByText('Prima nota')).toBeVisible()

  await page.getByLabel('Modifica', { exact: true }).click()
  await page.locator('textarea').first().fill('Nota modificata')
  await page.getByRole('button', { name: 'Salva' }).click()
  await expect(sheet.getByText('Nota modificata')).toBeVisible()

  await page.getByRole('button', { name: 'Elimina' }).click()
  await page.getByRole('button', { name: 'Elimina' }).last().click()
  await expect(sheet.getByText('Nessuna nota per questo esercizio.')).toBeVisible()

  await page.getByPlaceholder(/Fatto con manubrio/).fill('Nota finale')
  await page.getByRole('button', { name: 'Aggiungi', exact: true }).click()
  await page.getByRole('button', { name: 'Chiudi' }).last().click()

  await expect(page.getByLabel('Visualizza 1 note')).toBeVisible()
  const notes = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-workout-store')!).state.exerciseNotes)
  expect(notes).toHaveLength(1)
  expect(notes[0]).toMatchObject({ exerciseId: 'flow-hang', text: 'Nota finale' })
})

test('Ricomincia clears a saved checkpoint and restarts from exercise 1', async ({ page }) => {
  await seedShortDay(page)
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-session-progress')) return
    localStorage.setItem(
      'LSDita-session-progress',
      JSON.stringify({
        state: {
          sessions: {
            'lead_autumn_2026:2:monday': {
              exerciseIds: ['flow-hang', 'flow-reps'],
              exerciseIndex: 1,
              currentSet: 1,
              overrides: {},
              skippedExercises: [],
              completedExercises: 1,
              elapsedSeconds: 45,
              startedAt: 1000,
              dateStr: '2026-10-12',
              updatedAt: '2026-10-12T10:00:00.000Z',
            },
          },
        },
        version: 0,
      }),
    )
  })

  await page.goto('#/workout/2/monday')
  await expect(page.getByRole('button', { name: /Riprendi · 2\/2/ })).toBeVisible()
  await page.getByRole('button', { name: 'Ricomincia' }).click()

  await expect(page.getByText('Esercizio 1 di 2')).toBeVisible()
  const sessions = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-session-progress')!).state.sessions)
  expect(sessions).toEqual({})
})
