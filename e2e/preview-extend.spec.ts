import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// Skipping through a whole exercise takes a while
test.describe.configure({ timeout: 60_000 })

const extend = (page: Page) => page.getByRole('button', { name: 'Aggiungi 30 secondi prima di iniziare' })
const start = (page: Page) => page.getByRole('button', { name: /^Inizia tra/ })

/** "Inizia tra 1:30" → 90 */
async function countdown(page: Page): Promise<number> {
  const text = (await start(page).getAttribute('aria-label')) ?? ''
  const m = text.match(/Inizia tra (?:(\d+):(\d{2})|(\d+)s)/)
  if (!m) throw new Error(`no countdown in "${text}"`)
  return m[3] ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2])
}

/** Lead W2 "Forza": skip every timer of the first exercise, land on the second one's preview */
async function reachNextPreview(page: Page) {
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(async () => {
    if (await page.getByLabel('Passa al prossimo esercizio').count()) {
      await page.getByLabel('Passa al prossimo esercizio').click()
    } else if (await page.getByLabel('Salta timer').count()) {
      await page.getByLabel('Salta timer').click()
    }
    await page.clock.runFor(500)
    await expect(start(page)).toBeVisible({ timeout: 300 })
  }).toPass({ timeout: 20_000 })
}

test('"+30″" before the next exercise: thirty more seconds, said out loud, and it still starts on its own', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  await reachNextPreview(page)

  const before = await countdown(page)
  await extend(page).click()
  await expect.poll(() => countdown(page)).toBeGreaterThanOrEqual(before + 29)
  expect(await countdown(page)).toBeLessThanOrEqual(before + 30)
  expect(await page.evaluate(() => window.__spokenTexts)).toContain('Più trenta secondi')

  // Taps stack
  const once = await countdown(page)
  await extend(page).click()
  await expect.poll(() => countdown(page)).toBeGreaterThanOrEqual(once + 29)

  // Time keeps running from the new total and the exercise starts by itself at the end
  const total = await countdown(page)
  // (runFor would step through every animation frame; jumping is enough for a linear countdown)
  await page.clock.fastForward(10_000)
  await page.clock.runFor(100)
  const later = await countdown(page)
  expect(later).toBeGreaterThanOrEqual(total - 11)
  expect(later).toBeLessThanOrEqual(total - 9)
  // Framer Motion advances this countdown on animation frames. `fastForward`
  // jumps timers without replaying those frames, so advance the fake clock
  // frame by frame through the remaining countdown instead.
  await page.clock.runFor((later + 2) * 1000)
  await expect(start(page)).toHaveCount(0)
  await expect(extend(page)).toHaveCount(0)
})

test('the voice keeps quiet on "+30″" when audio is muted', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  await reachNextPreview(page)
  await page.getByRole('button', { name: /audio|Silenzia|Muto/i }).first().click()
  const said = (await page.evaluate(() => window.__spokenTexts ?? [])).length
  await extend(page).click()
  await expect.poll(() => countdown(page)).toBeGreaterThan(0)
  expect((await page.evaluate(() => window.__spokenTexts ?? [])).slice(said)).not.toContain('Più trenta secondi')
})

test('"+30″" goes away once the countdown is cancelled', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  await reachNextPreview(page)
  await page.getByRole('button', { name: /^Serie:/ }).click()
  await expect(extend(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Inizia$/ })).toBeVisible()
})

for (const [width, height] of [[375, 812], [375, 667], [320, 640]] as const) {
  test(`the bar fits Salta, "+30″" and "Inizia tra" side by side at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
    await reachNextPreview(page)
    await page.clock.runFor(1000)
    const skip = (await page.getByRole('button', { name: 'Salta', exact: true }).boundingBox())!
    const plus = (await extend(page).boundingBox())!
    const go = (await start(page).boundingBox())!
    expect(plus.width).toBeGreaterThanOrEqual(44)
    expect(plus.height).toBeGreaterThanOrEqual(44)
    expect(skip.x + skip.width).toBeLessThanOrEqual(plus.x)
    expect(plus.x + plus.width).toBeLessThanOrEqual(go.x)
    expect(go.x + go.width).toBeLessThanOrEqual(width - 19)
    // Nothing cut inside the buttons
    for (const b of [start(page), page.getByRole('button', { name: 'Salta', exact: true }), extend(page)]) {
      expect(await b.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    }
  })
}
