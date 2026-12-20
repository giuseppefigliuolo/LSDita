import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import type { TrainingProgram } from '../src/types'
import { expect, test } from './fixtures'

/**
 * The coach's Home: the logo and name at the top, the session of the day as a
 * "scaletta" (warm-up, one step per jumpset, then the lone exercises), the
 * week as three tiles, three numbers at the end.
 */

const CARD: TrainingProgram = JSON.parse(
  readFileSync(new URL('../src/data/training-program-chiurazzi-ottobre.json', import.meta.url), 'utf8'),
)

async function pt(page: Page, settings: Record<string, unknown> = {}) {
  await page.clock.install({ time: new Date('2026-12-10T18:00:00') })
  await page.addInitScript((settings) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre', ...settings }, version: 0 }),
    )
    localStorage.setItem(
      'LSDita-workout-store',
      JSON.stringify({
        state: { programStartDates: { chiurazzi_ottobre: '2026-12-10' }, completedWorkouts: [], notes: [], exerciseNotes: [] },
        version: 1,
      }),
    )
  }, settings)
}

test('the coach at the top, the session as a scaletta, the week, three numbers', async ({ page }) => {
  await pt(page)
  await page.goto('#/')

  const header = page.getByTestId('pt-wordmark')
  await expect(header.getByRole('img', { name: 'Logo Giovanni Chiurazzi' })).toBeVisible()
  await expect(header.getByRole('heading', { level: 1 })).toHaveText('Il programma diGiovanni Chiurazzi')
  await expect(page.getByTestId('week-number')).toHaveText('Settimana 1✦Partenza')

  const next = page.getByTestId('pt-next')
  await expect(next).toContainText('Oggi tocca a')
  await expect(next.getByRole('heading', { name: 'Dorso, spalle e braccia' })).toBeVisible()
  // The duration is worked out from the exercises, as the runner leads them
  // (the figure itself: e2e/session-duration.spec.ts)
  await expect(next).toContainText(/7 esercizi · ~\d+′/)
  // The duration moved into that line, the jumpsets into the list
  await expect(next).not.toContainText('3 jumpset')

  // A: three jumpsets and the lunges, all 7 exercises, each pair read as one step
  const steps = next.getByRole('listitem')
  await expect(steps).toHaveCount(4)
  await expect(steps.nth(0)).toHaveText(/Jumpset 1: Trazioni zavorrate e Spinte con manubri$/)
  await expect(steps.nth(1)).toHaveText(/Jumpset 2: Deltoidi posteriori e Alzate laterali$/)
  await expect(steps.nth(2)).toHaveText(/Jumpset 3: Curl bicipiti alla lat machine e Push down$/)
  await expect(steps.nth(3)).toHaveText('07Affondi posteriori al Multipower')
  await expect(steps.nth(0)).toContainText('J1')

  // The numbers: no week in here, it's in the pill at the top
  const numbers = page.getByTestId('completed-count').locator('..')
  await expect(numbers).toHaveText(/^0Completati0gStreak0Serie questa settimana$/)
  await expect(page.getByText('Settimana', { exact: true })).toHaveCount(0)

  // Today's tile is marked, the others aren't
  const week = page.getByTestId('pt-week')
  await expect(week.getByRole('button', { name: 'A: Dorso, spalle e braccia, oggi' })).toContainText('Oggi')
  await expect(week.getByRole('button', { name: /^B: / })).not.toContainText('Oggi')

  // The warm-up, first step of the list, opens its page; "Allenati" the session
  await next.getByRole('button', { name: "Riscaldamento 5'" }).click()
  await expect(page).toHaveURL(/#\/warmup$/)
  await page.goBack()
  await page.getByRole('button', { name: 'Allenati' }).click()
  await expect(page).toHaveURL(/#\/workout\/1\/a$/)
})

test('a session with no jumpsets lists every exercise on its own, numbered', async ({ page }) => {
  const a = CARD.weeks[0].days.find((d) => d.dayOfWeek === 'a')!
  const plain = { ...a, exercises: a.exercises.slice(0, 3).map((e) => ({ ...e, jumpset: undefined })) }
  await pt(page, { dayOverrides: { 'chiurazzi_ottobre:1:a': plain } })
  await page.goto('#/')

  const steps = page.getByTestId('pt-next').getByRole('listitem')
  await expect(steps).toHaveText(['01Trazioni zavorrate', '02Spinte con manubri', '03Deltoidi posteriori'])
  await expect(page.getByTestId('pt-next')).toContainText('3 esercizi')
})

test('with reduced motion the rays stand still and "Allenati" presses without a transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await pt(page)
  await page.goto('#/')
  const rays = page.getByTestId('pt-wordmark').locator('.poster-sunburst')
  await expect(rays).toHaveAttribute('aria-hidden', 'true')
  await expect(rays).toHaveCSS('animation-name', 'none')

  // Pressed: 4px down and right, the shadow gone, at once
  const button = page.getByRole('button', { name: 'Allenati' })
  const box = (await button.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect.poll(async () => (await button.boundingBox())!.x - box.x).toBe(4)
  await expect(button).toHaveCSS('box-shadow', /0px 0px 0px/)
  await page.mouse.up()
})
