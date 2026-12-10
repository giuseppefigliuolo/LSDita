import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// "Appeso" on the final screen: the seconds actually hung. Rests, the
// "Preparati" countdown, pauses and reps-counted sets never count; a hang cut
// short counts what was done.

const DAY = {
  dayOfWeek: 'monday',
  type: 'finger_strength',
  title: 'Test tempo appeso',
  icon: 'hangboard',
  description: '',
  exercises: [
    {
      id: 'tut-hang',
      name: 'Sospensioni',
      description: '',
      equipment: 'hangboard',
      type: 'timed_hang',
      illustration: 'max-hang',
      sets: 2,
      repsPerSet: 1,
      hangTime: 40,
      restBetweenReps: 0,
      restBetweenSets: 20,
    },
    {
      id: 'tut-repeaters',
      name: 'Repeaters',
      description: '',
      equipment: 'hangboard',
      type: 'repeaters',
      illustration: 'repeaters',
      sets: 1,
      repsPerSet: 2,
      hangTime: 7,
      restBetweenReps: 3,
      restBetweenSets: 0,
    },
    {
      id: 'tut-reps',
      name: 'Trazioni',
      description: '',
      equipment: 'pull_up_bar',
      type: 'reps',
      illustration: 'pullups',
      sets: 1,
      repsPerSet: 5,
      hangTime: 0,
      restBetweenReps: 0,
      restBetweenSets: 0,
    },
  ],
}

const KEY = 'lead_autumn_2026:2:monday'

async function seedDay(page: Page, session?: Record<string, unknown>) {
  await page.addInitScript(
    ({ day, key, session }) => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem(
        'LSDita-settings',
        JSON.stringify({
          state: { selectedProgram: 'lead_autumn_2026', countdownDuration: 3, dayOverrides: { [key]: day } },
          version: 0,
        }),
      )
      if (session) {
        localStorage.setItem('LSDita-session-progress', JSON.stringify({ state: { sessions: { [key]: session } }, version: 0 }))
      }
    },
    { day: DAY, key: KEY, session },
  )
}

/** The number on the final screen's tile named `label` */
const stat = (page: Page, label: string) =>
  page.locator('div', { has: page.getByText(label, { exact: true }) }).last().locator('p').first()
const spoken = (page: Page) => page.evaluate(() => window.__spokenTexts ?? [])

test('Appeso counts the seconds actually hung, nothing else', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-12T10:00:00+02:00') })
  await seedDay(page)
  await page.goto('#/workout/2/monday/active')
  await expect(page.getByText('Esercizio 1 di 3')).toBeVisible()
  // Time moves only when the test moves it, so the sums are exact. A paused
  // clock stalls framer-motion's phase fades, so each phase change is followed
  // by what the app says, and the bar buttons (outside the fade) are used.
  await page.clock.pauseAt(new Date('2026-10-12T10:01:00+02:00'))
  let heard = 0
  /** The app has said its next line (a new phase began) and React has started that phase's timer */
  async function next(line: string | RegExp) {
    await expect.poll(async () => (await spoken(page)).slice(heard).find((t) => (typeof line === 'string' ? t === line : line.test(t)))).toBeTruthy()
    heard = (await spoken(page)).length
    // Real time: lets the phase's effect start its timer, the page clock stays put
    await page.waitForTimeout(100)
  }
  const run = (ms: number) => page.clock.fastForward(ms)

  // Set 1: the countdown, then the whole 40″ hang (40)
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await next('Preparati!')
  await run(3000)
  await next(/vai!$/i)
  await run(40_000)

  // The 20″ rest runs out. Set 2 hangs 4″ and pauses for 30″, which starts it
  // over through the countdown: cut short after 3″ this time (4 + 3)
  await next(/^Riposo/)
  await run(20_000)
  await next(/vai!$/i)
  await run(4000)
  await page.getByLabel('Pausa', { exact: true }).click()
  await expect(page.getByLabel('Riprendi', { exact: true })).toBeVisible()
  await run(30_000)
  await page.getByLabel('Riprendi', { exact: true }).click()
  await next('Preparati!')
  await run(3000)
  await next(/vai!$/i)
  await run(3000)
  await page.getByLabel('Salta timer').click()
  await next(/^Esercizio completato!/)
  await page.getByLabel('Passa al prossimo esercizio').click()

  // The checkpoint keeps the count, so an interrupted session resumes with it
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem('LSDita-session-progress')!).state.sessions[key], KEY)
  expect(saved.hangSeconds).toBe(47)

  // Repeaters: 7″ on, 3″ off, 7″ on (14)
  await expect(page.getByText('Esercizio 2 di 3')).toBeVisible()
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await next('Preparati!')
  await run(3000)
  await next(/vai!$/i)
  await run(7000)
  await next(/.+/)
  await run(3000)
  await next(/vai!$/i)
  await run(7000)
  await next(/^Esercizio completato!/)
  await page.getByLabel('Passa al prossimo esercizio').click()

  // Pull-ups are counted in reps: nothing to add
  await expect(page.getByText('Esercizio 3 di 3')).toBeVisible()
  await page.getByRole('button', { name: /^Inizia/ }).click()
  // "Serie fatta" takes taps 300ms after it shows (no double tap): on the paused clock
  await run(400)
  await page.getByLabel('Serie fatta').click()

  await expect(page.getByText('Allenamento Completato!')).toBeVisible()
  await expect(stat(page, 'Appeso')).toHaveText('1′01″')
  await page.getByRole('button', { name: 'Salva' }).click()
  await expect(page).toHaveURL(/#\/$/)
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-workout-store')!).state)
  expect(stored.completedWorkouts[0]).toMatchObject({ hangSeconds: 61, exercisesCompleted: 3, partial: false })
})

