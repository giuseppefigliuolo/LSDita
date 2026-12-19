import { expect, test } from './fixtures'

/**
 * The reps and the kilos of a set are typeable fields, and a phone's browser
 * may keep a text field wide whatever its text (Chrome on Android did: the
 * "7" off to the left, − and + at the screen's edges, "kg zavor…" cut). The
 * numbers must take the width of their text only, centred between − and +.
 * Here every field is made wide on purpose, as such a browser would.
 */
test('the reps and the kilos stay centred between − and +, however wide the browser keeps a field', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('LSDita-settings', JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }))
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style')
      style.textContent = 'input { min-width: 14em; }'
      document.head.append(style)
    })
  })
  await page.goto('#/workout/1/b/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  const minusReps = page.getByRole('button', { name: 'Meno ripetizioni' })
  await expect(minusReps).toBeVisible()
  await page.waitForTimeout(500)

  const box = async (name: string) => (await page.getByRole('button', { name }).boundingBox())!
  const width = page.viewportSize()!.width
  const [minus, plus] = [await box('Meno ripetizioni'), await box('Più ripetizioni')]
  // Bench press, 6 reps: one digit between the buttons
  expect(plus.x - (minus.x + minus.width), 'the buttons hug the number').toBeLessThan(200)
  expect(Math.abs((minus.x + plus.x + plus.width) / 2 - width / 2), 'centred').toBeLessThan(3)

  const [less, more] = [await box('Meno peso'), await box('Più peso')]
  const pill = (await page.getByTestId('weight-pill').boundingBox())!
  expect(pill.width, 'the pill as wide as "80 kg"').toBeLessThan(200)
  expect(Math.abs((less.x + more.x + more.width) / 2 - width / 2), 'centred').toBeLessThan(3)
  const kg = (await page.getByTestId('weight-pill').getByText('kg', { exact: true }).boundingBox())!
  const field = (await page.getByRole('textbox', { name: 'Chili' }).boundingBox())!
  expect(kg.x - field.x, '"kg" right after the kilos').toBeLessThan(80)
})
