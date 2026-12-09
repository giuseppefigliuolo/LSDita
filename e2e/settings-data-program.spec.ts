import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'

const homeProgram = JSON.parse(
  readFileSync(new URL('../src/data/training-program.json', import.meta.url), 'utf8'),
)

test('custom program JSON upload validates, activates, and can be removed', async ({ page }) => {
  await page.goto('#/settings')

  const programInput = page.locator('input[accept=".json,application/json"]')

  // Invalid JSON shows validation error without switching program
  await programInput.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ name: 'Incomplete' })),
  })
  await expect(page.getByText('JSON non valido')).toBeVisible()

  // Valid program uploads, switches to custom, and reflects on Home
  const custom = {
    ...homeProgram,
    id: 'custom-test',
    name: 'Piano Custom E2E',
    durationWeeks: 1,
    weeks: [{ ...homeProgram.weeks[0], theme: 'Settimana Custom' }],
  }
  await programInput.setInputFiles({
    name: 'custom.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(custom)),
  })
  await expect(page.getByText('Programma caricato!')).toBeVisible()
  await expect(page.getByRole('button', { name: /Piano Custom E2E/ })).toBeVisible()

  await page.goto('#/')
  await expect(page.getByText(/Settimana Custom/)).toBeVisible()

  // Removing custom program reverts to default
  await page.goto('#/settings')
  await page.getByRole('button', { name: 'Rimuovi' }).click()
  await expect(page.getByText('Piano Custom E2E')).toHaveCount(0)

  const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-settings')!).state)
  expect(settings.customProgram).toBeNull()
  expect(settings.selectedProgram).toBe('lead_autumn_2026')
})

test('backup import rejects invalid files and restores valid backups', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-logbook')) return
    localStorage.setItem(
      'LSDita-logbook',
      JSON.stringify({
        state: {
          climbs: [
            {
              id: 'existing',
              date: '2026-11-10',
              name: 'Via Esistente',
              grade: '6a',
              style: 'sport',
              ascentType: 'flash',
              location: 'Falesia',
              rating: 4,
            },
          ],
        },
        version: 0,
      }),
    )
  })

  await page.goto('#/settings')
  const backupInput = page.locator('input[accept=".json"]')

  // Reject invalid backup and preserve existing climbs
  page.once('dialog', (d) => d.accept())
  await backupInput.setInputFiles({
    name: 'not-a-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello":"world"}'),
  })
  await expect(page.getByText('Ripristino non riuscito')).toBeVisible()
  await expect(page.getByText(/Nessun dato è stato modificato/)).toBeVisible()

  // Restore valid backup
  const validBackup = {
    version: 2,
    programStartDate: '2026-10-12',
    completedWorkouts: [
      {
        id: 'w-restored',
        date: '2026-11-20',
        weekNumber: 7,
        dayType: 'finger_strength',
        dayTitle: 'Forza ripristinata',
        completedAt: '2026-11-20T18:00:00.000Z',
        durationSeconds: 1500,
        exercisesCompleted: 3,
        exercisesTotal: 3,
        skippedExercises: [],
        feeling: 5,
      },
    ],
    notes: [],
    exerciseNotes: [],
    benchmarks: { results: { lead_autumn_2026: { deload1: { cr_half_crimp: '82' } } }, bodyweightKg: 68 },
    logbook: {
      climbs: [
        {
          id: 'c-restored',
          date: '2026-11-22',
          name: 'Via Ripristinata',
          grade: '7a',
          style: 'sport',
          ascentType: 'redpoint',
          attempts: 2,
          location: 'Arco',
          rating: 5,
        },
      ],
    },
    program: { customProgram: null, dayOverrides: {} },
  }

  page.once('dialog', (d) => d.accept())
  await backupInput.setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(validBackup)),
  })
  await expect(page.getByText('Backup ripristinato')).toBeVisible()

  await page.goto('#/logbook')
  await expect(page.getByText('Via Ripristinata')).toBeVisible()
  await expect(page.getByText('Via Esistente')).toHaveCount(0)
})

test('a backup brings back the settings; an older one leaves them as they are', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem('LSDita-settings', JSON.stringify({ state: { countdownDuration: 5, soundEnabled: false }, version: 0 }))
  })
  const settingsNow = () => page.evaluate(() => JSON.parse(localStorage.getItem('LSDita-settings')!).state)
  const base = { programStartDate: null, completedWorkouts: [], notes: [], exerciseNotes: [] }

  await page.goto('#/settings')
  const backupInput = page.locator('input[accept=".json"]')
  const countdown = page.getByLabel('Diminuisci countdown').locator('xpath=following-sibling::span[1]')
  await expect(countdown).toHaveText('5')

  // A backup from before 1.20 has no settings: they stay
  page.once('dialog', (d) => d.accept())
  await backupInput.setInputFiles({
    name: 'old.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 2, ...base, program: { customProgram: null, dayOverrides: {} } })),
  })
  await expect(page.getByText('Backup ripristinato')).toBeVisible()
  expect(await settingsNow()).toMatchObject({ countdownDuration: 5, soundEnabled: false, selectedProgram: 'lead_autumn_2026' })

  // A new one brings them back, the program included (loaded before the switch,
  // so the page and its "Backup ripristinato" stay on screen)
  page.once('dialog', (d) => d.accept())
  await backupInput.setInputFiles({
    name: 'new.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 3,
        ...base,
        settings: {
          selectedProgram: 'travel',
          currentWeek: 2,
          countdownDuration: 8,
          soundEnabled: true,
          voiceEnabled: false,
          muted: true,
          vibrationEnabled: false,
          volume: 0.5,
        },
      }),
    ),
  })
  await expect(page.getByText('Dati recuperati da new.json')).toBeVisible()
  await expect(countdown).toHaveText('8')
  await expect(page.getByRole('button', { name: /Trasferta 2 Settimane/ })).toHaveClass(/ring-2/)
  await expect(page.getByText('Manuale — sovrascrive il calcolo automatico')).toBeVisible()
  expect(await settingsNow()).toMatchObject({
    selectedProgram: 'travel',
    currentWeek: 2,
    countdownDuration: 8,
    soundEnabled: true,
    voiceEnabled: false,
    muted: true,
    vibrationEnabled: false,
    volume: 0.5,
  })
  await expect(page.getByRole('slider', { name: 'Volume' })).toHaveValue('0.5')
})
