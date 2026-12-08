import { expect, test } from './fixtures'

const START = new Date('2026-12-04T10:00:00+01:00')

async function freezeAtSeedTime(page: import('@playwright/test').Page) {
  await page.clock.install({ time: START })
  await page.clock.pauseAt(new Date(START.getTime() + 60_000))
}

test('a saved free-timer preset can be applied and deleted', async ({ page }) => {
  await freezeAtSeedTime(page)
  await page.addInitScript(() => {
    localStorage.setItem('LSDita-settings', JSON.stringify({
      state: { timerConfig: { reps: 6, workTime: 9, restTime: 4 } },
      version: 0,
    }))
  })
  await page.goto('#/timer')

  const saved = page.getByRole('button', { name: /6 rep · 9s\/4s/ })
  await expect(page.getByRole('button', { name: 'Salva preset 6×9/4' })).toBeVisible()
  await page.getByRole('button', { name: 'Salva preset 6×9/4' }).click()
  await expect(saved).toBeVisible()

  await page.getByRole('button', { name: /7\/3 Standard/ }).click()
  await saved.click()
  await expect(page.getByText('01:14')).toBeVisible()

  await page.getByRole('button', { name: 'Elimina preset 6×9/4' }).click()
  await expect(saved).toHaveCount(0)
})

test('the workout preview shows the last completed performance for the same exercise', async ({ page }) => {
  await freezeAtSeedTime(page)
  await page.addInitScript(() => {
    localStorage.setItem('LSDita-workout-store', JSON.stringify({
      state: {
        programStartDate: null,
        completedWorkouts: [{
          id: 'previous', date: '2026-11-30', weekNumber: 1, dayType: 'finger_strength',
          dayTitle: 'Precedente', completedAt: '2026-11-30T11:00:00.000Z', durationSeconds: 100,
          exercisesCompleted: 1, exercisesTotal: 1, skippedExercises: [], partial: false, feeling: 4,
          exercises: [{ exerciseId: 'la-s1-trave-hc', name: 'Trave semi-arcuata 20 mm', setsDone: 4, setsPlanned: 5, load: { total: 70, offload: 8 } }],
        }],
        notes: [], exerciseNotes: [],
      },
      version: 0,
    }))
  })
  await page.goto('#/workout/2/monday/active')

  const last = page.getByTestId('last-time')
  await expect(last).toBeVisible()
  await expect(last.getByText(/L'ultima volta: 4 giorni fa, togli 8 kg, 4\/5 serie, 🔥 Forte/)).toBeAttached()
})

test('the guided load test records a held result and offers a heavier retry', async ({ page }) => {
  await freezeAtSeedTime(page)
  await page.addInitScript(() => {
    localStorage.setItem('LSDita-benchmarks', JSON.stringify({
      state: { results: { lead_autumn_2026: { w0: { cr_half_crimp: '55' } } }, bodyweightKg: null },
      version: 0,
    }))
  })
  await page.goto('#/tests')

  await page.getByRole('button', { name: /Settimana 0/ }).click()
  const firstTest = page.locator('div.px-4.py-3', { has: page.getByText('CR semi-arcuata 20 mm', { exact: true }) })
  const guided = firstTest.getByRole('button', { name: 'Fai il test guidato' })
  await guided.click()
  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible()
  await page.getByRole('button', { name: 'Carico totale: più mezzo chilo' }).click()
  await expect(page.getByText('55,5 kg', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Inizia' }).click()
  const prep = page.getByRole('timer', { name: /^Preparati,/ })
  const work = page.getByRole('timer', { name: /^Esecuzione,/ })
  await expect(prep).toBeVisible()

  for (let step = 0; step < 40 && !(await work.isVisible()); step++) {
    await page.clock.runFor(250)
    await expect(prep.or(work)).toBeVisible()
  }
  await expect(work).toBeVisible()

  const verdict = page.getByText('Tenuto?')
  for (let step = 0; step < 64 && !(await verdict.isVisible()); step++) {
    await page.clock.runFor(250)
    await expect(work.or(verdict)).toBeVisible()
  }
  await expect(verdict).toBeVisible()

  await page.getByRole('button', { name: 'Sì', exact: true }).click()
  await expect(page.getByText('Salvato!')).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-benchmarks')!).state.results.lead_autumn_2026.w0.cr_half_crimp)).toBe('55.5')
  await expect(page.getByRole('button', { name: /Più carico/ })).toBeVisible()
  await page.getByRole('button', { name: /Più carico/ }).click()
  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible()
  await expect(page.getByText('58 kg', { exact: true })).toBeVisible()
})
