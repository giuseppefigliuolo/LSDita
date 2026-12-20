import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { clockSeconds, expect, test } from './fixtures'

// The runner on a 320×568 phone (iPhone SE, 1st gen): nothing scrolls sideways,
// every button is whole, at least 44px and takes the tap itself.
const W = 320
const H = 568

test.describe.configure({ timeout: 60_000 })

/** No sideways scroll, and each button is on screen, ≥44px and the element hit at its centre */
async function expectFits(page: Page, buttons: string[]) {
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sideways).toBeLessThanOrEqual(0)
  for (const name of buttons) {
    const button = page.getByRole('button', { name, exact: true })
    const box = (await button.boundingBox())!
    expect(box, name).not.toBeNull()
    expect(box.width, name).toBeGreaterThanOrEqual(44)
    expect(box.height, name).toBeGreaterThanOrEqual(44)
    expect(box.x, name).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width, name).toBeLessThanOrEqual(W)
    expect(box.y + box.height, name).toBeLessThanOrEqual(H)
    const takesTheTap = await button.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return !!hit && el.contains(hit)
    })
    expect(takesTheTap, `${name} takes the tap`).toBe(true)
    // Nothing cut inside
    expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth), name).toBe(true)
  }
}

/** Waits out the phase fade: the seconds stop moving on screen */
async function settled(page: Page) {
  const reads: number[] = []
  await expect
    .poll(async () => {
      const box = await page.getByRole('timer').boundingBox()
      if (!box) return false
      reads.push(Math.round(box.x + box.width / 2 + box.y * 1000))
      const last = reads.slice(-3)
      return last.length === 3 && last.every((v) => v === last[0])
    }, { intervals: [150] })
    .toBe(true)
}

/**
 * On a tiny screen the hourglass would be a crumb: it goes, and the seconds
 * alone are the timer, big
 */
async function expectSecondsOnly(page: Page, minFont: number) {
  await expect(page.getByTestId('hourglass')).toBeHidden()
  const font = await page.getByRole('timer').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(font).toBeGreaterThanOrEqual(minFont)
}

const BAR = ['Serie non fatta', 'Pausa', 'Salta timer', 'Aggiungi nota']

test(`the runner fits ${W}×${H}: preview, countdown, hang, rest and the next preview`, async ({ page }, info) => {
  await page.setViewportSize({ width: W, height: H })
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  // Lead W2 "Forza": a two-line name, five sets, the load tag and a 90s rest
  await page.goto('#/workout/2/monday/active')

  await expect(page.getByRole('button', { name: /^Inizia/ })).toBeVisible()
  await expectFits(page, ['Chiudi', 'Salta', 'Inizia'])

  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByText('Posizionati!')).toBeVisible()
  await settled(page)
  await expectFits(page, BAR)
  await expectSecondsOnly(page, 120)
  await page.screenshot({ path: info.outputPath(`countdown-${W}x${H}.png`) })

  // A real tap, not a forced one: nothing lies on top of the button
  await page.getByRole('button', { name: 'Salta timer' }).click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()
  await settled(page)
  await expectFits(page, BAR)
  await expectSecondsOnly(page, 120)

  await page.getByRole('button', { name: 'Salta timer' }).click()
  await expect(page.getByText('Recupero', { exact: true })).toBeVisible()
  await settled(page)
  await expectFits(page, [...BAR, 'Aggiungi 30 secondi di recupero'])
  // The seconds stay clear of "+30″"
  const secs = (await page.getByRole('timer').boundingBox())!
  const plus = (await page.getByRole('button', { name: 'Aggiungi 30 secondi di recupero' }).boundingBox())!
  expect(secs.x + secs.width).toBeLessThanOrEqual(plus.x)

  // On to the next exercise's preview, with the "Inizia tra" countdown
  const start = page.getByRole('button', { name: /^Inizia tra/ })
  await expect(async () => {
    if (await page.getByLabel('Passa al prossimo esercizio').count()) {
      await page.getByLabel('Passa al prossimo esercizio').click()
    } else if (await page.getByLabel('Salta timer').count()) {
      await page.getByLabel('Salta timer').click()
    }
    await page.clock.runFor(500)
    await expect(start).toBeVisible({ timeout: 300 })
  }).toPass({ timeout: 30_000 })
  await page.clock.runFor(1000)
  const label = (await start.getAttribute('aria-label'))!
  await expectFits(page, ['Salta', 'Aggiungi 30 secondi prima di iniziare', label])
})

