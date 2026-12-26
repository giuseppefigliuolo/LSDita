import type { Page } from '@playwright/test'
import { expect, seedStorage, test } from './fixtures'

/**
 * v1.52.2: Progressi → Carichi for a lift that never had kilos. History
 * buttons and their aria-labels say the reps (or "corpo libero" on
 * pull-ups), never "0 kg". From the second session the chart follows the
 * reps, with no estimated max. A lift that did have kilos still shows
 * load and estimated max. liftSetText itself is already in setLog.test.ts;
 * the Andamento of a loaded lift is already in pt-gym-progress.spec.ts.
 */

const PUSHUPS = 'lead_autumn_2026-piegamenti-con-piedi-rialzati'
const PULLUPS = 'lead_autumn_2026-trazioni-zavorrate'
const RAISES = 'lead_autumn_2026-alzate-laterali-con-manubri'

function session(
  track: string,
  name: string,
  runId: number,
  date: string,
  sets: { kg: number; reps: number }[],
  weekNumber = runId,
) {
  return {
    id: `${track}:${runId}`,
    track,
    exerciseName: name,
    programId: 'lead_autumn_2026',
    weekNumber,
    date,
    runId: String(runId),
    sets,
  }
}

async function seed(page: Page, entries: unknown[]) {
  await page.clock.install({ time: new Date('2026-12-16T10:00:00+01:00') })
  await seedStorage(
    page,
    { selectedProgram: 'lead_autumn_2026' },
    { 'LSDita-set-log': { state: { entries, kgSteps: {} }, version: 0 } },
  )
}

async function openLift(page: Page, name: string) {
  await page.goto('#/progress')
  await expect(page.getByRole('heading', { name: 'Progressi' })).toBeVisible()
  await page.getByRole('button', { name: `${name}: storico e correzioni` }).click()
  const sheet = page.getByTestId('lift-history-sheet')
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('heading', { name, exact: true })).toBeVisible()
  return sheet
}

const PUSHUP_SESSIONS = [
  session(PUSHUPS, 'Piegamenti con piedi rialzati', 1, '2026-12-09', [
    { kg: 0, reps: 16 },
    { kg: 0, reps: 16 },
    { kg: 0, reps: 1 },
  ]),
  session(PUSHUPS, 'Piegamenti con piedi rialzati', 2, '2026-12-16', [
    { kg: 0, reps: 20 },
    { kg: 0, reps: 18 },
    { kg: 0, reps: 18 },
  ]),
]

test('Carichi history of push-ups reads the reps, never "0 kg" or "0 × 20"', async ({ page }) => {
  await seed(page, PUSHUP_SESSIONS)
  await page.goto('#/progress')
  const row = page.getByRole('button', { name: 'Piegamenti con piedi rialzati: storico e correzioni' })
  await expect(row).toContainText('20 · 18 · 18 ripetizioni')
  await expect(row).toContainText('migliore 20 ripetizioni')
  await expect(row).not.toContainText('0 kg')
  await expect(row).not.toContainText('0 ×')

  await row.click()
  const sheet = page.getByTestId('lift-history-sheet')
  await expect(sheet).toBeVisible()
  const sessions = sheet.getByTestId('lift-session')
  await expect(sessions).toHaveCount(2)

  const latest = sessions.nth(0)
  await expect(latest.getByRole('button', { name: 'Serie 1: 20 ripetizioni. Correggi' })).toHaveText('20 ripetizioni')
  await expect(latest.getByRole('button', { name: 'Serie 2: 18 ripetizioni. Correggi' })).toHaveText('18 ripetizioni')
  await expect(latest.getByRole('button', { name: 'Serie 3: 18 ripetizioni. Correggi' })).toHaveText('18 ripetizioni')

  const first = sessions.nth(1)
  await expect(first.getByRole('button', { name: 'Serie 1: 16 ripetizioni. Correggi' })).toHaveText('16 ripetizioni')
  await expect(first.getByRole('button', { name: 'Serie 3: 1 ripetizione. Correggi' })).toHaveText('1 ripetizione')

  await expect(sheet).not.toContainText('0 kg')
  await expect(sheet).not.toContainText('0 ×')
  await expect(sheet).not.toContainText('Massimale stimato 0 kg')
  await expect(sheet.getByRole('button', { name: /0 kg/ })).toHaveCount(0)
})

