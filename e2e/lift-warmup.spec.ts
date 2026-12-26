import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { expect, PT_SETTINGS, seedStorage, test } from './fixtures'

/**
 * The warm-up of a lift: when it starts, the runner puts its warm-up sets
 * before the first real set, worked out on that set's kilos, longer on the
 * heavy lifts (bench press 3) than on the light ones. A tester's ask: "after
 * the bench, the lat machine says 50 kg × 6, then 70 kg × 3–4, then 90 kg",
 * instead of a note sending you back to the session's warm-up. They are not
 * logged, and they can be skipped: once from the set, or for good from the
 * preview's switch.
 */

// The app's own default: every warm-up on
test.use({ liftWarmupOff: null })

const CARD = JSON.parse(readFileSync(new URL('../src/data/training-program-chiurazzi-ottobre.json', import.meta.url), 'utf8'))
const LEAD = JSON.parse(readFileSync(new URL('../src/data/training-program-lead-autumn-2026.json', import.meta.url), 'utf8'))

const setLog = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('LSDita-set-log') ?? '{"state":{"entries":[]}}').state.entries as {
        track: string
        sets: { kg: number; reps: number }[]
      }[],
  )
const warmupOff = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-lift-warmup') ?? '{"state":{"off":[]}}').state.off as string[])
const spoken = (page: Page) => page.evaluate(() => window.__spokenTexts ?? [])

const kg = (page: Page) => page.getByRole('textbox', { name: 'Chili' })
/** The kilos of the warm-up set under way: "50 kg", "14 kg per manubrio", "Corpo libero" */
const load = (page: Page) => page.getByTestId('warmup-kg')
/** The kilos of the warm-up set under way, as typed in its pill */
const loadKg = (page: Page) => load(page).getByRole('textbox', { name: 'Chili' })
const reps = (page: Page) => page.getByRole('textbox', { name: 'Ripetizioni' })
/** The warm-up's short segments in the set bar (drawn for the eye only) */
const warmupSegments = (page: Page) => page.locator('[data-testid=set-bar] li[data-warmup]')

