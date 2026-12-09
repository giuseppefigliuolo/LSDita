import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const DAY = {
  dayOfWeek: 'monday',
  type: 'finger_strength',
  title: 'Note in vista',
  icon: 'hangboard',
  description: '',
  exercises: [
    {
      id: 'slip-hang',
      name: 'Trave semi-arcuata 20 mm',
      description: 'Tieni 10 secondi con calma, spalle attive.',
      equipment: 'hangboard',
      type: 'timed_hang',
      illustration: 'max-hang',
      sets: 3,
      repsPerSet: 1,
      hangTime: 10,
      restBetweenReps: 0,
      restBetweenSets: 20,
    },
    {
      id: 'slip-pull',
      name: 'Trazioni a sbarra',
      description: 'Trazioni pulite.',
      equipment: 'pull_up_bar',
      type: 'reps',
      illustration: 'pullups',
      sets: 2,
      repsPerSet: 5,
      hangTime: 0,
      restBetweenReps: 0,
      restBetweenSets: 15,
    },
  ],
}

const NOTES = [
  { id: 'n1', exerciseId: 'slip-hang', date: '2026-10-20', createdAt: '2026-10-20T18:00:00.000Z', text: 'Tutto ok, 2 kg di zavorra' },
  {
    id: 'n2',
    exerciseId: 'slip-hang',
    date: '2026-11-12',
    createdAt: '2026-11-12T18:00:00.000Z',
    text: 'Presa scivolosa, più magnesite e asciugamano sotto la trave. La prossima volta parti con il mezzo chilo in meno e senti come va sulla terza serie.',
  },
  { id: 'n3', exerciseId: 'slip-hang', date: '2026-11-01', createdAt: '2026-11-01T18:00:00.000Z', text: 'Spalle stanche' },
]

async function seed(page: Page, notes = NOTES) {
  await page.addInitScript(
    ({ day, notes }) => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem(
        'LSDita-settings',
        JSON.stringify({
          state: { selectedProgram: 'lead_autumn_2026', countdownDuration: 3, dayOverrides: { 'lead_autumn_2026:2:monday': day } },
          version: 0,
        }),
      )
      localStorage.setItem(
        'LSDita-workout-store',
        JSON.stringify({ state: { programStartDate: null, completedWorkouts: [], notes: [], exerciseNotes: notes }, version: 0 }),
      )
    },
    { day: DAY, notes },
  )
}

const slip = (page: Page) => page.getByTestId('latest-note-slip')

for (const height of [812, 667]) {
  test(`the preview shows the latest note under the name, at 375×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 375, height })
    await page.clock.install({ time: new Date('2026-12-04T10:00:00+01:00') })
    await seed(page)
    await page.goto('#/workout/2/monday/active')

    await expect(slip(page)).toBeVisible()
    await expect(slip(page)).toContainText('12 nov · Presa scivolosa')
    await expect(slip(page)).toContainText('tutte le note (3)')
    // Two lines at most, cut with an ellipsis
    const lines = await page.getByTestId('latest-note-text').evaluate((el) => {
      const lh = parseFloat(getComputedStyle(el).lineHeight)
      return Math.round(el.getBoundingClientRect().height / lh)
    })
    expect(lines).toBe(2)
    // The slip sits under the exercise name and fits the screen width
    const name = (await page.getByRole('heading', { name: 'Trave semi-arcuata 20 mm' }).boundingBox())!
    const box = (await slip(page).boundingBox())!
    expect(box.y).toBeGreaterThan(name.y + name.height - 1)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(375)

    await page.waitForTimeout(400)
    await page.screenshot({ path: info.outputPath(`preview-note-375x${height}.png`) })

    // Tapping it opens every note, newest first
    await slip(page).click()
    await expect(page.getByText('Nessuna nota per questo esercizio.')).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: /^Note:/ }).getByText('Spalle stanche')).toBeVisible()
    await expect(page.getByText('Tutto ok, 2 kg di zavorra')).toBeVisible()
  })
}

test('no notes, no slip; a new note shows up at once', async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await seed(page, [])
  await page.goto('#/workout/2/monday/active')

  await expect(page.getByRole('heading', { name: 'Trave semi-arcuata 20 mm' })).toBeVisible()
  await expect(slip(page)).toHaveCount(0)
  await page.waitForTimeout(400)
  await page.screenshot({ path: info.outputPath('preview-no-notes-375x812.png') })

  await page.getByLabel('Aggiungi nota').click()
  await page.getByPlaceholder(/Fatto con manubrio/).fill('Prima volta, mani fredde')
  await page.getByRole('button', { name: 'Aggiungi', exact: true }).click()
  await page.getByRole('button', { name: 'Chiudi' }).last().click()
  await expect(slip(page)).toContainText('Prima volta, mani fredde')
  await expect(slip(page)).toContainText('apri la nota')
})

test('the info sheet during the workout shows the slip and opens the notes over it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await seed(page)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()

  await page.getByLabel('Info esercizio: Trave semi-arcuata 20 mm').click()
  const sheet = page.getByRole('dialog', { name: /Info esercizio/ })
  await expect(sheet.getByTestId('latest-note-slip')).toContainText('Presa scivolosa')
  await sheet.getByTestId('latest-note-slip').click()
  await expect(page.getByRole('dialog', { name: /^Note:/ }).getByText('Spalle stanche')).toBeVisible()
  // Closing the notes leaves the info sheet where it was
  await page.getByRole('button', { name: 'Chiudi' }).last().click()
  await expect(page.getByText('Spalle stanche')).toHaveCount(0)
  await expect(sheet).toBeVisible()
})
