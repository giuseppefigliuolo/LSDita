import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// From 24 to 26 December the end-of-session screen snows, behind the
// sunburst, and the voice coach adds "Buon Natale, alé!". Nothing on the
// other days. The date comes from the page clock.

/** One set of pull-ups: "Serie fatta" and the session is over */
const DAY = {
  dayOfWeek: 'monday',
  type: 'finger_strength',
  title: 'Forza · pausa pranzo',
  icon: 'hangboard',
  description: '',
  exercises: [
    {
      id: 'xmas-reps',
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

const CLOSING = 'Allenamento completato! Grande lavoro!'

async function finishSession(page: Page, isoTime: string, settings: Record<string, unknown> = {}) {
  await page.clock.install({ time: new Date(isoTime) })
  await page.addInitScript(
    ({ day, settings }) => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem(
        'LSDita-settings',
        JSON.stringify({ state: { selectedProgram: 'lead_autumn_2026', dayOverrides: { 'lead_autumn_2026:11:monday': day }, ...settings }, version: 0 }),
      )
    },
    { day: DAY, settings },
  )
  await page.goto('#/workout/11/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await page.getByLabel('Serie fatta').click()
  await expect(page.getByText('Allenamento Completato!')).toBeVisible()
}

const spoken = (page: Page) => page.evaluate(() => window.__spokenTexts ?? [])
const snow = (page: Page) => page.getByTestId('snowfall')

for (const [day, time] of [
  ['Christmas Eve', '2026-12-24T00:30:00+01:00'],
  ['Christmas Day', '2026-12-25T10:00:00+01:00'],
  ['Santo Stefano', '2026-12-26T23:30:00+01:00'],
]) {
  test(`${day}: it snows and the coach says Buon Natale`, async ({ page }) => {
    await finishSession(page, time)

    await expect(snow(page)).toBeVisible()
    await expect(snow(page).locator('[data-flake]')).toHaveCount(28)
    await expect.poll(() => spoken(page)).toContain(`${CLOSING} Buon Natale, alé!`)
  })
}

test('the snow falls behind the sunburst and lets the buttons take the tap', async ({ page }) => {
  await finishSession(page, '2026-12-25T10:00:00+01:00')
  const layer = await snow(page).evaluate((el) => {
    const sunburst = document.querySelector('.poster-sunburst')!
    const style = getComputedStyle(el)
    return {
      z: Number(style.zIndex),
      sunburstZ: Number(getComputedStyle(sunburst).zIndex),
      pointerEvents: style.pointerEvents,
      ariaHidden: el.getAttribute('aria-hidden'),
      animation: getComputedStyle(el.querySelector('[data-flake]')!).animationName,
    }
  })
  expect(layer.z).toBeLessThan(layer.sunburstZ)
  expect(layer).toMatchObject({ pointerEvents: 'none', ariaHidden: 'true', animation: 'poster-snowfall' })

  await page.getByRole('button', { name: 'Salva' }).click()
  await expect(page).toHaveURL(/#\/$/)
})

test('with reduced motion the flakes stay still, scattered over the screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await finishSession(page, '2026-12-25T10:00:00+01:00')

  const flakes = await snow(page).locator('[data-flake]').evaluateAll((els) =>
    els.map((el) => ({
      animations: [el, ...el.querySelectorAll('*')].map((e) => getComputedStyle(e).animationName).filter((n) => n !== 'none'),
      top: el.getBoundingClientRect().top,
    })),
  )
  expect(flakes.flatMap((f) => f.animations)).toEqual([])
  const height = page.viewportSize()!.height
  const tops = flakes.map((f) => f.top)
  expect(Math.min(...tops)).toBeLessThan(height * 0.25)
  expect(Math.max(...tops)).toBeGreaterThan(height * 0.75)
})

test('with the voice off it still snows, and nothing is said', async ({ page }) => {
  await finishSession(page, '2026-12-25T10:00:00+01:00', { voiceEnabled: false })
  await expect(snow(page)).toBeVisible()
  // Give the closing line the time it would take
  await page.waitForTimeout(300)
  expect(await spoken(page)).toEqual([])
})

for (const [day, time] of [
  ['23 December', '2026-12-23T23:30:00+01:00'],
  ['27 December', '2026-12-27T00:30:00+01:00'],
  ['25 November', '2026-11-25T10:00:00+01:00'],
]) {
  test(`${day}: no snow, the usual closing line`, async ({ page }) => {
    await finishSession(page, time)
    await expect.poll(() => spoken(page)).toContain(CLOSING)
    expect((await spoken(page)).join(' ')).not.toContain('Natale')
    await expect(snow(page)).toHaveCount(0)
  })
}
