import type { Page } from '@playwright/test'
import { expect, seedStorage, test } from './fixtures'
import { mockProject, seedSession } from './cloudMock'
import cardJson from '../src/data/training-program-salvatore-ipertrofia.json' with { type: 'json' }

/**
 * A card written for one person ("personal"): only the account it is
 * assigned to sees it, with its own name and logo; nobody else does, not
 * even with "every program". Its days are fixed weekdays, Saturday optional.
 */

const CARD = 'salvatore_ipertrofia'
const card = cardJson as { weeks: { days: { dayOfWeek: string; exercises: { name: string }[] }[] }[] }
const SETTINGS = { ptMode: true, selectedProgram: CARD }

const settingsState = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-settings') ?? '{}').state ?? {})

function run(dayOfWeek: string, date: string, weekNumber = 1) {
  return {
    id: `${weekNumber}-${dayOfWeek}-${date}-1`,
    date,
    weekNumber,
    programId: CARD,
    dayType: 'weights',
    dayTitle: dayOfWeek,
    completedAt: `${date}T19:00:00.000Z`,
    durationSeconds: 5400,
    exercisesCompleted: 9,
    exercisesTotal: 9,
    skippedExercises: [],
  }
}

/** The card's athlete, signed in and assigned, on `time`; the card began on Monday 28 December */
async function athlete(page: Page, time: string, done: ReturnType<typeof run>[] = [], settings: object = {}) {
  await page.clock.install({ time: new Date(time) })
  await mockProject(page, { programs: [CARD] })
  await seedSession(page)
  await seedStorage(page, { ...SETTINGS, ...settings }, {
    'LSDita-assigned-programs': { state: { programs: [CARD] }, version: 0 },
    'LSDita-workout-store': {
      state: { programStartDates: { [CARD]: '2026-12-28' }, completedWorkouts: done, notes: [], exerciseNotes: [] },
      version: 1,
    },
  })
}

test('its athlete: own name and logo, own card only, gone after "Esci"', async ({ page }) => {
  await mockProject(page, { programs: [CARD] })
  await seedSession(page)
  await page.goto('#/')
  await expect.poll(() => settingsState(page)).toMatchObject(SETTINGS)
  const header = page.getByTestId('pt-wordmark')
  await expect(header.getByRole('heading', { level: 1 })).toHaveText('Il programma diSalvatore Tursi')
  const logo = header.getByRole('img', { name: 'Logo Salvatore Tursi' })
  await expect(logo).toHaveAttribute('src', /st-logo\.svg$/)
  await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  await expect(page).toHaveTitle('Salvatore Tursi')

  await page.goto('#/settings')
  await expect(page.getByText('Salvatore · Ipertrofia')).toBeVisible()
  await expect(page.getByText('Scheda Ottobre')).toHaveCount(0)
  await expect(page.getByText('Chiurazzi')).toHaveCount(0)

  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Esci' }).click()
  await expect.poll(() => settingsState(page)).toMatchObject({ ptMode: true, selectedProgram: 'chiurazzi_ottobre' })
  await expect(page.getByText(/Salvatore/)).toHaveCount(0)
})

test('nobody else sees it: no account, or an account without it', async ({ page }) => {
  await seedStorage(page, { ptMode: true, selectedProgram: 'chiurazzi_ottobre' })
  await page.goto('#/settings')
  await expect(page.getByText('Scheda Ottobre')).toBeVisible()
  await expect(page.getByText(/Salvatore/)).toHaveCount(0)
})

test('signed in with nothing assigned: every program but the personal one', async ({ page }) => {
  await mockProject(page)
  await seedSession(page)
  await seedStorage(page, SETTINGS)
  await page.goto('#/settings')
  // Selected on this phone (a backup): the account hasn't it, so it goes
  await expect.poll(() => settingsState(page)).toMatchObject({ selectedProgram: 'chiurazzi_ottobre' })
  await expect(page.getByText('Scheda Ottobre')).toBeVisible()
  await expect(page.getByText(/Salvatore/)).toHaveCount(0)
})

