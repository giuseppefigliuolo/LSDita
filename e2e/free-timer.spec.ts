import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

declare global {
  interface Window {
    /** Screen wake lock calls during an e2e run: 'request' and 'release' */
    __wakeLock?: string[]
  }
}

/** A fake screen wake lock that records what the page asks for */
async function stubWakeLock(page: Page) {
  await page.addInitScript(() => {
    window.__wakeLock = []
    const wakeLock = {
      request: async () => {
        window.__wakeLock!.push('request')
        const sentinel = new EventTarget() as EventTarget & { released: boolean; release: () => Promise<void> }
        sentinel.released = false
        sentinel.release = async () => {
          if (sentinel.released) return
          sentinel.released = true
          window.__wakeLock!.push('release')
          sentinel.dispatchEvent(new Event('release'))
        }
        return sentinel
      },
    }
    Object.defineProperty(navigator, 'wakeLock', { value: wakeLock, configurable: true })
  })
}

/** Opens a parameter's editor, taps − `times`, and closes it again */
async function lower(page: Page, label: string, times: number) {
  const box = page.getByRole('button', { name: new RegExp(`${label}$`) })
  const minus = page.getByRole('button', { name: /: meno uno$/ })
  await box.click()
  await expect(minus).toHaveCount(1)
  for (let i = 0; i < times; i++) {
    await minus.click()
  }
  // Tapping the box again closes its editor: wait for it to leave
  await box.click()
  await expect(minus).toHaveCount(0)
}

const calls = (page: Page) => page.evaluate(() => window.__wakeLock ?? [])
const startButton = (page: Page) => page.getByRole('button', { name: 'Avvia' })
const stopButton = (page: Page) => page.getByRole('button', { name: 'Ferma' })

test('the screen stays on while the free timer runs, and is let go on stop', async ({ page }) => {
  await stubWakeLock(page)
  await page.goto('#/timer')
  await expect(page.getByText('Durata totale')).toBeVisible()
  expect(await calls(page)).toEqual([])

  await startButton(page).click()
  await expect(page.getByText('Preparati…')).toBeVisible()
  await expect.poll(() => calls(page)).toEqual(['request'])
  // The countdown hands over to the first rep
  await expect(page.getByText('Lavoro', { exact: true })).toBeVisible({ timeout: 5_000 })
  await expect(page.getByText('Rep 1 / 8')).toBeVisible()

  await stopButton(page).click()
  await expect(page.getByText('Durata totale')).toBeVisible()
  await expect.poll(() => calls(page)).toEqual(['request', 'release'])
})

test('a one-rep run goes to the end and lets the screen sleep', async ({ page }) => {
  await stubWakeLock(page)
  await page.addInitScript(() => {
    if (!localStorage.getItem('LSDita-settings')) {
      localStorage.setItem('LSDita-settings', JSON.stringify({ state: { countdownDuration: 0 }, version: 0 }))
    }
  })
  await page.goto('#/timer')

  // A single 7″ rep (the reps editor steps exactly; the seconds ruler scrolls)
  await lower(page, 'Rep', 7)
  await expect(page.getByText('00:07')).toBeVisible()

  await startButton(page).click()
  await expect(page.getByText('Rep 1 / 1')).toBeVisible()
  await expect.poll(() => calls(page)).toEqual(['request'])
  await expect(page.getByText('Completato!')).toBeVisible({ timeout: 10_000 })
  await expect.poll(() => calls(page)).toEqual(['request', 'release'])
})