test('lat machine 90 kg: 50 × 6, then 70 × 3, then the first set at 90, and only that is logged', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T18:00:00') })
  await seedStorage(page, PT_SETTINGS)
  await page.goto('#/workout/1/b/active')

  // The bench press goes, the lat machine comes next
  await page.getByRole('button', { name: 'Salta', exact: true }).click()
  await page.getByRole('button', { name: 'Salta', exact: true }).last().click()
  await expect(page.getByRole('heading', { name: 'Lat machine' })).toBeVisible()

  // The preview says what's coming
  const plan = page.getByTestId('warmup-plan')
  await expect(plan).toContainText('50 kg × 6 · 70 kg × 3')
  await expect(plan).toContainText('poi la prima serie, 90 kg × 5')
  await expect(plan.getByRole('switch', { name: 'Riscaldamento' })).toBeChecked()

  await page.getByRole('button', { name: /^Inizia/ }).click()

  // Warm-up 1: 50 kg × 6, said out loud with the lift's name
  await expect(page.getByTestId('set-bar-label')).toHaveText('Riscaldamento 1 di 2')
  await expect(page.getByTestId('warmup-then')).toHaveText('Poi: 90 kg × 5')
  await expect(loadKg(page)).toHaveValue('50')
  await expect(reps(page)).toHaveValue('6')
  await expect(warmupSegments(page)).toHaveCount(2)
  await expect.poll(() => spoken(page)).toContain('Lat machine. Riscaldamento 1 di 2: 50 chili per 6')

  // A minute's rest, cut short: warm-up 2, 70 kg × 3. The clock stands still
  // while the rest is read: a clock running on goes past the first second
  // before a slow page gets to the check (at 60″ the rest says "1 minuto",
  // at 58″ "58 secondi"). One step of 250 ms lets the rest's 200 ms tick run.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000)
  await page.getByRole('button', { name: 'Riscaldamento 1 fatto' }).click()
  await expect(page.getByTestId('next-card')).toContainText('Riscaldamento 2 di 2')
  await expect(page.getByTestId('next-numbers')).toHaveText(/^70 kg\s*× 3/)
  await page.clock.runFor(250)
  await expect(page.getByRole('timer')).toHaveAccessibleName('Recupero, 1 minuto')
  await page.clock.resume()
  await page.getByRole('button', { name: 'Vai subito' }).click()
  await expect(page.getByTestId('set-bar-label')).toHaveText('Riscaldamento 2 di 2')
  await expect(page.getByTestId('warmup-then')).toHaveText('Poi: 90 kg × 5')
  await expect(loadKg(page)).toHaveValue('70')
  await expect(reps(page)).toHaveValue('3')
  await expect.poll(() => spoken(page)).toContain('Riscaldamento 2 di 2: 70 chili per 3')

  // After the last one a rest that runs out by itself into the first real set,
  // at the card's 90 kg. The clock stands still and the test moves it on in
  // short steps, every frame and timer in them run (one long jump would give
  // framer-motion and the rest's tick a single frame), until the set is called.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000)
  await page.getByRole('button', { name: 'Riscaldamento 2 fatto' }).click()
  await expect(page.getByTestId('next-card')).toContainText('Serie 1 di 3')
  await expect(page.getByTestId('next-numbers')).toHaveText(/^90 kg\s*× 5/)
  const called = async () => (await spoken(page)).at(-1) === 'Serie 1. Vai!'
  for (let ms = 0; ms < 65_000 && !(await called()); ms += 250) await page.clock.runFor(250)
  await expect.poll(async () => (await spoken(page)).at(-1)).toBe('Serie 1. Vai!')
  await page.clock.resume()
  await expect(kg(page)).toHaveValue('90')
  await expect(warmupSegments(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Serie fatta' }).click()
  const lat = (await setLog(page)).find((e) => e.track === 'gc-lat-machine')
  expect(lat?.sets).toEqual([{ kg: 90, reps: 5 }])
})

test('bench press warms up longer than lateral raises: 3 sets against 1', async ({ page }) => {
  await seedStorage(page, PT_SETTINGS)
  await page.goto('#/workout/1/b/active')
  await expect(page.getByTestId('warmup-plan')).toContainText('40 kg × 8 · 55 kg × 4 · 70 kg × 2')

  await page.goto('#/workout/1/a/active')
  await page.reload()
  // Third pair of day A: rear delts and lateral raises (14 kg)
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Salta', exact: true }).click()
    await page.getByRole('button', { name: 'Salta', exact: true }).last().click()
  }
  const plan = page.getByTestId('warmup-plan')
  await expect(plan).toContainText('Deltoidi posteriori')
  await expect(plan).toContainText('Alzate laterali')
  await expect(plan.getByRole('listitem').nth(1)).toContainText(/^Alzate laterali8 kg × 10poi/)
})

test('"Salta riscaldamento" goes straight to the first set, this time only', async ({ page }) => {
  await seedStorage(page, PT_SETTINGS)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(loadKg(page)).toHaveValue('40')

  await page.getByRole('button', { name: 'Riscaldamento 1 fatto' }).click()
  await page.getByRole('button', { name: 'Vai subito' }).click()
  await expect(loadKg(page)).toHaveValue('55')
  await page.getByRole('button', { name: 'Salta riscaldamento' }).click()
  await expect(kg(page)).toHaveValue('80')
  expect(await warmupOff(page)).toEqual([])

  // Next time it's there again
  await page.reload()
  await expect(page.getByTestId('warmup-plan').getByRole('switch')).toBeChecked()
})

test('the × on a warm-up set: only this one, the whole warm-up or the whole lift', async ({ page }) => {
  await seedStorage(page, PT_SETTINGS)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(loadKg(page)).toHaveValue('40')

  // Only this one: the next warm-up set, no rest
  await page.getByRole('button', { name: 'Serie non fatta' }).click()
  await expect(page.getByText('Solo il riscaldamento 1 di 3, tutto il riscaldamento o tutto l\'esercizio.')).toBeVisible()
  await page.getByRole('button', { name: 'Solo questo riscaldamento' }).click()
  await expect(loadKg(page)).toHaveValue('55')

  // Annulla leaves it where it was
  await page.getByRole('button', { name: 'Serie non fatta' }).click()
  await page.getByRole('button', { name: 'Annulla' }).click()
  await expect(loadKg(page)).toHaveValue('55')

  // The whole warm-up: the first set
  await page.getByRole('button', { name: 'Serie non fatta' }).click()
  await page.getByRole('button', { name: 'Tutto il riscaldamento' }).click()
  await expect(kg(page)).toHaveValue('80')
  expect((await setLog(page)).find((e) => e.track === 'gc-panca')).toBeUndefined()
})

