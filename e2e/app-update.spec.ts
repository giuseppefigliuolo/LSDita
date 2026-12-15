import type { Page } from '@playwright/test'
import { startDeployServer, type DeployServer } from './deployServer'
import { expect, test } from './fixtures'

declare global {
  interface Window {
    /** Set on the page before the update: gone once the page has reloaded */
    __loadedBeforeUpdate?: boolean
  }
}

const SESSION = '#/workout/8/casa-a'

/** True once the page that set the marker has been replaced by a reload */
async function reloaded(page: Page) {
  try {
    return !(await page.evaluate(() => window.__loadedBeforeUpdate))
  } catch {
    return false // navigating right now
  }
}

const updateWaiting = (page: Page) =>
  page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)

const installing = (page: Page) =>
  page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.installing)

const goTo = (page: Page, hash: string) => page.evaluate((h) => (location.hash = h), hash)

test.describe('app updates', () => {
  let server: DeployServer
  test.beforeEach(async () => {
    server = await startDeployServer()
  })
  test.afterEach(async () => {
    await server.close()
  })

  /** Opens the installed app: a service worker serves it from the first byte */
  async function openApp(page: Page) {
    await page.goto(server.url)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    await page.evaluate(() => (window.__loadedBeforeUpdate = true))
  }

  async function startSession(page: Page) {
    await goTo(page, `${SESSION}/active`)
    await expect(page.getByText(/Esercizio 1 di/)).toBeVisible()
  }

  /**
   * Chrome looks for a new sw.js by itself a moment after a page load. Deploy
   * after that, so only the app's own checks can find the new version.
   */
  const afterBrowserCheck = (page: Page) => page.waitForTimeout(4_000)

  /** What the app's own 60 s timer does */
  const checkForUpdate = (page: Page) =>
    page.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration())?.update()
    })

  /** After the reload: Impostazioni names the version on screen */
  async function expectVersion(page: Page, version: string) {
    await goTo(page, '#/settings')
    await expect(page.getByRole('button', { name: `v${version} Novità della versione` })).toBeAttached()
  }

  test('a new version waits for the workout to end, then loads on the Home', async ({ page }) => {
    await openApp(page)
    await startSession(page)

    const next = server.deploy()
    await checkForUpdate(page)
    await expect.poll(() => updateWaiting(page)).toBe(true)

    // Held during the session: no reload, no pill
    await page.waitForTimeout(3_500)
    expect(await reloaded(page)).toBe(false)
    await expect(page.getByText('Aggiorno LSDita')).toHaveCount(0)
    await expect(page.getByText(/Esercizio 1 di/)).toBeVisible()

    // Back on the Home the new version loads by itself
    await goTo(page, '#/')
    await expect(page.getByText('Aggiorno LSDita')).toBeVisible()
    await expect.poll(() => reloaded(page), { timeout: 10_000 }).toBe(true)
    // …and says what changed
    await expect(page.getByRole('heading', { name: `Novità della v${next}` })).toBeVisible()
    await expectVersion(page, next)
    expect(await updateWaiting(page)).toBe(false)
  })

  test('an update that installs after failed attempts still loads on the Home', async ({ page }) => {
    // The download of the new version breaks off (bad signal, iOS suspending
    // the app during a rest) and a later check gets it. workbox-window stopped
    // listening after the first update it took for someone else's (any update
    // found over a minute after start, or after an earlier one), so the retry
    // was never announced and the app only updated once closed. On a phone one
    // failure is enough; here a second one stands in for the minute.
    await openApp(page)
    await startSession(page)
    await afterBrowserCheck(page)

    server.failNextVersionFiles = true
    const next = server.deploy()
    for (let attempt = 0; attempt < 2; attempt++) {
      await checkForUpdate(page)
      await expect.poll(() => installing(page)).toBe(false)
      expect(await updateWaiting(page)).toBe(false)
    }

    server.failNextVersionFiles = false
    await checkForUpdate(page)
    await expect.poll(() => updateWaiting(page)).toBe(true)
    expect(await reloaded(page)).toBe(false)

    await goTo(page, '#/')
    await expect.poll(() => reloaded(page), { timeout: 10_000 }).toBe(true)
    await expectVersion(page, next)
  })

  test('landing on the Home looks for a new version', async ({ page }) => {
    await page.clock.install()
    await openApp(page)
    await startSession(page)
    await afterBrowserCheck(page)
    const next = server.deploy()
    await page.clock.fastForward(11_000)
    expect(await updateWaiting(page)).toBe(false) // nobody asked yet

    await goTo(page, '#/')
    await expect.poll(() => reloaded(page), { timeout: 10_000 }).toBe(true)
    await expectVersion(page, next)
  })

  test('coming back to the foreground looks for a new version', async ({ page }) => {
    // iOS pauses the 60 s timer while the app is in the background
    await page.clock.install()
    await openApp(page)
    await afterBrowserCheck(page)
    const next = server.deploy()
    await page.clock.fastForward(11_000)
    expect(await updateWaiting(page)).toBe(false)

    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect.poll(() => reloaded(page), { timeout: 10_000 }).toBe(true)
    await expectVersion(page, next)
  })

  test('never reloads into the old version: the Aggiorna button shows instead', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await openApp(page)
    const next = server.deploy({ ignoreSkipWaiting: true })
    await checkForUpdate(page)
    await expect.poll(() => updateWaiting(page)).toBe(true)

    const button = page.getByRole('button', { name: /Nuova versione pronta/ })
    await expect(button).toBeVisible({ timeout: 8_000 })
    expect(await reloaded(page)).toBe(false)
    // The new version's headline, from its changelog.json
    await expect(page.getByTestId('update-headline')).toContainText(`In arrivo · v${next}`)
    await page.waitForTimeout(600)
    await page.screenshot({ path: testInfo.outputPath('update-button-375.png') })

    // Still no way in: say so, and never reload into the same version
    await button.click()
    await expect(page.getByText('Chiudi e riapri LSDita per aggiornare')).toBeVisible({ timeout: 8_000 })
    await page.waitForTimeout(1_000)
    expect(await reloaded(page)).toBe(false)
    expect(await updateWaiting(page)).toBe(true)
  })

  test('the Aggiorna button loads the new version', async ({ page }) => {
    await openApp(page)
    // An automatic reload just happened: the next update asks first
    await page.evaluate(() => sessionStorage.setItem('LSDita-update-reload', String(Date.now())))
    const next = server.deploy()
    await checkForUpdate(page)

    const button = page.getByRole('button', { name: /Nuova versione pronta/ })
    await expect(button).toBeVisible({ timeout: 8_000 })
    expect(await updateWaiting(page)).toBe(true)
    expect(await reloaded(page)).toBe(false)

    await button.click()
    await expect.poll(() => reloaded(page), { timeout: 10_000 }).toBe(true)
    await expectVersion(page, next)
  })
})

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
  await page.getByRole('button', { name: 'Esci', exact: true }).click()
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
