import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// Skipping through a whole exercise takes a while
test.describe.configure({ timeout: 60_000 })

const START = new Date('2026-10-12T10:00:00+02:00').getTime()

const extend = (page: Page) => page.getByRole('button', { name: 'Aggiungi 30 secondi prima di iniziare' })
const start = (page: Page) => page.getByRole('button', { name: /^Inizia tra/ })

/** "Inizia tra 1:30" → 90 */
async function countdown(page: Page): Promise<number> {
  const text = (await start(page).getAttribute('aria-label')) ?? ''
  const m = text.match(/Inizia tra (?:(\d+):(\d{2})|(\d+)s)/)
  if (!m) throw new Error(`no countdown in "${text}"`)
  return m[3] ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2])
}

/**
 * Lead W2 "Forza": skip every timer of the first exercise, land on the second
 * one's preview. The fake clock stands still from the first page load: time
 * moves only when the test moves it (a running fake clock keeps ticking in
 * real time and can race the test's own steps).
 */
async function reachNextPreview(page: Page) {
  await page.clock.install({ time: START })
  await page.clock.pauseAt(START + 60_000)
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
    // No back-off between tries: with the clock paused, waiting moves nothing
  }).toPass({ intervals: [0], timeout: 30_000 })
}

/** Screen off or another app in front, as far as the page can tell */
async function setPageHidden(page: Page, hidden: boolean) {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') })
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
}

test('"+30″" before the next exercise: thirty more seconds, said out loud, and it still starts on its own', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await reachNextPreview(page)

  // The label read now can be one frame behind the clock, so one second either way
  const before = await countdown(page)
  await extend(page).click()
  await expect.poll(() => countdown(page)).toBeGreaterThanOrEqual(before + 29)
  expect(await countdown(page)).toBeLessThanOrEqual(before + 30)
  expect(await page.evaluate(() => window.__spokenTexts)).toContain('Più trenta secondi')

  // Taps stack. The clock hasn't moved since the tap, so from here it's exact.
  const once = await countdown(page)
  await extend(page).click()
  await expect.poll(() => countdown(page)).toBe(once + 30)

  // Time keeps running from the new total...
  const total = await countdown(page)
  await page.clock.fastForward(10_000)
  await expect.poll(() => countdown(page)).toBe(total - 10)

  // ...and the exercise starts by itself when it runs out, not before. The
  // start is a timeout to the end of the countdown: jumping past it fires it.
  await page.clock.fastForward((total - 11) * 1000)
  await expect(start(page)).toHaveAttribute('aria-label', 'Inizia tra 1s')
  await page.clock.fastForward(1000)
  await expect(start(page)).toHaveCount(0)
  await expect(extend(page)).toHaveCount(0)
  await expect(page.getByLabel('Salta timer')).toBeVisible()
})

test('a countdown that runs out while the phone is locked starts the exercise as soon as you are back', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await reachNextPreview(page)
  const left = await countdown(page)

  // Locked well past the end: nothing starts unseen
  await setPageHidden(page, true)
  await page.clock.fastForward((left + 60) * 1000)
  await page.clock.runFor(500)
  await expect(start(page)).toHaveAttribute('aria-label', 'Inizia tra 0s')

  // Back: no waiting on a countdown that is already over
  await setPageHidden(page, false)
  await expect(start(page)).toHaveCount(0)
  await expect(page.getByLabel('Salta timer')).toBeVisible()
})

test('the voice keeps quiet on "+30″" when audio is muted', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await reachNextPreview(page)
  await page.getByRole('button', { name: /audio|Silenzia|Muto/i }).first().click()
  const said = (await page.evaluate(() => window.__spokenTexts ?? [])).length
  await extend(page).click()
  await expect.poll(() => countdown(page)).toBeGreaterThan(0)
  expect((await page.evaluate(() => window.__spokenTexts ?? [])).slice(said)).not.toContain('Più trenta secondi')
})

test('"+30″" goes away once the countdown is cancelled', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await reachNextPreview(page)
  await page.getByRole('button', { name: /^Serie:/ }).click()
  await expect(extend(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Inizia$/ })).toBeVisible()
})

for (const [width, height] of [[375, 812], [375, 667], [320, 640]] as const) {
  test(`the bar fits Salta, "+30″" and "Inizia tra" side by side at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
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
