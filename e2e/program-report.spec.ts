import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * "Il bilancio" of the Lead program (5 Oct – 20 Dec): on the Home in its
 * last two weeks, then tests, lifts, hangboard and climbs from the start,
 * "E adesso" and the poster to share.
 */

async function seed(page: Page) {
  await page.clock.install({ time: new Date('2026-12-11T18:00:00') })
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-set-log')) return
    const pullups = (date: string, kg: number) => ({
      id: `p:${date}`, track: 'lead_autumn_2026-trazioni-zavorrate', exerciseName: 'Trazioni zavorrate',
      programId: 'lead_autumn_2026', weekNumber: 1, date, runId: date, sets: [{ kg, reps: 5 }, { kg, reps: 5 }],
    })
    localStorage.setItem('LSDita-set-log', JSON.stringify({ state: { entries: [pullups('2026-10-13', 8), pullups('2026-11-24', 14), pullups('2026-12-08', 12)] }, version: 0 }))
    const trave = (id: string, date: string, total: number) => ({
      id, date, weekNumber: 1, programId: 'lead_autumn_2026', dayType: 'finger_strength', dayTitle: 'Forza',
      completedAt: `${date}T12:30:00.000Z`, durationSeconds: 1500, hangSeconds: 300, exercisesCompleted: 1, exercisesTotal: 1,
      skippedExercises: [], partial: false,
      exercises: [{ exerciseId: 'la-s1-trave-oh', name: 'Trave mano aperta 20 mm', setsDone: 3, setsPlanned: 3, load: { total, offload: 67 - total } }],
    })
    localStorage.setItem('LSDita-workout-store', JSON.stringify({
      state: { programStartDate: null, completedWorkouts: [trave('a', '2026-10-12', 62), trave('b', '2026-11-23', 68), trave('c', '2026-12-07', 59)], notes: [], exerciseNotes: [] },
      version: 1,
    }))
    localStorage.setItem('LSDita-logbook', JSON.stringify({
      state: { climbs: [
        { id: 'x', date: '2026-09-20', name: 'Vecchia', grade: '6a+', style: 'sport', ascentType: 'redpoint', location: 'Ferentillo', rating: 3 },
        { id: 'y', date: '2026-11-15', name: 'Nuova', grade: '6b', style: 'sport', ascentType: 'redpoint', location: 'Ferentillo', rating: 4 },
      ] },
      version: 0,
    }))
  })
}

test('the Home offers the bilancio in the last weeks, and it compares the start with the best', async ({ page }) => {
  await seed(page)
  await page.goto('#/')
  await expect(page.getByTestId('report-card')).toContainText('Finisce il 20 dic')
  await page.getByRole('button', { name: 'Guarda il bilancio' }).click()

  const report = page.getByTestId('program-report')
  await expect(report).toContainText('5 ott – 20 dic')
  await expect(page.getByTestId('report-max')).toContainText('6b')
  await expect(page.getByTestId('report-max')).toContainText('Nuovo max!')
  // CR mano aperta: week 0 69,5 → deload 74 (the program's own results)
  await expect(report.getByTestId('report-row').filter({ hasText: 'CR mano aperta' })).toContainText('69,5 kg → 74 kg')
  // Pull-ups to their best (14), not the easier last week (12)
  await expect(report.getByTestId('report-row').filter({ hasText: 'Trazioni zavorrate' })).toContainText('+8 kg × 5 → +14 kg × 5+6 kg')
  await expect(report.getByTestId('report-row').filter({ hasText: 'Trave mano aperta' })).toContainText('62 kg → 68 kg+6 kg')
  await expect(page.getByTestId('report-next')).toContainText('Mezza presa')

  await page.getByRole('button', { name: 'Condividi il bilancio' }).click()
  await expect(page.getByTestId('share-report-image')).toBeVisible()
})

test('Progressi links to the bilancio; PT mode has neither the link nor the Home card', async ({ page }) => {
  await seed(page)
  await page.goto('#/progress')
  await page.getByTestId('report-link').click()
  await expect(page.getByTestId('program-report')).toBeVisible()

  await page.evaluate(() =>
    localStorage.setItem('LSDita-settings', JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 })),
  )
  await page.goto('#/progress')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Progressi' })).toBeVisible()
  await expect(page.getByTestId('report-link')).toHaveCount(0)
  await page.goto('#/')
  await expect(page.getByTestId('report-card')).toHaveCount(0)
})
