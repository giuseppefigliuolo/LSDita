import { readFileSync, writeFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

declare global {
  interface Window {
    /** Set on the page before the update: gone once the page has reloaded */
    __loadedBeforeUpdate?: boolean
  }
}

const SESSION = '#/workout/8/casa-a'

/**
 * The built service worker. Playwright can't intercept the browser's own
 * service worker update check, so a deploy is simulated on disk: the preview
 * server reads files on every request.
 */
const SW_FILE = new URL('../dist/sw.js', import.meta.url)

/** True once the page that set the marker has been replaced by a reload */
async function reloaded(page: Page) {
  try {
    return !(await page.evaluate(() => window.__loadedBeforeUpdate))
  } catch {
    return false // navigating right now
  }
}

test('a new version waits for the workout to end, then applies on the Dashboard', async ({ page }) => {
  const deployed = readFileSync(SW_FILE, 'utf8')
  try {
    await runUpdateScenario(page, () => writeFileSync(SW_FILE, `${deployed}\n// next deploy\n`))
  } finally {
    writeFileSync(SW_FILE, deployed)
  }
})

async function runUpdateScenario(page: Page, deploy: () => void) {
  await page.goto('')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.goto(`${SESSION}/active`)
  await expect(page.getByText(/Esercizio 1 di/)).toBeVisible()
  await page.evaluate(() => (window.__loadedBeforeUpdate = true))

  deploy()
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.getRegistration())?.update()
  })
  await expect
    .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting))
    .toBe(true)

  // Held during the session: no reload, no pill
  await page.waitForTimeout(3_500)
  expect(await reloaded(page)).toBe(false)
  await expect(page.getByText('Aggiorno LSDita')).toHaveCount(0)
  await expect(page.getByText(/Esercizio 1 di/)).toBeVisible()

  // Back on the Dashboard the update applies by itself
  await page.evaluate(() => (location.hash = '#/'))
  await expect(page.getByText('Aggiorno LSDita')).toBeVisible()
  await expect.poll(() => reloaded(page), { timeout: 10_000 }).toBe(true)
  await expect
    .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting))
    .toBe(false)
}

/** Starts the session from its page and runs the first exercise to its end */
async function runFirstExercise(page: Page) {
  await page.goto(SESSION)
  await page.getByRole('button', { name: /Inizia allenamento|Avvia esercizi/ }).click()
  await expect(page.getByText(/Esercizio 1 di/)).toBeVisible()
  for (let step = 0; step < 200; step++) {
    if (await page.getByText(/Esercizio 2 di/).count()) break
    if (await page.getByRole('button', { name: /^Inizia$/ }).count()) {
      await page.getByRole('button', { name: /^Inizia$/ }).click()
    } else if (await page.getByRole('button', { name: 'Serie fatta' }).count()) {
      await page.getByRole('button', { name: 'Serie fatta' }).click()
    } else if (await page.getByLabel('Passa al prossimo esercizio').count()) {
      await page.getByLabel('Passa al prossimo esercizio').click()
    } else if (await page.getByLabel('Salta timer').count()) {
      await page.getByLabel('Salta timer').click()
    }
    await page.clock.runFor(500)
  }
  await expect(page.getByText(/Esercizio 2 di/)).toBeVisible()
}

const savedSnapshot = (page: Page) =>
  page.evaluate(() => localStorage.getItem('LSDita-session-progress'))

test('a reload in the middle of a workout resumes from the last checkpoint', async ({ page }) => {
  test.setTimeout(60_000)
  await page.clock.install({ time: new Date('2026-11-24T10:00:00+01:00') })
  await runFirstExercise(page)

  // e.g. iOS reloading the PWA, or an update applied anyway
  await page.reload()
  await expect(page.getByTestId('workout-screen')).toBeVisible()
  await expect(page.getByText(/Esercizio 2 di/)).toBeVisible()

  // Leaving keeps the checkpoint for the "Riprendi" button
  await page.getByRole('button', { name: 'Chiudi' }).first().click()
  await expect(page.getByRole('button', { name: /Riprendi · 2\// })).toBeVisible()
})

test("a reload in a fresh run's first set never resumes an older interrupted run", async ({ page }) => {
  test.setTimeout(60_000)
  await page.clock.install({ time: new Date('2026-11-24T10:00:00+01:00') })
  // An older run of the same session, interrupted at exercise 2
  await runFirstExercise(page)
  const olderRun = await savedSnapshot(page)
  expect(olderRun).toContain('"exerciseIndex":1')

  // A fresh run of the same session, still in its first set
  await page.goto('#/')
  await page.clock.runFor(60_000)
  await page.goto(`${SESSION}/active`)
  await expect(page.getByText(/Esercizio 1 di/)).toBeVisible()

  await page.reload()
  await expect(page.getByTestId('workout-screen')).toBeVisible()
  await expect(page.getByText(/Esercizio 1 di/)).toBeVisible()
  // The older run's checkpoint (and its workout record) was left alone
  expect(await savedSnapshot(page)).toBe(olderRun)
})
