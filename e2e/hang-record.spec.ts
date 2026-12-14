import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * The hangboard in % of bodyweight and its records. Lead W10 "Forza" is open
 * hand at 80% CR (74 kg → 59 kg tot, take off 8 kg at 67 kg); a seeded past
 * session is the best so far on that grip.
 */

const GRIP = 'Trave mano aperta 20 mm'
const spoken = (page: Page) => page.evaluate(() => window.__spokenTexts ?? [])

/** Past sessions of the open hand grip: [date, total, offload] (bodyweight = total + offload) */
async function seed(page: Page, sessions: [string, number, number][]) {
  await page.addInitScript((list) => {
    // Once: a reload keeps what the test saved
    if (localStorage.getItem('LSDita-workout-store')) return
    localStorage.setItem(
      'LSDita-workout-store',
      JSON.stringify({
        state: {
          programStartDate: null,
          completedWorkouts: list.map(([date, total, offload], i) => ({
            id: `past-${i}`, date, weekNumber: 9, dayType: 'finger_strength', dayTitle: 'Forza',
            completedAt: `${date}T12:30:00.000Z`, durationSeconds: 900, exercisesCompleted: 1,
            exercisesTotal: 1, skippedExercises: [], partial: false,
            exercises: [{ exerciseId: 'la-s1-trave-oh', name: 'Trave mano aperta 20 mm', setsDone: 3, setsPlanned: 3, load: { total, offload } }],
          })),
          notes: [], exerciseNotes: [],
        },
        version: 1,
      }),
    )
  }, sessions)
}

/** W10 Monday from the start, the load moved by `delta` kilos, every timer skipped to the end screen */
async function runForza(page: Page, delta: number) {
  await page.goto('#/workout/10/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  if (delta) {
    await page.getByTestId('edit-load').click()
    const sheet = page.getByTestId('hang-load-sheet')
    const button = sheet.getByRole('button', { name: delta > 0 ? 'Un chilo in più sulla trave' : 'Un chilo in meno sulla trave' })
    for (let i = 0; i < Math.abs(delta); i++) await button.click()
    await sheet.getByRole('button', { name: 'Fatto' }).click()
    await expect(sheet).toHaveCount(0)
  }
  await skipToEnd(page)
}

/** Skips every timer left until the final screen */
async function skipToEnd(page: Page) {
  const done = page.getByText('Allenamento Completato!')
  for (let i = 0; i < 20 && !(await done.isVisible()); i++) {
    const skip = page.getByLabel('Salta timer')
    if (await skip.isVisible()) await skip.click()
  }
  await expect(done).toBeVisible()
}

test('beating the best load on a grip ends the session with "Nuovo record" and an Allez', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-07T13:00:00+01:00') })
  // The best so far: the card's 59 kg, a week ago
  await seed(page, [['2026-11-30', 59, 8]])
  await runForza(page, +1)

  const poster = page.getByTestId('hang-record-celebration')
  await expect(poster).toBeVisible()
  await expect(poster).toContainText('Allez!')
  await expect(poster).toContainText('NUOVO RECORD!')
  await expect(poster).toContainText(GRIP)
  await expect(poster).toContainText('60kg')
  await expect(page.getByTestId('hang-record-progression')).toHaveText(/59 kg\s*60 kg/)
  // 60 kg at 67 kg of bodyweight
  await expect(page.getByTestId('hang-record-percent')).toHaveText('90% PC')
  // Said "alé", like every Allez of the voice coach
  await expect.poll(() => spoken(page)).toContain('Alé! Nuovo record alla trave, 60 chili')
  await expect(page.getByRole('dialog', { name: 'Nuovo record alla trave' })).toBeVisible()

  // A tap closes it, and the session saves as usual
  await poster.click()
  await expect(poster).toHaveCount(0)
  await page.getByRole('button', { name: 'Salva' }).click()
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem('LSDita-workout-store')!).state.completedWorkouts,
  )
  expect(saved.at(-1).exercises[0].load).toEqual({ total: 60, offload: 7, planned: 59 })
})

test('the same load as the best is no record', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-07T13:00:00+01:00') })
  await seed(page, [['2026-11-30', 61, 6]])
  await runForza(page, +2)
  // The final screen settles without the poster
  await expect(page.getByRole('button', { name: 'Salva' })).toBeVisible()
  await expect(page.getByTestId('hang-record-celebration')).toHaveCount(0)
  expect((await spoken(page)).join(' ')).not.toContain('record')
})

