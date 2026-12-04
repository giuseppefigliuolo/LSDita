import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/** Lead program results: CR half crimp up, open hand down, sfere unchanged, trazioni only at W0 */
async function seed(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-benchmarks')) return
    localStorage.setItem(
      'LSDita-benchmarks',
      JSON.stringify({
        state: {
          results: {
            lead_autumn_2026: {
              w0: { balls_12cm: '40', fall_ladder: '3 · ansia 5' },
              deload1: { cr_open_hand: '68', balls_12cm: '40', fall_ladder: '4 · ansia 3' },
            },
          },
          bodyweightKg: null,
        },
        version: 0,
      }),
    )
  })
}

const card = (page: Page, label: string) =>
  page.locator('div.px-4.py-3', { has: page.getByText(label, { exact: true }) })

for (const height of [812, 667]) {
  test(`each test shows its phases and whether the latest result improved, at 375×${height}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height })
    await page.clock.install({ time: new Date('2026-11-16T10:00:00+01:00') })
    await seed(page)
    await page.goto('#/tests')

    // W0 72 → Scarico 77 (program values): better, in green
    const half = card(page, 'CR semi-arcuata 20 mm').getByTestId('test-progress')
    await expect(half).toContainText('Sett. 0')
    await expect(half).toContainText('72 kg')
    await expect(half).toContainText('77 kg')
    const up = half.locator('[data-trend]')
    await expect(up).toHaveAttribute('data-trend', 'better')
    await expect(up.locator('[aria-hidden]')).toHaveText('▲ +5 kg')
    await expect(up.locator('.sr-only')).toHaveText('Migliorato di 5 kg rispetto a Settimana 0')

    // 69,5 → 68: worse
    const open = card(page, 'CR mano aperta 20 mm').locator('[data-trend]')
    await expect(open).toHaveAttribute('data-trend', 'worse')
    await expect(open.locator('[aria-hidden]')).toHaveText('▼ −1,5 kg')

    await expect(card(page, 'Sfere 12 cm a due mani').locator('[data-trend]')).toHaveAttribute('data-trend', 'same')

    // One value only, or text results: no comparison
    await expect(card(page, 'Trazioni massime').locator('[data-trend]')).toHaveCount(0)
    const ladder = card(page, 'Scala del volo')
    await expect(ladder.getByTestId('test-progress')).toContainText('4 · ansia 3')
    await expect(ladder.locator('[data-trend]')).toHaveCount(0)

    // Nothing spills sideways
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

test('a result typed now updates the comparison', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.clock.install({ time: new Date('2026-11-16T10:00:00+01:00') })
  await page.goto('#/tests')
  await page.getByRole('button', { name: /Ultima settimana/ }).click()
  await page.getByLabel('Trazioni massime').fill('13')
  const chip = card(page, 'Trazioni massime').locator('[data-trend]')
  await expect(chip).toHaveAttribute('data-trend', 'worse')
  await expect(chip.locator('[aria-hidden]')).toHaveText('▼ −2 rip')
  await page.getByLabel('Trazioni massime').fill('18')
  await expect(chip.locator('[aria-hidden]')).toHaveText('▲ +3 rip')
})