test('climbing and the personal card: the PT switch carries its name and opens it', async ({ page }) => {
  await mockProject(page, { programs: ['margherita', CARD] })
  await seedSession(page)
  await seedStorage(page, { ptMode: false, selectedProgram: 'margherita' })
  await page.goto('#/settings')
  await expect(page.getByTestId('account-email')).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('LSDita-assigned-programs'))).toContain(CARD)
  await page.getByRole('switch', { name: 'Salvatore Tursi' }).click()
  await expect.poll(() => settingsState(page)).toMatchObject(SETTINGS)
  await expect(page.getByText('Scheda Ottobre')).toHaveCount(0)
})

test('Home offers the weekday’s session, and Saturday as optional', async ({ page }) => {
  await athlete(page, '2026-12-28T18:00:00')
  await page.goto('#/')
  const next = page.getByTestId('pt-next')
  await expect(next).toContainText('Oggi tocca a')
  await expect(next.getByRole('heading', { name: 'Petto, spalle e addome' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lun: Petto, spalle e addome, oggi' })).toBeVisible()
  await expect(page.getByTestId('pt-week')).toContainText('Facoltativa')
})

test('on a rest day Home names the next session’s day', async ({ page }) => {
  await athlete(page, '2026-12-30T18:00:00', [run('monday', '2026-12-28'), run('tuesday', '2026-12-29')])
  await page.goto('#/')
  await expect(page.getByTestId('pt-next')).toContainText('Prossima · Giovedì')
  await expect(page.getByTestId('pt-week').getByText('Oggi', { exact: true })).toHaveCount(0)
})

test('Sunday, Saturday skipped: the week is done', async ({ page }) => {
  await athlete(page, '2027-01-03T18:00:00', [
    run('monday', '2026-12-28'), run('tuesday', '2026-12-29'), run('thursday', '2026-12-31'), run('friday', '2027-01-01'),
  ])
  await page.goto('#/')
  await expect(page.getByTestId('pt-next')).toContainText('Tutto fatto!')
  await expect(page.getByTestId('pt-next')).toContainText('Tutte e 4 le schede sono fatte')
})

test('the third week is the card again, not past its end', async ({ page }) => {
  await athlete(page, '2027-01-11T18:00:00')
  await page.goto('#/')
  await expect(page.getByTestId('week-number')).toHaveText('Settimana 3✦A regime')
  await page.goto('#/workout/3/monday')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lunedì')
  await expect(page.getByText('Come leggere la scheda')).toBeVisible()
})

test('the treadmill reads in minutes on the plan', async ({ page }) => {
  await athlete(page, '2026-12-29T18:00:00')
  await page.goto('#/workout/1/tuesday')
  await expect(page.getByText('1×10′').first()).toBeVisible()
})

for (const width of [320, 375, 402]) {
  test(`the week's tiles at ${width}px: the stamp leaves the day readable, nothing cut`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 })
    await athlete(page, '2026-12-30T18:00:00', [run('monday', '2026-12-28'), run('tuesday', '2026-12-29')])
    await page.goto('#/')
    const week = page.getByTestId('pt-week')
    await expect(week.getByText('Fatto')).toHaveCount(2)
    await page.evaluate(() => document.fonts.ready)
    const problems = () =>
      week.getByRole('button', { name: /^(Lun|Mar|Gio|Ven|Sab):/ }).evaluateAll((tiles) =>
        tiles.flatMap((tile) => {
          const name = tile.getAttribute('aria-label')!
          const range = document.createRange()
          const found: string[] = []
          const inner = tile.getBoundingClientRect()
          const stamp = [...tile.querySelectorAll('span')].find((s) => s.textContent === 'Fatto')
          const walker = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT)
          while (walker.nextNode()) {
            const node = walker.currentNode
            if (stamp?.contains(node)) continue
            range.selectNodeContents(node)
            const text = range.getBoundingClientRect()
            if (text.right > inner.right - 4) found.push(`${name}: "${node.textContent}" cut`)
            if (!stamp || node.textContent !== name.slice(0, 3)) continue
            // The stamp is round and tilted: its own half width from its centre
            const s = stamp.getBoundingClientRect()
            if (text.right > (s.left + s.right) / 2 - 27) found.push(`${name}: under the stamp`)
          }
          return found
        }),
      )
    await expect.poll(problems).toEqual([])
  })
}