function snapshot(extra: Record<string, unknown>) {
  const now = Date.now()
  return {
    exerciseIds: ['tut-hang', 'tut-repeaters', 'tut-reps'],
    exerciseIndex: 2,
    currentSet: 1,
    overrides: {},
    skippedExercises: [],
    completedExercises: 2,
    elapsedSeconds: 2722,
    startedAt: now - 2_800_000,
    dateStr: new Date(now).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }),
    updatedAt: new Date(now).toISOString(),
    ...extra,
  }
}

async function finishResumed(page: Page) {
  await page.goto('#/workout/2/monday')
  await page.getByRole('button', { name: /Riprendi · 3\/3/ }).click()
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByLabel('Serie fatta').click()
  await expect(page.getByText('Allenamento Completato!')).toBeVisible()
}

for (const [width, height] of [
  [320, 568],
  [375, 812],
]) {
  test(`a resumed session adds to what was hung before; the four tiles fit ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await seedDay(page, snapshot({ hangSeconds: 1510 }))
    await finishResumed(page)

    // A long session: the widest values the tiles show
    await expect(stat(page, 'Appeso')).toHaveText('25′10″')
    await expect(stat(page, 'Durata')).toHaveText(/^45:2\d$/)
    const tiles = await page.locator('.grid-cols-2 > div').evaluateAll((els) =>
      els.map((el) => {
        const box = el.getBoundingClientRect()
        const value = el.querySelector('p')!
        const text = value.getBoundingClientRect()
        return {
          label: el.textContent,
          x: box.x,
          right: box.right,
          top: box.top,
          fits: value.scrollWidth <= value.clientWidth && text.left >= box.left && text.right <= box.right,
        }
      }),
    )
    expect(tiles).toHaveLength(4)
    // Two by two (tilted a little each), every value inside its tile, nothing past the screen edge
    expect(Math.abs(tiles[0].top - tiles[1].top)).toBeLessThan(10)
    expect(Math.abs(tiles[2].top - tiles[3].top)).toBeLessThan(10)
    expect(tiles[2].top - tiles[0].top).toBeGreaterThan(40)
    for (const t of tiles) {
      expect(t.fits, t.label!).toBe(true)
      expect(t.x).toBeGreaterThanOrEqual(0)
      expect(t.right).toBeLessThanOrEqual(width)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
}

test('a session saved before the count existed still resumes, from 0″', async ({ page }) => {
  await seedDay(page, snapshot({}))
  await finishResumed(page)
  await expect(stat(page, 'Appeso')).toHaveText('0″')
})