test(`a one-sided exercise with ten sets and "+30″" fits ${W}×${H}`, async ({ page }) => {
  await page.setViewportSize({ width: W, height: H })
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  // The longest real one-sided timed exercise: Lead W9 "Semi-arcuata 4 dita · sinistra poi destra"
  const program = JSON.parse(readFileSync(new URL('../src/data/training-program-lead-autumn-2026.json', import.meta.url), 'utf8'))
  const week = (n: number) => program.weeks.find((w: { weekNumber: number }) => w.weekNumber === n)
  const monday = week(2).days.find((d: { dayOfWeek: string }) => d.dayOfWeek === 'monday')
  const sided = week(9)
    .days.flatMap((d: { exercises: { name: string }[] }) => d.exercises)
    .find((e: { name: string }) => e.name.startsWith('Semi-arcuata 4 dita'))
  // A 3-digit rest between reps, so the seconds and "+30″" share the row at their widest
  const day = { ...monday, exercises: [{ ...sided, restBetweenReps: 120 }] }
  await page.addInitScript((day) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { dayOverrides: { 'lead_autumn_2026:2:monday': day } }, version: 0 }),
    )
  }, day)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('button', { name: 'Salta timer' }).click()
  await expect(page.getByText('Esecuzione', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Salta timer' }).click()
  await expect(page.getByText(/^Rep 2 di/)).toBeVisible()
  await settled(page)
  await expectFits(page, [...BAR, 'Aggiungi 30 secondi di recupero'])

  // Ten set dots on one line
  const tops = await page.locator('ol[aria-hidden] li').evaluateAll((lis) => lis.map((li) => Math.round(li.getBoundingClientRect().top)))
  expect(tops).toHaveLength(10)
  expect(new Set(tops).size).toBe(1)

  const secs = (await page.getByRole('timer').boundingBox())!
  const plus = (await page.getByRole('button', { name: 'Aggiungi 30 secondi di recupero' }).boundingBox())!
  expect(clockSeconds(await page.getByRole('timer').textContent())).toBeGreaterThanOrEqual(100)
  expect(secs.x + secs.width).toBeLessThanOrEqual(plus.x)
  // Beside the "+30″" the seconds keep the 320 size
  await expectSecondsOnly(page, 60)

  // "+30″" takes its tap, side marker or not
  const before = clockSeconds(await page.getByRole('timer').textContent())
  await page.getByRole('button', { name: 'Aggiungi 30 secondi di recupero' }).click()
  await expect.poll(async () => clockSeconds(await page.getByRole('timer').textContent())).toBeGreaterThanOrEqual(before + 28)
})

test(`the day subtitle reads in full at ${W}×${H}`, async ({ page }) => {
  await page.setViewportSize({ width: W, height: H })
  await page.goto('#/workout/11/monday')
  const subtitle = page.getByText('Settimana 11', { exact: false })
  await expect(subtitle).toContainText('Blocco 3 · Taper e test finale')
  const clip = await subtitle.evaluate((el) => ({
    overflow: el.scrollWidth - el.clientWidth,
    wrap: getComputedStyle(el).whiteSpace,
  }))
  expect(clip.overflow, 'the subtitle is not cut').toBeLessThanOrEqual(1)
  expect(clip.wrap).not.toBe('nowrap')
})