test('Andamento of push-ups from the second session is one line of reps, with no estimated max', async ({ page }) => {
  await seed(page, PUSHUP_SESSIONS)
  const sheet = await openLift(page, 'Piegamenti con piedi rialzati')
  const chart = sheet.getByTestId('lift-chart')
  await expect(chart).toBeVisible()

  const readout = chart.getByTestId('lift-chart-readout')
  await expect(readout).toContainText('16 dic · sett. 2')
  await expect(readout).toContainText('20 ripetizioni')
  await expect(readout).not.toContainText('Massimale stimato')
  await expect(readout).not.toContainText('0 kg')
  await expect(readout).not.toContainText('Carico')

  const plot = chart.getByRole('img')
  await expect(plot).toHaveAccessibleName(
    'Andamento in 2 sessioni: ripetizioni da 16 a 20. Frecce per scorrere le sessioni.',
  )
  await expect(plot.locator('polyline')).toHaveCount(1)
  await expect(chart).toContainText('Ripetizioni')
  await expect(chart).toContainText('quelle della serie migliore di ogni sessione')
  await expect(chart).not.toContainText('Massimale stimato')
  await expect(chart).not.toContainText('Carico')

  const box = (await plot.boundingBox())!
  await plot.click({ position: { x: 40, y: box.height / 2 } })
  await expect(readout).toContainText('9 dic · sett. 1')
  await expect(readout).toContainText('16 ripetizioni')
  await expect(readout).not.toContainText('Massimale stimato')
})

test('bodyweight pull-ups read "corpo libero × 8" in history and on the chart', async ({ page }) => {
  await seed(page, [
    session(PULLUPS, 'Trazioni zavorrate', 1, '2026-12-09', [
      { kg: 0, reps: 6 },
      { kg: 0, reps: 6 },
    ]),
    session(PULLUPS, 'Trazioni zavorrate', 2, '2026-12-16', [
      { kg: 0, reps: 8 },
      { kg: 0, reps: 8 },
    ]),
  ])
  await page.goto('#/progress')
  const row = page.getByRole('button', { name: 'Trazioni zavorrate: storico e correzioni' })
  await expect(row).toContainText('corpo libero × 8 · 8')
  await expect(row).toContainText('migliore corpo libero × 8')
  await expect(row).not.toContainText('0 kg')

  await row.click()
  const sheet = page.getByTestId('lift-history-sheet')
  await expect(sheet.getByRole('button', { name: 'Serie 1: corpo libero × 8. Correggi' })).toHaveText('corpo libero × 8')
  await expect(sheet).not.toContainText('0 kg')
  await expect(sheet).not.toContainText('Massimale stimato 0 kg')

  const chart = sheet.getByTestId('lift-chart')
  await expect(chart).toBeVisible()
  const readout = chart.getByTestId('lift-chart-readout')
  await expect(readout).toContainText('corpo libero × 8')
  await expect(readout).not.toContainText('Massimale stimato')
  await expect(chart.getByRole('img')).toHaveAccessibleName(
    'Andamento in 2 sessioni: ripetizioni da 6 a 8. Frecce per scorrere le sessioni.',
  )
  await expect(chart.getByRole('img').locator('polyline')).toHaveCount(1)
})

test('a lift that had kilos still shows load and estimated max', async ({ page }) => {
  await seed(page, [
    session(RAISES, 'Alzate laterali con manubri', 1, '2026-12-09', [
      { kg: 6, reps: 12 },
      { kg: 6, reps: 12 },
    ]),
    session(RAISES, 'Alzate laterali con manubri', 2, '2026-12-16', [
      { kg: 6, reps: 14 },
      { kg: 6, reps: 12 },
    ]),
  ])
  const sheet = await openLift(page, 'Alzate laterali con manubri')
  await expect(sheet.getByRole('button', { name: 'Serie 1: 6 kg per 14. Correggi' })).toHaveText('6 × 14')

  const chart = sheet.getByTestId('lift-chart')
  await expect(chart).toBeVisible()
  const readout = chart.getByTestId('lift-chart-readout')
  await expect(readout).toContainText('Carico 6 kg × 14')
  // 6 × (1 + 14/30) = 8,8
  await expect(readout).toContainText('Massimale stimato 9 kg')
  await expect(chart.getByRole('img')).toHaveAccessibleName(
    'Andamento in 2 sessioni: carico da 6 a 6 kg, massimale stimato da 8,5 a 9 kg. Frecce per scorrere le sessioni.',
  )
  await expect(chart.getByRole('img').locator('polyline')).toHaveCount(2)
  await expect(chart).toContainText('i kg della serie più pesante di ogni sessione')
  await expect(chart).toContainText('i kg che alzeresti per una sola ripetizione')
})
