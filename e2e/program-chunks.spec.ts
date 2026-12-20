import { readdirSync, readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { startDeployServer } from './deployServer'
import { expect, test } from './fixtures'

// Each built-in program is a chunk of its own: the app downloads only the one
// in use, and the service worker precaches them all for offline switching.

const DIST = new URL('../dist/', import.meta.url)
const CHUNKS = readdirSync(new URL('assets/', DIST)).filter((f) => /^training-program.*\.js$/.test(f))
/** The build's chunk for a program file, e.g. "lead-autumn-2026" → training-program-lead-autumn-2026-<hash>.js */
const chunk = (file: string) => CHUNKS.find((c) => new RegExp(`^training-program-${file}-[\\w-]+\\.js$`).test(c))!

const TRAVEL_NAME = 'LSDita - Trasferta 2 Settimane'

/** The selection saved in storage (nothing until the settings first change) */
const selectedProgram = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-settings') ?? 'null')?.state.selectedProgram)

test('the service worker precaches every program chunk', () => {
  expect(CHUNKS).toHaveLength(7)
  const sw = readFileSync(new URL('sw.js', DIST), 'utf8')
  for (const name of CHUNKS) expect(sw, name).toContain(`"assets/${name}"`)
})

test('the service worker precaches the vendor chunks that stay across updates', () => {
  const vendors = readdirSync(new URL('assets/', DIST)).filter((f) => /^vendor-(react|router|motion)-[\w-]+\.js$/.test(f))
  expect(vendors).toHaveLength(3)
  const sw = readFileSync(new URL('sw.js', DIST), 'utf8')
  for (const name of vendors) expect(sw, name).toContain(`"assets/${name}"`)
})

test.describe('without a service worker', () => {
  // page.route can't see what a service worker answers
  test.use({ serviceWorkers: 'block' })

  test('only the program in use is downloaded, and a switch keeps it until the next one is here', async ({ page }) => {
    const fetched: string[] = []
    page.on('request', (request) => {
      const name = request.url().match(/\/assets\/(training-program[^/?]*\.js)/)?.[1]
      if (name) fetched.push(name)
    })

    await page.addInitScript(() => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem('LSDita-settings', JSON.stringify({ state: { selectedProgram: 'lead_autumn_2026' }, version: 0 }))
    })
    await page.goto('')
    await expect(page.getByText(/Settimana \d+/).first()).toBeVisible()
    expect(fetched).toEqual([chunk('lead-autumn-2026')])

    // Hold the next program back: Lead stays selected, the card says it's loading
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/assets/training-program-travel-*.js', async (route) => {
      await held
      await route.continue()
    })
    await page.evaluate(() => (location.hash = '#/settings'))
    await page.getByText('Trasferta 2 Settimane', { exact: true }).click()
    await expect(page.getByText('Carico…')).toBeVisible()
    expect(await selectedProgram(page)).toBe('lead_autumn_2026')
    await expect(page.getByRole('heading', { name: 'Impostazioni' })).toBeVisible()

    release()
    await expect.poll(() => selectedProgram(page)).toBe('travel')
    await expect(page.getByText('Carico…')).toHaveCount(0)
    expect(fetched).toEqual([chunk('lead-autumn-2026'), chunk('travel')])

    await page.evaluate(() => (location.hash = '#/'))
    await expect(page.getByText(TRAVEL_NAME)).toBeVisible()
  })
})

test('switching program works offline: every program comes from the precache', async ({ page, context }) => {
  const server = await startDeployServer()
  let serverUp = true
  try {
    // Installed: the service worker serves the app and has precached everything
    await page.goto(server.url)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    await expect(page.getByText(/Settimana \d+/).first()).toBeVisible()

    // No signal at all, and nothing left to download from
    await server.close()
    serverUp = false
    await context.setOffline(true)

    await page.evaluate(() => (location.hash = '#/settings'))
    await page.getByText('Trasferta 2 Settimane', { exact: true }).click()
    await expect.poll(() => selectedProgram(page)).toBe('travel')
    await page.evaluate(() => (location.hash = '#/'))
    await expect(page.getByText(TRAVEL_NAME)).toBeVisible()

    // And the app still opens on it
    await page.reload()
    await expect(page.getByText(TRAVEL_NAME)).toBeVisible()
  } finally {
    await context.setOffline(false)
    if (serverUp) await server.close()
  }
})
