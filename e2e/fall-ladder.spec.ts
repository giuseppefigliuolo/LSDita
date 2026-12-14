import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

type Seed = { falls?: unknown[]; results?: Record<string, Record<string, string>> }

/** The lead program on a fixed day, with falls and test results already saved */
async function open(page: Page, path: string, time: string, { falls = [], results = {} }: Seed = {}) {
  await page.addInitScript(
    ({ falls, results }) => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem('LSDita-settings', JSON.stringify({ state: { selectedProgram: 'lead_autumn_2026' }, version: 0 }))
      localStorage.setItem('LSDita-falls', JSON.stringify({ state: { sessions: falls }, version: 0 }))
      localStorage.setItem(
        'LSDita-benchmarks',
        JSON.stringify({ state: { results: { lead_autumn_2026: results }, bodyweightKg: null }, version: 0 }),
      )
    },
    { falls, results },
  )
  await page.clock.install({ time: new Date(time) })
  await page.goto(path)
}

const fall = (date: string, level: number, anxiety: number, falls = 2) => ({ id: `falls-${date}`, date, level, falls, anxiety })

const card = (page: Page) => page.getByTestId('fall-ladder-card')
const sheet = (page: Page) => page.getByTestId('fall-log-sheet')

test('the lead session says the level to fall from, and the log follows the rules', async ({ page }) => {
  // Week 11, Tuesday: the final test week
  await open(page, '#/workout/11/tuesday', '2026-12-15T10:00:00+01:00', {
    falls: [fall('2026-12-01', 3, 2), fall('2026-12-08', 3, 3)],
  })

  // Two calm sessions in a row at level 3: up to 4
  await expect(card(page).getByTestId('fall-today-level')).toHaveText('Livello 4 · Piedi sopra il rinvio')
  await expect(card(page).getByTestId('fall-why')).toContainText('Due sedute di fila con ansia fino a 3: si sale di un livello.')
  await expect(card(page).getByRole('listitem', { name: /Livello 4.*il prossimo/ })).toHaveAttribute('aria-current', 'step')
  await expect(card(page).getByRole('listitem', { name: /Livello 3.*fatto/ })).toBeVisible()

  await card(page).getByRole('button', { name: 'Segna i voli' }).click()
  await expect(sheet(page)).toBeVisible()
  await expect(sheet(page).getByRole('radio', { name: 'Oggi' })).toHaveAttribute('aria-checked', 'true')
  await expect(sheet(page).getByRole('radio', { name: 'Livello 4' })).toHaveAttribute('aria-checked', 'true')
  await expect(sheet(page).getByTestId('fall-count')).toHaveText('2')
  // No anxiety picked, nothing to save yet
  const save = sheet(page).getByRole('button', { name: 'Salva', exact: true })
  await expect(save).toBeDisabled()
  // A test week: the session can go in the empty test too, on by default
  const toTest = sheet(page).getByRole('switch', { name: 'Segna anche nei Test · Ultima settimana' })
  await expect(toTest).toHaveAttribute('aria-checked', 'true')

  await sheet(page).getByRole('button', { name: 'Un volo in più' }).click()
  await sheet(page).getByRole('radio', { name: 'Ansia 8', exact: true }).click()
  await expect(sheet(page).getByTestId('fall-anxiety-hint')).toHaveText('Sopra 7: la prossima volta un livello indietro.')
  await expect(sheet(page).getByTestId('fall-next')).toHaveText('La prossima volta: livello 3 · Rinvio ai piedi')
  await save.click()
  await expect(sheet(page)).toHaveCount(0)

  await expect(card(page).getByTestId('fall-done')).toHaveText('Livello 4 · 3 voliansia 8')
  await expect(card(page).getByTestId('fall-next-level')).toHaveText('La prossima volta: livello 3 · Rinvio ai piedi')
  const saved = await page.evaluate(() => ({
    falls: JSON.parse(localStorage.getItem('LSDita-falls')!).state.sessions,
    test: JSON.parse(localStorage.getItem('LSDita-benchmarks')!).state.results.lead_autumn_2026.final.fall_ladder,
  }))
  expect(saved.falls).toHaveLength(3)
  expect(saved.falls[2]).toEqual(fall('2026-12-15', 4, 8, 3))
  expect(saved.test).toBe('4 · ansia 8')

  // Corrected the same day: the card's button opens it again
  await card(page).getByRole('button', { name: 'Correggi' }).click()
  await expect(sheet(page).getByRole('heading', { name: 'Correggi i voli' })).toBeVisible()
  await expect(sheet(page).getByRole('radio', { name: 'Ansia 8', exact: true })).toHaveAttribute('aria-checked', 'true')
  // The test already has a value now: off unless asked
  await expect(toTest).toHaveAttribute('aria-checked', 'false')
  await sheet(page).getByRole('radio', { name: 'Ansia 3', exact: true }).click()
  await expect(sheet(page).getByTestId('fall-next')).toHaveText('La prossima volta: livello 4 · Piedi sopra il rinvio')
  await sheet(page).getByRole('button', { name: 'Salva', exact: true }).click()
  await expect(card(page).getByTestId('fall-next-level')).toHaveText('La prossima volta: livello 4 · Piedi sopra il rinvio')
  await expect(card(page)).toContainText('ancora una seduta così e sali')
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('LSDita-benchmarks')!).state.results.lead_autumn_2026.final.fall_ladder,
    ),
  ).toBe('4 · ansia 8')
})

