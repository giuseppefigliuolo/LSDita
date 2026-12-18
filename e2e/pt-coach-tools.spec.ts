import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'

const FIXED_NOW = '2026-12-09T10:00:00+01:00'
const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
const CHIURAZZI = JSON.parse(readFileSync(new URL('../src/data/training-program-chiurazzi-ottobre.json', import.meta.url), 'utf8'))

async function seedPt(page: import('@playwright/test').Page) {
  await page.clock.install({ time: new Date(FIXED_NOW) })
  await page.addInitScript((version) => {
    localStorage.clear()
    localStorage.setItem('LSDita-seen-version', version)
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre', barKg: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] }, version: 0 }),
    )
  }, VERSION)
}

async function seedExtraProgram(page: import('@playwright/test').Page, extra: Record<string, unknown>) {
  await page.clock.install({ time: new Date(FIXED_NOW) })
  const program = structuredClone(CHIURAZZI)
  Object.assign(program.weeks[0].days[0].exercises[0], extra)
  await page.addInitScript(({ customProgram, version }) => {
    localStorage.clear()
    localStorage.setItem('LSDita-seen-version', version)
    localStorage.setItem('LSDita-settings', JSON.stringify({
      state: { ptMode: true, selectedProgram: 'custom', customProgram }, version: 0,
    }))
  }, { customProgram: program, version: VERSION })
}

test('PT progress saves a dated body measurement and shows its trend', async ({ page }) => {
  await seedPt(page)
  await page.goto('#/progress')
  await page.getByRole('button', { name: '+ Nuova misura' }).click()
  await page.getByLabel('Data').fill('2026-12-09')
  await page.getByLabel('Peso (kg)').fill('78,4')
  await page.getByLabel('Vita (cm)').fill('84')
  await page.getByRole('button', { name: 'Salva' }).click()

  await expect(page.getByTestId('measure-weightKg')).toContainText('78,4')
  await expect(page.getByTestId('measure-vita')).toContainText('84cm')
  // Non-breaking spaces keep "84 cm" on one line: \s matches them
  await expect(page.getByText(/vita\s84\scm/)).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-body') ?? 'null'))
  expect(saved.state.entries).toMatchObject([{ date: '2026-12-09', weightKg: 78.4, vita: 84 }])
})

test('PT week report renders a dated share image and can be downloaded', async ({ page }) => {
  await seedPt(page)
  await page.goto('#/progress')
  await page.getByRole('button', { name: 'Condividi settimana' }).click()
  await expect(page.getByTestId('share-week-sheet')).toBeVisible()
  await expect(page.getByTestId('share-week-image')).toHaveAttribute('alt', 'Riepilogo della settimana 1, 7–13 dic')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Scarica PNG' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('chiurazzi-settimana-2026-12-07.png')
  await expect(page.getByRole('status')).toContainText('Immagine salvata nei download')
})

test('a set that beats the seeded history shows the new record', async ({ page }) => {
  await seedPt(page)
  await page.addInitScript(() => {
    localStorage.setItem('LSDita-set-log', JSON.stringify({
      // Three days of history: records open after RECORD_WARMUP_SESSIONS days of a lift
      state: { entries: ['2026-11-24', '2026-11-27', '2026-12-01'].map((date, i) => ({
        id: `gc-panca:${i + 1}`, track: 'gc-panca', exerciseName: 'Panca piana',
        programId: 'chiurazzi_ottobre', weekNumber: 1, date, runId: String(i + 1),
        sets: [{ kg: 80, reps: 6 }],
      })) }, version: 0,
    }))
  })
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('textbox', { name: 'Ripetizioni' }).fill('8')
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  await expect(page.getByTestId('new-record-celebration')).toContainText('NUOVO RECORD!')
  await expect(page.getByTestId('new-record-progression')).toContainText('80kg×6')
  await expect(page.getByTestId('new-record-progression')).toContainText('80kg×8')
})

test('dropset logs two lighter sets after the main set', async ({ page }) => {
  await seedExtraProgram(page, { dropset: { drops: 2, percent: 20, restSeconds: 0, everySet: true } })
  await page.goto('#/workout/1/a/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  await expect(page.getByTestId('set-bar-label')).toHaveText('Drop 1 di 2')
  await expect(page.getByText('Fino a cedimento · peso più basso, stesse rep')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Chili' })).toHaveValue('7,5')
  await page.getByRole('button', { name: 'Drop 1 di 2 fatto' }).click()
  await expect(page.getByTestId('set-bar-label')).toHaveText('Drop 2 di 2')
  await page.getByRole('button', { name: 'Drop 2 di 2 fatto' }).click()
  const entries = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-set-log') ?? '{"state":{"entries":[]}}').state.entries)
  expect(entries[0].sets).toEqual([{ kg: 10, reps: 10 }])
  expect(entries[0].extras).toEqual({ 1: [{ kg: 7.5, reps: 10 }, { kg: 5, reps: 10 }] })
})

test('rest-pause runs its short rest and logs both mini-sets', async ({ page }) => {
  await seedExtraProgram(page, { restPause: { miniSets: 2, restSeconds: 2, reps: 3, everySet: true } })
  await page.goto('#/workout/1/a/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByRole('button', { name: 'Serie fatta' }).click()
  const timer = page.getByRole('timer')
  await expect(timer).toHaveAttribute('aria-label', 'Recupero, 2 secondi')
  // The set just logged up top, the mini-set to come in "Dopo"
  await expect(page.getByTestId('last-set')).toContainText('Trazioni zavorrate serie 1 · +10 kg × 10')
  await expect(page.getByTestId('next-card')).toContainText('Mini-serie 1 di 2')
  await expect(page.getByTestId('next-numbers')).toHaveText(/^\+10 kg\s*× 3\s*zavorra$/)
  for (let i = 0; i < 8; i++) await page.clock.runFor(250)
  await expect(page.getByTestId('set-bar-label')).toHaveText('Mini-serie 1 di 2')
  await expect(page.getByText('Fino a cedimento · stesso peso')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Ripetizioni' })).toHaveValue('3')
  await page.getByRole('button', { name: 'Mini-serie 1 di 2 fatto' }).click()
  for (let i = 0; i < 8; i++) await page.clock.runFor(250)
  await expect(page.getByTestId('set-bar-label')).toHaveText('Mini-serie 2 di 2')
  await page.getByRole('button', { name: 'Mini-serie 2 di 2 fatto' }).click()
  const entries = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-set-log') ?? '{"state":{"entries":[]}}').state.entries)
  expect(entries[0].sets).toEqual([{ kg: 10, reps: 10 }])
  expect(entries[0].extras).toEqual({ 1: [{ kg: 10, reps: 3 }, { kg: 10, reps: 3 }] })
})

test('PT barbell set logger opens the plate calculator using configured plates', async ({ page }) => {
  await seedPt(page)
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await expect(page.getByRole('button', { name: 'Info esercizio: Panca piana' })).toBeVisible()
  await page.getByRole('button', { name: 'Dischi' }).click()
  await expect(page.getByTestId('plates-sheet')).toContainText('Dischi per lato')
  await expect(page.getByTestId('plates-per-side')).toContainText('25 · 5')
})
