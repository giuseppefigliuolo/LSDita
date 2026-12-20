import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const extend = (page: Page) => page.getByRole('button', { name: 'Aggiungi 30 secondi di recupero' })

/** Lead W2 "Forza": skip the countdown and the hang, land on its 90s rest between sets */
async function reachSetRest(page: Page) {
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()
  // The effort is always seconds
  await expect(page.getByRole('timer')).toHaveText(/^\d+$/)
  await page.getByLabel('Salta timer').click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()
  await page.getByLabel('Pausa').click()
  await settled(page)
}

/** Waits out the phase fade: the clock stops moving on screen */
async function settled(page: Page) {
  const reads: number[] = []
  await expect
    .poll(async () => {
      const box = (await page.getByRole('timer').boundingBox())!
      reads.push(Math.round(box.x * 1000 + box.y))
      const last = reads.slice(-4)
      return last.length === 4 && last.every((v) => v === last[0])
    }, { intervals: [150] })
    .toBe(true)
}

test('a rest of a minute or more counts down in minutes by default', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  await reachSetRest(page)
  const timer = page.getByRole('timer')
  await expect(timer).toHaveText(/^1:[0-3]\d$/)
  await expect(timer).toHaveAttribute('aria-label', /^Recupero, 1 minuto( e \d+ second[io])? rimanenti$/)
  await page.evaluate(() => document.fonts.ready)
  expect(await timer.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/Chivo Mono/)
})

test('Impostazioni › Timer "Recuperi in: Secondi" puts the rests back in seconds', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  await page.goto('#/settings')
  const group = page.getByRole('radiogroup', { name: 'Recuperi in' })
  await expect(group.getByRole('radio', { name: /Minuti/ })).toHaveAttribute('aria-checked', 'true')
  await group.getByRole('radio', { name: /Secondi/ }).click()
  await expect(group.getByRole('radio', { name: /Secondi/ })).toHaveAttribute('aria-checked', 'true')

  await reachSetRest(page)
  await expect(page.getByRole('timer')).toHaveText(/^(8\d|90)$/)
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label', /^Recupero, \d+ secondi rimanenti$/)
})

for (const width of [320, 375]) {
  test(`"10:00" stays clear of "+30″" at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 })
    await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
    await reachSetRest(page)
    // 90s + 17 × 30s = 10:00
    for (let i = 0; i < 17; i++) await extend(page).click()
    const timer = page.getByRole('timer')
    await expect(timer).toHaveText(/^(10:00|9:5\d)$/)
    await expect.poll(async () => {
      const t = (await timer.boundingBox())!
      const b = (await extend(page).boundingBox())!
      return t.x >= 0 && t.x + t.width <= b.x
    }).toBe(true)
    await page.screenshot({ path: test.info().outputPath(`ten-minutes-${width}.png`) })
  })
}