/** The card's day cut down to the exercises named, already picked for the run */
async function only(page: Page, week: number, dayOfWeek: string, names: string[], time: string) {
  const day = card.weeks[week - 1].days.find((d) => d.dayOfWeek === dayOfWeek)!
  const exercises = day.exercises.filter((e) => names.includes(e.name))
  await athlete(page, time, [], { dayOverrides: { [`${CARD}:${week}:${dayOfWeek}`]: { ...day, exercises } } })
  await page.goto(`#/workout/${week}/${dayOfWeek}/active`)
}

for (const [width, height] of [[320, 568], [375, 667]]) {
  test(`the treadmill's ten minutes fit a ${width}×${height} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await only(page, 1, 'tuesday', ['Tapis roulant'], '2026-12-29T18:00:00')
    await page.getByRole('button', { name: /^Inizia/ }).click()
    const timer = page.getByRole('timer', { name: /^Esecuzione/ })
    await expect(async () => {
      await page.clock.runFor(1000)
      await expect(timer).toHaveText(/^(10:00|9:5\d)$/, { timeout: 500 })
    }).toPass()
    const box = (await timer.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(8)
    expect(box.x + box.width).toBeLessThanOrEqual(width - 8)
  })
}

test('the peck deck’s mini-set after failure doesn’t ask for the set’s 12–15', async ({ page }) => {
  await only(page, 2, 'monday', ['Peck deck fly'], '2027-01-04T18:00:00')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByText('Obiettivo 12–15')).toBeVisible()
  for (let set = 1; set <= 3; set++) {
    await expect(page.getByTestId('set-bar-label')).toHaveText(`Serie ${set} di 3`)
    await page.clock.runFor(400)
    await page.getByRole('button', { name: 'Serie fatta' }).click()
    await page.getByRole('button', { name: /^(Salta timer|Vai subito)$/ }).click()
  }
  await expect(page.getByTestId('set-bar-label')).toHaveText('Mini-serie 1 di 1')
  await expect(page.getByText('Fino a cedimento · stesso peso')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Ripetizioni' })).toHaveValue('4')
  await expect(page.getByText('Obiettivo')).toHaveCount(0)
})

test.describe('with the warm-ups on', () => {
  test.use({ liftWarmupOff: null })

  test('"Con che peso parti?" speaks of the warm-up only when there is one', async ({ page }) => {
    await only(page, 1, 'monday', ['Multipower 45° · top set', 'Multipower 45° · back-off'], '2026-12-28T18:00:00')
    const ask = page.getByTestId('start-kg')
    await expect(ask).toContainText('il riscaldamento parte da lì')
    await page.getByRole('button', { name: /^Inizia/ }).click()
    await page.clock.runFor(400)
    await page.getByRole('button', { name: 'Serie fatta' }).click()
    await page.clock.runFor(3000)
    await expect(page.getByRole('heading', { name: /back-off/ })).toBeVisible()
    await expect(ask).toContainText('scegli quelli della prima serie.')
    await expect(ask).not.toContainText('riscaldamento')
  })
})

test('on a 375×667 phone the top set’s goal stays above the bar', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await only(page, 2, 'monday', ['Multipower 45° · top set'], '2027-01-04T18:00:00')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  const barTop = async (button: string) => (await page.getByRole('button', { name: button }).boundingBox())!.y
  const goal = (await page.getByText('Obiettivo 6–8').boundingBox())!
  expect(goal.y + goal.height).toBeLessThan(await barTop('Serie fatta'))
})
