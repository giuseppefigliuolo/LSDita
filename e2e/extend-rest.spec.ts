import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const extend = (page: Page) => page.getByRole('button', { name: 'Aggiungi 30 secondi di recupero' })

async function seconds(page: Page) {
  return Number(await page.getByRole('timer').textContent())
}

/** Lead W2 "Forza": start, skip the countdown and the hang, land on the rest between sets */
async function reachSetRest(page: Page) {
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()
  await expect(extend(page)).toHaveCount(0)
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()
  await settled(page)
}

/** Waits out the phase fade: the seconds stop moving on screen */
async function settled(page: Page) {
  const reads: number[] = []
  await expect
    .poll(async () => {
      const box = (await page.getByRole('timer').boundingBox())!
      reads.push(Math.round(box.y + box.height / 2))
      const last = reads.slice(-4)
      return last.length === 4 && last.every((y) => y === last[0])
    }, { intervals: [150] })
    .toBe(true)
}

test('"+30″" lengthens the rest between sets, paused or not, and the rest still ends', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  // Countdown and hang run out on their own: a skipped timer would turn the
  // end of the next rest into a fresh "Preparati!" countdown
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  const rest = page.getByText('Recupero', { exact: true })
  await expect(async () => {
    await page.clock.fastForward(1000)
    await expect(rest).toBeVisible({ timeout: 200 })
  }).toPass()
  await settled(page)

  // The clock keeps running: one tap is worth 30 seconds, give or take the one ticking away
  const before = await seconds(page)
  await extend(page).click()
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(before + 28)
  expect(await seconds(page)).toBeLessThanOrEqual(before + 31)
  expect(await page.evaluate(() => window.__spokenTexts)).toContain('Più trenta secondi')

  // Still offered while paused, exactly +30, and the resumed rest keeps it
  await page.getByLabel('Pausa').click()
  const paused = await seconds(page)
  await extend(page).click()
  await expect.poll(() => seconds(page)).toBe(paused + 30)
  await page.getByLabel('Riprendi').click()
  await expect(page.getByLabel('Pausa')).toBeVisible()
  const resumed = await seconds(page)
  expect(resumed).toBeGreaterThanOrEqual(paused + 28)

  // Run the whole longer rest out: the next set starts on its own, with its "Vai!".
  // (Fast-forwarding stalls framer-motion's fades, so the check is on what the app says.)
  const spoken = () => page.evaluate(() => window.__spokenTexts ?? [])
  await page.clock.fastForward((resumed - 3) * 1000)
  await expect(extend(page)).toBeVisible()
  expect(await spoken()).not.toContain('Serie 2. Vai!')
  await page.clock.fastForward(5000)
  await expect.poll(async () => (await spoken()).at(-1)).toBe('Serie 2. Vai!')
})

for (const height of [812, 667]) {
  test(`"+30″" is a full-size target beside the seconds that moves nothing, at 375×${height}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height })
    await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
    await reachSetRest(page)
    const timerBox = (await page.getByRole('timer').boundingBox())!
    const hourglassTop = Math.round((await page.locator('svg.absolute').boundingBox())!.y)
    const button = (await extend(page).boundingBox())!
    expect(button.width).toBeGreaterThanOrEqual(44)
    expect(button.height).toBeGreaterThanOrEqual(44)
    // Right of the number, inside the screen, level with it
    expect(button.x).toBeGreaterThan(timerBox.x + timerBox.width)
    expect(button.x + button.width).toBeLessThanOrEqual(375 - 15)
    expect(button.y).toBeGreaterThanOrEqual(timerBox.y - 4)
    expect(button.y + button.height).toBeLessThanOrEqual(timerBox.y + timerBox.height + 4)

    await extend(page).click()
    await settled(page)
    const after = (await page.getByRole('timer').boundingBox())!
    // Same row: three digits are drawn smaller, centred where the two were
    expect(Math.abs(after.y + after.height / 2 - (timerBox.y + timerBox.height / 2))).toBeLessThanOrEqual(1)
    expect(Math.round((await page.locator('svg.absolute').boundingBox())!.y)).toBe(hourglassTop)
    // Three digits now (90 + 30), still clear of the button
    expect(await seconds(page)).toBeGreaterThanOrEqual(100)
    expect(after.x + after.width).toBeLessThan((await extend(page).boundingBox())!.x)
  })
}
