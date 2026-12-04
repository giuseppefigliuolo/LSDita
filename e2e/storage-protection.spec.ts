import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

declare global {
  interface Window {
    /** How many times the app called navigator.storage.persist() */
    __persistCalls?: number
  }
}

type Browser = 'grants' | 'refuses' | 'already' | 'missing'

/** Stands in for navigator.storage before the app starts */
async function stubStorage(page: Page, browser: Browser) {
  await page.addInitScript((mode) => {
    window.__persistCalls = 0
    if (mode === 'missing') {
      Object.defineProperty(navigator, 'storage', { value: undefined, configurable: true })
      return
    }
    let kept = mode === 'already'
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: {
        persisted: async () => kept,
        persist: async () => {
          window.__persistCalls = (window.__persistCalls ?? 0) + 1
          if (mode === 'grants') kept = true
          return kept
        },
      },
    })
  }, browser)
}

async function seedClimb(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-logbook')) return
    localStorage.setItem(
      'LSDita-logbook',
      JSON.stringify({
        state: { climbs: [{ id: 'c1', date: '2026-11-28', name: 'Pancia', grade: '6b+', style: 'sport', ascentType: 'redpoint', attempts: 2, location: 'Ferentillo', rating: 3 }] },
        version: 0,
      }),
    )
  })
}

const line = (page: Page) => page.getByTestId('storage-protection')
const persistCalls = (page: Page) => page.evaluate(() => window.__persistCalls ?? 0)
const NOT_KEPT = 'Non protetti dal browser: fai un backup ogni tanto'

test('with data already saved, the app asks once at start and Dati says it is protected', async ({ page }) => {
  await stubStorage(page, 'grants')
  await seedClimb(page)
  await page.goto('#/settings')
  await expect(line(page)).toHaveText('Dati protetti ✓')
  expect(await persistCalls(page)).toBe(1)
})

test('already protected: nothing asked', async ({ page }) => {
  await stubStorage(page, 'already')
  await seedClimb(page)
  await page.goto('#/settings')
  await expect(line(page)).toHaveText('Dati protetti ✓')
  expect(await persistCalls(page)).toBe(0)
})

test('a refusal suggests a backup and is not asked again on the next start', async ({ page }) => {
  await stubStorage(page, 'refuses')
  await seedClimb(page)
  await page.goto('#/settings')
  await expect(line(page)).toHaveText(NOT_KEPT)
  expect(await persistCalls(page)).toBe(1)

  await page.reload()
  await expect(line(page)).toHaveText(NOT_KEPT)
  expect(await persistCalls(page)).toBe(0)
})

test('nothing saved yet: nothing asked; the first climb saved asks', async ({ page }) => {
  await stubStorage(page, 'grants')
  await page.goto('#/settings')
  await expect(line(page)).toHaveText(NOT_KEPT)
  expect(await persistCalls(page)).toBe(0)

  await page.goto('#/logbook')
  await page.getByRole('button', { name: /Aggiungi|Nuova|\+/ }).first().click()
  await page.getByPlaceholder('es. Luna Nascente').fill('Spigolo')
  await page.getByPlaceholder('es. Finale Ligure · Rocca di Corno').fill('Ferentillo')
  await page.getByRole('button', { name: 'Aggiungi al logbook' }).click()
  await expect.poll(() => persistCalls(page)).toBe(1)

  await page.goto('#/settings')
  await expect(line(page)).toHaveText('Dati protetti ✓')
})

test('no storage API: no error, the same quiet backup advice', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await stubStorage(page, 'missing')
  await seedClimb(page)
  await page.goto('#/settings')
  await expect(line(page)).toHaveText(NOT_KEPT)
  expect(errors).toEqual([])
})