test('the × on the last warm-up set: the warm-up or the lift, with no second question', async ({ page }) => {
  await seedStorage(page, PT_SETTINGS)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Serie non fatta' }).click()
    await page.getByRole('button', { name: 'Solo questo riscaldamento' }).click()
  }
  await expect(loadKg(page)).toHaveValue('70')
  await page.getByRole('button', { name: 'Serie non fatta' }).click()
  await expect(page.getByRole('button', { name: 'Solo il riscaldamento' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tutto il riscaldamento' })).toHaveCount(0)
  await page.getByRole('button', { name: "Tutto l'esercizio" }).click()
  // Straight to the next lift: no runner dialog on top
  await expect(page.getByText('Cosa salti?')).toHaveCount(0)
  await expect(page.getByText('Saltare esercizio?')).toHaveCount(0)
  await expect(load(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Inizia/ })).toBeVisible()
})

test('the switch in the preview turns a lift\'s warm-up off for the sessions to come', async ({ page }) => {
  await seedStorage(page, PT_SETTINGS)
  await page.goto('#/workout/1/b/active')
  const plan = page.getByTestId('warmup-plan')
  await plan.getByRole('switch', { name: 'Riscaldamento' }).click()
  await expect(plan).toContainText('Spento: parti dalla prima serie')
  expect(await warmupOff(page)).toEqual(['gc-panca'])

  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(kg(page)).toHaveValue('80')
  await expect(warmupSegments(page)).toHaveCount(0)

  // Still off next time; back on from the same switch
  await page.goto('#/workout/1/b/active')
  await page.reload()
  await expect(plan.getByRole('switch')).not.toBeChecked()
  await plan.getByRole('switch').click()
  expect(await warmupOff(page)).toEqual([])
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(loadKg(page)).toHaveValue('40')
})

const savedWarmups = (page: Page) =>
  page.evaluate(
    () =>
      (JSON.parse(localStorage.getItem('LSDita-lift-warmup') ?? '{"state":{}}').state.saved ?? {}) as Record<
        string,
        { workKg: number; sets: { kg: number; reps: number }[] }
      >,
  )

test('− and + change a warm-up set, and the lift starts from it next time', async ({ page }) => {
  await seedStorage(page, PT_SETTINGS)
  await page.goto('#/workout/1/b/active')
  await expect(page.getByTestId('warmup-plan')).toContainText('40 kg × 8 · 55 kg × 4 · 70 kg × 2')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  // Bench press, warm-up 1: 40 × 8 becomes 45 × 10
  await expect(loadKg(page)).toHaveValue('40')
  await page.getByRole('button', { name: 'Più peso' }).click()
  await page.getByRole('button', { name: 'Più peso' }).click()
  await expect(loadKg(page)).toHaveValue('45')
  await page.getByRole('button', { name: 'Più ripetizioni' }).click()
  await page.getByRole('button', { name: 'Più ripetizioni' }).click()
  await expect(reps(page)).toHaveValue('10')
  // Nothing remembered before it's done
  expect(await savedWarmups(page)).toEqual({})
  await page.getByRole('button', { name: 'Riscaldamento 1 fatto' }).click()
  await expect(page.getByTestId('last-set')).toContainText('riscaldamento 1 · 45 kg × 10')
  expect((await savedWarmups(page))['gc-panca']).toEqual({
    workKg: 80,
    sets: [
      { kg: 45, reps: 10 },
      { kg: 55, reps: 4 },
      { kg: 70, reps: 2 },
    ],
  })

  // The next time the bench press starts, from 80 kg again
  await page.reload()
  await expect(page.getByTestId('warmup-plan')).toContainText('45 kg × 10 · 55 kg × 4 · 70 kg × 2')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(loadKg(page)).toHaveValue('45')
  await expect(reps(page)).toHaveValue('10')
  await expect.poll(() => spoken(page)).toContain('Panca piana. Riscaldamento 1 di 3: 45 chili per 10')
  // A set left as it was changes nothing
  await page.getByRole('button', { name: 'Riscaldamento 1 fatto' }).click()
  expect((await savedWarmups(page))['gc-panca'].sets[0]).toEqual({ kg: 45, reps: 10 })
})

test('a warm-up changed by hand belongs to the kilos actually lifted after it', async ({ page }) => {
  await seedStorage(page, PT_SETTINGS)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('button', { name: 'Più ripetizioni' }).click()
  await page.getByRole('button', { name: 'Riscaldamento 1 fatto' }).click()
  await page.getByRole('button', { name: 'Vai subito' }).click()
  await page.getByRole('button', { name: 'Salta riscaldamento' }).click()

  // The first set at 85 instead of 80: the warm-up was for 85
  await expect(kg(page)).toHaveValue('80')
  await kg(page).fill('85')
  await kg(page).blur()
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  expect((await setLog(page)).find((e) => e.track === 'gc-panca')?.sets[0]).toEqual({ kg: 85, reps: 6 })
  expect((await savedWarmups(page))['gc-panca']).toEqual({
    workKg: 85,
    sets: [
      { kg: 40, reps: 9 },
      { kg: 55, reps: 4 },
      { kg: 70, reps: 2 },
    ],
  })
})

test('a jumpset warms up like a jumpset: a set of each, no rest between, then the first sets', async ({ page }) => {
  await seedStorage(page, PT_SETTINGS)
  await page.goto('#/workout/1/a/active')

  // Both lifts in the preview, each with its switch
  const plan = page.getByTestId('warmup-plan')
  await expect(plan.getByRole('listitem')).toHaveCount(2)
  await expect(plan.getByRole('listitem').nth(0)).toContainText('corpo libero × 5 · +5 kg × 3')
  await expect(plan.getByRole('listitem').nth(1)).toContainText('14 kg × 6 · 18 kg × 3')
  await expect(plan.getByRole('switch', { name: 'Riscaldamento di Spinte con manubri' })).toBeChecked()

  const title = (name: string) => page.getByRole('button', { name: `Info esercizio: ${name}` })
  await page.getByRole('button', { name: /^Inizia/ }).click()

  // Pull-ups bodyweight, straight on to the dumbbells (no rest), then the rest
  await expect(title('Trazioni zavorrate')).toBeVisible()
  await expect(loadKg(page)).toHaveValue('0')
  await expect(load(page)).toContainText('corpo libero')
  await page.getByRole('button', { name: 'Riscaldamento 1 fatto' }).click()
  await expect(title('Spinte con manubri')).toBeVisible()
  await expect(loadKg(page)).toHaveValue('14')
  // No "poi +10 kg" here: that's the pull-ups' set
  await expect(page.getByText('Riscaldamento 2 di 4', { exact: true })).toBeVisible()
  await expect.poll(() => spoken(page)).toContain('Spinte con manubri. Riscaldamento 2 di 4: 14 chili per 6')
  await page.getByRole('button', { name: 'Riscaldamento 2 fatto' }).click()
  await expect(page.getByTestId('next-card')).toContainText('Trazioni zavorrate')
  await expect(page.getByTestId('next-numbers')).toHaveText(/^\+5 kg\s*× 3/)
  await page.getByRole('button', { name: 'Vai subito' }).click()

  // Half the ballast, then the heavier dumbbells
  await expect(title('Trazioni zavorrate')).toBeVisible()
  await expect(loadKg(page)).toHaveValue('5')
  await page.getByRole('button', { name: 'Riscaldamento 3 fatto' }).click()
  await expect(loadKg(page)).toHaveValue('18')
  await page.getByRole('button', { name: 'Riscaldamento 4 fatto' }).click()
  await page.getByRole('button', { name: 'Vai subito' }).click()

  // Set 1 of the pull-ups, a minute's rest, then the dumbbells' set 1 with no warm-up of their own
  await expect(kg(page)).toHaveValue('10')
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  await page.getByLabel('Salta timer').click()
  await expect(title('Spinte con manubri')).toBeVisible()
  await expect(kg(page)).toHaveValue('24')
  await expect(warmupSegments(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Serie fatta' }).click()

  // The pair's rest, then set 2 of the pull-ups: no warm-up this time
  await page.getByRole('button', { name: /Salta/ }).first().click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Trazioni zavorrate' })).toBeVisible()
  await expect(kg(page)).toHaveValue('10')
  await expect(warmupSegments(page)).toHaveCount(0)
})

test('after the pull-ups the lat machine is already warm: no warm-up, unless switched back on', async ({ page }) => {
  // Day A cut down to one set of pull-ups (out of their jumpset) and the lat machine of day B
  const a = CARD.weeks[0].days.find((d: { dayOfWeek: string }) => d.dayOfWeek === 'a')
  const b = CARD.weeks[0].days.find((d: { dayOfWeek: string }) => d.dayOfWeek === 'b')
  const pullUps = { ...a.exercises.find((e: { track?: string }) => e.track === 'gc-trazioni'), sets: 1, jumpset: undefined }
  const lat = b.exercises.find((e: { track?: string }) => e.track === 'gc-lat-machine')
  await seedStorage(page, { ...PT_SETTINGS, dayOverrides: { 'chiurazzi_ottobre:1:a': { ...a, exercises: [pullUps, lat] } } })
  await page.goto('#/workout/1/a/active')

  // The pull-ups warm up as always
  await expect(page.getByTestId('warmup-plan')).toContainText('corpo libero × 5')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('button', { name: 'Salta riscaldamento' }).click()
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  await page.getByRole('button', { name: 'Passa al prossimo esercizio' }).click()

  // The lat machine: same muscles, already warm
  await expect(page.getByRole('heading', { name: 'Lat machine' })).toBeVisible()
  const plan = page.getByTestId('warmup-plan')
  await expect(plan).toContainText('Già caldo dopo Trazioni zavorrate: parti dalla prima serie')
  const toggle = plan.getByRole('switch', { name: 'Riscaldamento' })
  await expect(toggle).not.toBeChecked()

  // Back on for this time only: not remembered as a choice
  await toggle.click()
  await expect(toggle).toBeChecked()
  await expect(plan).toContainText('poi la prima serie, 90 kg × 5')
  expect(await warmupOff(page)).toEqual([])
  // And off again
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  expect(await warmupOff(page)).toEqual([])

  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(kg(page)).toHaveValue('90')
  await expect(warmupSegments(page)).toHaveCount(0)
})

test('lateral raises still warm up after raised-feet push-ups', async ({ page }) => {
  await seedStorage(
    page,
    { selectedProgram: 'lead_autumn_2026' },
    {
      'LSDita-set-log': {
        state: {
          entries: [
            {
              id: 'lead_autumn_2026-alzate-laterali-con-manubri:1',
              track: 'lead_autumn_2026-alzate-laterali-con-manubri',
              exerciseName: 'Alzate laterali con manubri',
              programId: 'lead_autumn_2026',
              weekNumber: 1,
              date: '2026-12-10',
              runId: '1',
              sets: [{ kg: 8, reps: 12 }],
            },
          ],
        },
        version: 0,
      },
    },
  )
  await page.goto('#/workout/1/casa-a/active')
  await expect(page.getByRole('heading', { name: 'Piegamenti con piedi rialzati' })).toBeVisible()
  await page.getByRole('button', { name: /^Inizia/ }).click()
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Serie fatta' }).click()
    if (i < 2) await page.getByLabel('Salta timer').click()
  }
  await page.getByRole('button', { name: 'Passa al prossimo esercizio' }).click()
  await expect(page.getByRole('heading', { name: 'Alzate laterali con manubri' })).toBeVisible()
  const plan = page.getByTestId('warmup-plan')
  await expect(plan).toContainText('4 kg × 10')
  await expect(plan).not.toContainText('Già caldo')
  await expect(plan.getByRole('switch', { name: 'Riscaldamento' })).toBeChecked()
})

test('a lift never done, with no kilos on the card: "Con che peso parti?", then its warm-up and its first set', async ({ page }) => {
  await page.goto('#/workout/1/casa-a/active')
  // The raised-feet push-ups (bodyweight) ask nothing
  await expect(page.getByRole('heading', { name: 'Piegamenti con piedi rialzati' })).toBeVisible()
  await expect(page.getByTestId('start-kg')).toHaveCount(0)
  await page.getByRole('button', { name: 'Salta', exact: true }).click()
  await page.getByRole('button', { name: 'Salta', exact: true }).last().click()

  // Lateral raises: no kilos to start from, so no warm-up yet
  await expect(page.getByRole('heading', { name: 'Alzate laterali con manubri' })).toBeVisible()
  const start = page.getByTestId('start-kg')
  await expect(start).toContainText('Con che peso parti?')
  await expect(page.getByTestId('warmup-plan')).toHaveCount(0)

  // 6 kg a dumbbell, three taps of the card's 2 kg: the warm-up appears
  for (let i = 0; i < 3; i++) await start.getByRole('button', { name: 'Più peso' }).click()
  await expect(start.getByRole('textbox', { name: 'Chili' })).toHaveValue('6')
  await expect(start).toContainText('per manubrio')
  const plan = page.getByTestId('warmup-plan')
  await expect(plan).toContainText('4 kg × 10')
  await expect(plan).toContainText('poi la prima serie, 6 kg × 12')

  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(loadKg(page)).toHaveValue('4')
  await expect(page.getByTestId('warmup-then')).toHaveText('Poi: 6 kg × 12')
  await page.getByRole('button', { name: 'Riscaldamento 1 fatto' }).click()
  await expect(page.getByTestId('next-numbers')).toHaveText(/^6 kg\s*× 12/)
  await page.getByRole('button', { name: 'Vai subito' }).click()

  // The first set starts from the kilos picked, and the set log keeps them
  await expect(kg(page)).toHaveValue('6')
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  await expect
    .poll(async () => (await setLog(page)).find((e) => e.track === 'lead_autumn_2026-alzate-laterali-con-manubri')?.sets)
    .toEqual([{ kg: 6, reps: 12 }])
})

test('a climbing program\'s weighted pull-ups warm up too', async ({ page }) => {
  const day = LEAD.weeks[0].days.find((d: { dayOfWeek: string }) => d.dayOfWeek === 'casa-b')
  const pullUps = day.exercises.find((e: { track?: string }) => e.track === 'lead_autumn_2026-trazioni-zavorrate')
  await seedStorage(page, {
    selectedProgram: 'lead_autumn_2026',
    dayOverrides: { 'lead_autumn_2026:1:casa-b': { ...day, exercises: [pullUps] } },
  })
  await page.goto('#/workout/1/casa-b/active')
  await expect(page.getByTestId('warmup-plan')).toContainText('corpo libero × 5 · +4 kg × 3')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(loadKg(page)).toHaveValue('0')
  await expect(load(page)).toContainText('corpo libero')
})

/** Waits out an entrance: three reads in a row of every box the same */
async function settled(targets: Locator[]) {
  const reads: string[] = []
  await expect
    .poll(
      async () => {
        const boxes = await Promise.all(targets.map((t) => t.boundingBox()))
        if (boxes.some((b) => b == null)) return false
        reads.push(JSON.stringify(boxes.map((b) => [b!.x, b!.y, b!.width, b!.height].map(Math.round))))
        const last = reads.slice(-3)
        return last.length === 3 && last.every((r) => r === last[0])
      },
      { intervals: [120] },
    )
    .toBe(true)
}

test.describe('on a 320×568 phone', () => {
  test.use({ viewport: { width: 320, height: 568 } })

  test('a warm-up set fits: the set bar on one row, "Salta riscaldamento" above the bar', async ({ page }) => {
    // Five sets of bench press: three short warm-up segments and five long ones
    const b = CARD.weeks[0].days.find((d: { dayOfWeek: string }) => d.dayOfWeek === 'b')
    await seedStorage(page, {
      ...PT_SETTINGS,
      dayOverrides: {
        'chiurazzi_ottobre:1:b': { ...b, exercises: [{ ...b.exercises[0], sets: 5 }, ...b.exercises.slice(1)] },
      },
    })
    await page.goto('#/workout/1/b/active')
    await page.getByRole('button', { name: /^Inizia/ }).click()
    const done = page.getByRole('button', { name: 'Riscaldamento 1 fatto' })
    await expect(done).toBeVisible()
    await expect(warmupSegments(page)).toHaveCount(3)
    // The set's entrance over: the bar, the skip pill and the kilos stop moving
    await settled([
      warmupSegments(page).first(),
      page.locator('[data-testid=set-bar] li').last(),
      page.getByRole('button', { name: 'Salta riscaldamento' }),
      load(page),
      done,
    ])

    const first = (await warmupSegments(page).first().boundingBox())!
    const lastSet = (await page.locator('[data-testid=set-bar] li').last().boundingBox())!
    expect(Math.abs(first.y - lastSet.y), 'one row').toBeLessThan(2)
    expect(lastSet.x + lastSet.width).toBeLessThanOrEqual(320 - 20)
    expect(first.width, 'a warm-up segment is short').toBeLessThan(lastSet.width)

    await expect(page.getByTestId('set-bar-label')).toHaveText('Riscaldamento 1 di 3')
    const skip = (await page.getByRole('button', { name: 'Salta riscaldamento' }).boundingBox())!
    const bar = (await done.boundingBox())!
    expect(skip.y + skip.height, 'clear of the bar').toBeLessThanOrEqual(bar.y - 12)
    const reps = (await page.getByText('Ripetizioni', { exact: true }).boundingBox())!
    expect(reps.y + reps.height, 'the reps clear of the kilos').toBeLessThan((await load(page).boundingBox())!.y)
  })
})

/** Lead's lateral raises logged three times at 8 kg, the reps not going up */
async function stuckRaises(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-set-log')) return
    const at = (runId: string, date: string, reps: number[]) => ({
      id: `lead_autumn_2026-alzate-laterali-con-manubri:${runId}`,
      track: 'lead_autumn_2026-alzate-laterali-con-manubri',
      exerciseName: 'Alzate laterali con manubri',
      programId: 'lead_autumn_2026',
      weekNumber: 1,
      date,
      runId,
      sets: reps.map((r) => ({ kg: 8, reps: r })),
    })
    localStorage.setItem(
      'LSDita-set-log',
      JSON.stringify({
        state: { entries: [at('1', '2026-12-01', [12, 11, 10]), at('2', '2026-12-05', [12, 11, 11]), at('3', '2026-12-09', [12, 10, 10])] },
        version: 0,
      }),
    )
  })
}

