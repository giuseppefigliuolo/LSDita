import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const VERSION: string = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
/** Versions with notes, newest first, read from src/data/changelog.ts so a new release doesn't break the counts */
const NOTED: string[] = [
  ...readFileSync(new URL('../src/data/changelog.ts', import.meta.url), 'utf8').matchAll(/version: '([\d.]+)'/g),
].map((m) => m[1])
const SEEN_KEY = 'LSDita-seen-version'

// Each test decides what the user saw last; no warm-up seeded either, or a first install would have data
test.use({ seenVersion: null, liftWarmupOff: null })

const sheet = (page: Page) => page.getByTestId('whats-new-sheet')
const title = (page: Page) => page.getByRole('heading', { name: `Novità della v${VERSION}` })
const seenVersion = (page: Page) => page.evaluate((key) => localStorage.getItem(key), SEEN_KEY)

/**
 * The storage a returning user has when the app starts: the last version they
 * saw and some of their data. Written before the first load only, so later
 * reloads see what the app stored.
 */
async function lastSeen(page: Page, seen: string | null) {
  await page.addInitScript(
    ({ key, seen }) => {
      if (sessionStorage.getItem('e2e-seeded')) return
      sessionStorage.setItem('e2e-seeded', '1')
      localStorage.setItem('LSDita-settings', JSON.stringify({ state: {}, version: 0 }))
      if (seen) localStorage.setItem(key, seen)
    },
    { key: SEEN_KEY, seen },
  )
}

/** Once the sheet has slid up and settled */
async function sheetSettled(page: Page) {
  await expect(page.getByRole('button', { name: 'Allez!' })).toBeVisible()
  await page.waitForTimeout(900)
}

test('a first install shows no notes and remembers the version', async ({ page }) => {
  await page.goto('')
  await expect(page.locator('nav').first()).toBeVisible()
  await page.waitForTimeout(1_500)
  await expect(sheet(page)).toHaveCount(0)
  expect(await seenVersion(page)).toBe(VERSION)
})

test('after an update the Home shows what changed since the last version seen', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await lastSeen(page, '1.10.0')
  await page.goto('')

  await expect(title(page)).toBeVisible()
  // Every version after 1.10.0, newest first
  const since = NOTED.slice(0, NOTED.indexOf('1.10.0'))
  const entries = page.getByTestId('whats-new-entry')
  await expect(entries).toHaveCount(since.length)
  await expect(entries.first()).toContainText(`v${VERSION}`)
  for (const [i, version] of since.entries()) await expect(entries.nth(i)).toContainText(`v${version}`)
  await expect(entries.last()).toContainText('v1.10.1')
  await sheetSettled(page)
  await page.screenshot({ path: testInfo.outputPath('whats-new-375x812.png') })

  await page.setViewportSize({ width: 375, height: 667 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: testInfo.outputPath('whats-new-375x667.png') })

  // "Allez!" closes it for good
  await page.getByRole('button', { name: 'Allez!' }).click()
  await expect(sheet(page)).toHaveCount(0)
  expect(await seenVersion(page)).toBe(VERSION)
  await page.reload()
  await page.waitForTimeout(1_500)
  await expect(sheet(page)).toHaveCount(0)
})

test('an update from a version without notes shows the current notes only', async ({ page }) => {
  await lastSeen(page, null)
  await page.goto('')
  await expect(title(page)).toBeVisible()
  await expect(page.getByTestId('whats-new-entry')).toHaveCount(1)
})

test('the notes wait for the end of a session', async ({ page }) => {
  await lastSeen(page, '1.11.0')
  // e.g. the app reloaded into the free timer
  await page.goto('#/timer')
  await page.waitForTimeout(1_500)
  await expect(sheet(page)).toHaveCount(0)

  await page.evaluate(() => (location.hash = '#/'))
  await expect(title(page)).toBeVisible()
})

test('a long list scrolls, with "Allez!" always in reach', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await lastSeen(page, '1.8.0')
  await page.goto('')
  await expect(title(page)).toBeVisible()
  await sheetSettled(page)

  const last = page.getByTestId('whats-new-entry').last()
  await last.scrollIntoViewIfNeeded()
  await expect(last).toContainText('v1.9.0')
  await page.waitForTimeout(400)
  await expect(page.getByRole('button', { name: 'Allez!' })).toBeInViewport()
  await page.screenshot({ path: testInfo.outputPath('whats-new-long-scrolled-375x667.png') })
})

test('Impostazioni opens every version from the version card', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('#/settings')
  const card = page.getByRole('button', { name: `v${VERSION} Novità della versione` })
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: testInfo.outputPath('settings-version-375x812.png') })

  await card.click()
  await expect(title(page)).toBeVisible()
  await expect(page.getByText('Tutte le versioni, dalla più recente.')).toBeVisible()
  expect(await page.getByTestId('whats-new-entry').count()).toBeGreaterThan(5)
  await sheetSettled(page)
  await page.screenshot({ path: testInfo.outputPath('settings-history-375x812.png') })

  await page.getByRole('button', { name: 'Allez!' }).click()
  await expect(sheet(page)).toHaveCount(0)
})