test('with no session yet the ladder starts from the test; only the lead session has the card', async ({ page }) => {
  await open(page, '#/workout/10/tuesday', '2026-12-08T10:00:00+01:00', {
    results: { w0: { fall_ladder: '2 · ansia 6' } },
  })
  await expect(card(page).getByTestId('fall-today-level')).toHaveText('Livello 2 · Rinvio alle ginocchia')
  await expect(card(page).getByTestId('fall-why')).toContainText('Si parte dal livello del test.')
  // The card follows the "Voli" section
  const titles = await page.locator('h3').allTextContents()
  expect(titles.indexOf('Livello 2 · Rinvio alle ginocchia')).toBe(titles.indexOf('Voli') + 1)

  await card(page).getByRole('button', { name: 'Segna i voli' }).click()
  // Not a test week: nothing to fill in the Tests
  await expect(sheet(page).getByRole('switch')).toHaveCount(0)
  await expect(sheet(page).getByTestId('fall-level-detail')).toHaveText('Rinvio all’altezza delle ginocchia.')
  await page.getByRole('button', { name: 'Chiudi' }).click()
  await expect(sheet(page)).toHaveCount(0)

  await page.goto('#/workout/10/monday')
  await expect(page.getByRole('heading', { name: /S1/ })).toBeVisible()
  await expect(card(page)).toHaveCount(0)
})

test('Progressi lists the sessions: tap one to correct it or take it out', async ({ page }) => {
  await open(page, '#/progress', '2026-12-15T10:00:00+01:00', {
    falls: [fall('2026-11-24', 2, 5), fall('2026-12-01', 3, 2), fall('2026-12-08', 3, 3)],
  })
  const section = page.getByTestId('fall-progress')
  await expect(section.getByTestId('fall-progress-next')).toHaveText('Prossima seduta: livello 4 · Piedi sopra il rinvio')
  const rows = section.getByTestId('fall-session-row')
  // Newest first
  await expect(rows).toHaveText(['8 dicLivello 3 · 2 voliansia 3', '1 dicLivello 3 · 2 voliansia 2', '24 novLivello 2 · 2 voliansia 5'])

  await rows.first().click()
  await sheet(page).getByRole('radio', { name: 'Ansia 6', exact: true }).click()
  await sheet(page).getByRole('button', { name: 'Salva', exact: true }).click()
  await expect(section.getByTestId('fall-progress-next')).toHaveText('Prossima seduta: livello 3 · Rinvio ai piedi')
  await expect(rows.first()).toHaveText('8 dicLivello 3 · 2 voliansia 6')

  await rows.first().click()
  await sheet(page).getByRole('button', { name: 'Elimina la seduta' }).click()
  await expect(rows).toHaveCount(2)
  await expect(section.getByTestId('fall-progress-next')).toContainText('livello 3')

  // A session done yesterday, written down today
  await section.getByRole('button', { name: '+ Segna una seduta di voli' }).click()
  await sheet(page).getByRole('radio', { name: 'Ieri' }).click()
  await sheet(page).getByRole('radio', { name: 'Ansia 1', exact: true }).click()
  await sheet(page).getByRole('button', { name: 'Salva', exact: true }).click()
  await expect(rows.first()).toHaveText('14 dicLivello 3 · 2 voliansia 1')
  await expect(section.getByTestId('fall-progress-next')).toHaveText('Prossima seduta: livello 4 · Piedi sopra il rinvio')
})