/** Impostazioni › "Consigli sui carichi", on until turned off */
async function turnOffLoadAdvice(page: Page) {
  await page.goto('#/settings')
  const advice = page.getByRole('switch', { name: 'Consigli sui carichi' })
  await expect(advice).toHaveAttribute('aria-checked', 'true')
  await advice.click()
  await expect(advice).toHaveAttribute('aria-checked', 'false')
}

async function toRaises(page: Page, week: number) {
  await page.goto(`#/workout/${week}/casa-a/active`)
  await page.getByRole('button', { name: 'Salta', exact: true }).click()
  await page.getByRole('button', { name: 'Salta', exact: true }).last().click()
  await expect(page.getByRole('heading', { name: 'Alzate laterali con manubri' })).toBeVisible()
}

test('a lift stuck at the same kilos three times: "Fermo da 3 volte" and a way to get going again', async ({ page }) => {
  await stuckRaises(page)
  await toRaises(page, 1)
  const stall = page.getByTestId('stall')
  await expect(stall).toContainText('Fermo da 3 volte')
  await expect(stall).toContainText('Sempre 8 kg, e le ripetizioni non salgono. Prova a scendere a 6 kg e a risalire')
  // Last time and its warm-up still there: only a hint, nothing changes by itself
  await expect(page.getByTestId('last-time')).toContainText('8 kg × 12 · 10 · 10')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('button', { name: 'Riscaldamento 1 fatto' }).click()
  await page.getByRole('button', { name: 'Vai subito' }).click()
  await expect(kg(page)).toHaveValue('8')
})

test('with "Consigli sui carichi" off the preview only says last time', async ({ page }) => {
  await stuckRaises(page)
  await turnOffLoadAdvice(page)
  await toRaises(page, 1)
  await expect(page.getByTestId('last-time')).toContainText('8 kg × 12 · 10 · 10')
  await expect(page.getByTestId('stall')).toHaveCount(0)
})

test('in a deload week staying at the same kilos is the point: no "Fermo"', async ({ page }) => {
  await stuckRaises(page)
  await toRaises(page, 5)
  await expect(page.getByTestId('last-time')).toBeVisible()
  await expect(page.getByTestId('stall')).toHaveCount(0)
})
