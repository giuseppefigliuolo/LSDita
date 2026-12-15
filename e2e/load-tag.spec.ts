import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * Middle of the hourglass seconds: must not move when the load tag changes
 * size (a rest in minutes, "1:30", is drawn smaller, centred where the seconds were)
 */
async function secondsMiddle(page: Page) {
  const box = await page.getByRole('timer').boundingBox()
  return Math.round(box!.y + box!.height / 2)
}

for (const height of [667, 812]) {
  test(`the load to set stays in sight through the hang, at 375×${height}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height })
    await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
    // Lead W2 "Forza": CR 77 (deload1) × 85% = 65,5 kg on 67 kg of bodyweight
    await page.goto('#/workout/2/monday/active')

    const tag = page.getByTestId('load-tag')
    await expect(tag).toHaveAttribute('data-kind', 'offload')
    await expect(tag).toContainText('Togli1,5 kg')
    await expect(tag).toContainText('65,5 kg tot')
    // Its own place, no longer inside the equipment pill
    await expect(page.getByText(/Hangboard ·/)).toHaveCount(0)

    await page.getByRole('button', { name: /^Inizia/ }).click()
    await expect(page.getByText('Posizionati!')).toBeVisible()
    await expect(tag).toContainText('65,5 kg tot')
    const top = await secondsMiddle(page)

    // The hang: one line, same slot, nothing moves
    await page.getByLabel('Salta timer').click()
    await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()
    await expect(tag).toContainText('Togli1,5 kg')
    await expect(tag).not.toContainText('kg tot')
    expect(await secondsMiddle(page)).toBe(top)

    // The rest between sets, where you set the pulley again
    await page.getByLabel('Salta timer').click()
    await expect(page.getByText('Recupero', { exact: true })).toBeVisible()
    await expect(tag).toContainText('65,5 kg tot')
    expect(await secondsMiddle(page)).toBe(top)

    await expectFits(page)
  })
}

/** The hourglass keeps a real size and the tag sits fully above the action bar */
async function expectFits(page: Page) {
  const hourglass = (await page.locator('svg.absolute').boundingBox())!
  expect(hourglass.height).toBeGreaterThan(60)
  const tagBox = (await page.getByTestId('load-tag').boundingBox())!
  const bar = (await page.getByLabel('Pausa').boundingBox())!
  expect(tagBox.y + tagBox.height).toBeLessThan(bar.y)
}

test('the rest between reps fits the caption and the tag at 375×667', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  // No CR-loaded exercise has more than one rep: W2 Forza edited into 3 reps with 10s of rest
  const program = JSON.parse(readFileSync(new URL('../src/data/training-program-lead-autumn-2026.json', import.meta.url), 'utf8'))
  const day = program.weeks.find((w: { weekNumber: number }) => w.weekNumber === 2)
    .days.find((d: { dayOfWeek: string }) => d.dayOfWeek === 'monday')
  day.exercises[0] = { ...day.exercises[0], repsPerSet: 3, restBetweenReps: 10 }
  await page.addInitScript((day) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { dayOverrides: { 'lead_autumn_2026:2:monday': day } }, version: 0 }),
    )
  }, day)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Rep 2 di 3')).toBeVisible()
  await expect(page.getByTestId('load-tag')).toContainText('65,5 kg tot')
  await expectFits(page)
})

test('without a CR the tag asks for it, in plain text', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-benchmarks')) return
    localStorage.setItem(
      'LSDita-benchmarks',
      JSON.stringify({
        state: { results: { lead_autumn_2026: { w0: { cr_half_crimp: '' }, deload1: { cr_half_crimp: '' } } }, bodyweightKg: null },
        version: 0,
      }),
    )
  })
  await page.goto('#/workout/2/monday/active')
  const tag = page.getByTestId('load-tag')
  await expect(tag).toHaveAttribute('data-kind', 'missing')
  await expect(tag).toContainText('Inserisci il CR nei Test')
  // Nothing that would leave the session
  await expect(tag.getByRole('link')).toHaveCount(0)
  await expect(tag.getByRole('button')).toHaveCount(0)
})

test('the hourglass stays on taller screens, and goes on a tiny one (320×568)', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  for (const [width, height, shown] of [[375, 667, true], [360, 640, false], [320, 568, false]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('#/workout/2/monday/active')
    await page.reload()
    await page.getByRole('button', { name: /^Inizia/ }).click()
    await expect(page.getByText('Posizionati!')).toBeVisible()
    if (shown) await expect(page.getByTestId('hourglass')).toBeVisible()
    else await expect(page.getByTestId('hourglass')).toBeHidden()
    await expect(page.getByRole('timer')).toBeVisible()
  }
})
