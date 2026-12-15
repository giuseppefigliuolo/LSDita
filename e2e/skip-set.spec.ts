import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/** v1.36.0: the × of a reps set skips just that set, or the whole exercise */

async function pt(page: Page) {
  await page.clock.install({ time: new Date('2026-12-10T18:00:00') })
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem('LSDita-settings', JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }))
  })
}

const setLog = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-set-log') ?? '{"state":{"entries":[]}}').state.entries as { track: string; sets: unknown[] }[])
const progress = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-session-progress') ?? '{"state":{"sessions":{}}}').state.sessions)

test('"Solo questa serie" on the last set: 2 of 3 done, nothing logged for the third', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Serie fatta' }).click()
    await page.getByLabel('Salta timer').click()
  }
  await page.getByRole('button', { name: 'Serie non fatta' }).click()
  await expect(page.getByText('Cosa salti?')).toBeVisible()
  await page.getByRole('button', { name: 'Solo questa serie' }).click()

  // The exercise ends as done, and the next one comes
  await page.getByRole('button', { name: 'Passa al prossimo esercizio' }).click()
  await expect(page.getByRole('heading', { name: 'Lat machine' })).toBeVisible()

  const entries = await setLog(page)
  expect(entries).toHaveLength(1)
  expect(entries[0].sets.filter((s) => s != null)).toHaveLength(2)
  const [snapshot] = Object.values(await progress(page)) as { exercises: { setsDone: number; setsPlanned: number }[]; skippedExercises: string[] }[]
  expect(snapshot.exercises.map((e) => [e.setsDone, e.setsPlanned])).toEqual([[2, 3]])
  expect(snapshot.skippedExercises).toEqual([])
})

test('a middle set skipped goes on to the rest and the next set', async ({ page }) => {
  await pt(page)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('button', { name: 'Serie non fatta' }).click()
  await page.getByRole('button', { name: 'Solo questa serie' }).click()
  await page.getByLabel('Salta timer').click()
  await expect(page.getByRole('heading', { name: 'Lat machine' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Serie fatta' })).toBeVisible()
  expect(await setLog(page)).toEqual([])
})