test('a session written down by hand celebrates its record too, and only once', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-14T20:00:00+01:00') })
  await seed(page, [['2026-11-30', 59, 8]])
  await page.goto('#/workout/10/monday/log')
  const hang = page.getByTestId('manual-exercise').first()
  await hang.getByRole('button', { name: /^Carico di .*: più$/ }).click()
  await expect(hang.getByText('+1 kg sulla scheda')).toBeVisible()
  await page.getByRole('button', { name: '✓ Salva la sessione' }).click()

  const poster = page.getByTestId('hang-record-celebration')
  await expect(poster).toBeVisible()
  await expect(page.getByTestId('hang-record-progression')).toHaveText(/59 kg\s*60 kg/)
  await expect.poll(() => spoken(page)).toContain('Alé! Nuovo record alla trave, 60 chili')
  await poster.click()
  await expect(page).toHaveURL(/#\/workout\/10\/monday$/)

  // Corrected and saved again at the same load: no second party
  await expect(page.getByTestId('manual-log-link')).toContainText('Modifica la sessione')
  await page.getByTestId('manual-log-link').click()
  await expect(page.getByRole('heading', { name: 'Modifica la sessione' })).toBeVisible()
  await page.getByRole('button', { name: '✓ Salva le modifiche' }).click()
  // Straight back to the session: a poster would hold the page for a few seconds
  await expect(page).toHaveURL(/#\/workout\/10\/monday$/, { timeout: 1500 })
  await expect(poster).toHaveCount(0)
  const announced = (await spoken(page)).filter((t) => t.includes('record alla trave'))
  expect(announced).toHaveLength(1)
})

test('Progressi → Trave: kilos and % of that day\'s bodyweight, the line and the change in %', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.clock.install({ time: new Date('2026-12-08T13:00:00+01:00') })
  // 60 kg at 68 kg (88%), then 2 kg lighter: 59 kg at 66 kg (89%). Fewer kilos, more of the bodyweight
  await seed(page, [
    ['2026-11-30', 60, 8],
    ['2026-12-07', 59, 7],
  ])
  await page.goto('#/progress')
  const row = page.getByTestId('hang-progress').getByTestId('hang-row')
  await expect(row).toContainText(GRIP)
  await expect(row.getByTestId('hang-row-load')).toHaveText('59 kg tot · 89% PC')
  await expect(row).toContainText('togli 7 kg · 7 dic')
  await expect(row.getByTestId('change-pill')).toHaveText('+1% PC')
  await expect(page.getByTestId('hang-progress')).toContainText('% del peso corporeo (PC)')

  // The line goes up with the %, not down with the kilos (SVG y grows downwards)
  const ys = (await row.locator('svg polyline').getAttribute('points'))!
    .split(' ')
    .map((p) => Number(p.split(',')[1]))
  expect(ys).toHaveLength(2)
  expect(ys[1]).toBeLessThan(ys[0])

  // At 320px the kilos and the % fit next to the line, nothing spills out of the row
  const rowBox = (await row.boundingBox())!
  for (const part of [row.getByTestId('hang-row-load'), row.getByTestId('change-pill'), row.locator('svg')]) {
    const box = (await part.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(rowBox.x + rowBox.width)
  }
})

test('on a short phone the record poster keeps the tile and the chips on screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.clock.install({ time: new Date('2026-12-07T13:00:00+01:00') })
  await seed(page, [['2026-11-30', 59, 8]])
  await runForza(page, +1)
  const poster = page.getByTestId('hang-record-celebration')
  await expect(poster).toBeVisible()
  for (const id of ['hang-record-percent', 'hang-record-progression']) {
    const box = (await page.getByTestId(id).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
    expect(box.y + box.height).toBeLessThanOrEqual(568)
  }
})

test('a hang record on the 50th session: the record first, then the milestone stamp, never both at once', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-07T13:00:00+01:00') })
  // 49 sessions, the best so far 59 kg
  await seed(page, Array.from({ length: 49 }, () => ['2026-11-30', 59, 8] as [string, number, number]))
  await runForza(page, +1)

  const record = page.getByTestId('hang-record-celebration')
  const milestone = page.getByTestId('milestone-celebration')
  await expect(record).toBeVisible()
  // Past the milestone's own delay: still only the record on screen
  await page.waitForTimeout(1800)
  await expect(milestone).toHaveCount(0)
  await record.click()
  await expect(record).toHaveCount(0)
  await expect(milestone).toBeVisible()
  await expect(milestone).toContainText('50 allenamenti completati')
  await milestone.click()
  await expect(milestone).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Salva' })).toBeVisible()
})
