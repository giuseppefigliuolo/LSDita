import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * Owner rule: a rest skipped by hand always ends in the 3″ "Preparati!"
 * (time to take the finger off the screen and get on the holds); a rest that
 * runs out goes straight to "Vai!", whatever was skipped before it.
 *
 * Real time, on a short edited day (3″ countdown, 2″ hang, 3″ rest between
 * two sets): a fake clock jumping over a 90″ rest proved unreliable under
 * parallel load. Checks go on what the app says, in order.
 */

const SHORT_DAY = {
  dayOfWeek: 'monday',
  type: 'finger_strength',
  title: 'Forza corta',
  icon: 'hangboard',
  description: '',
  exercises: [
    {
      id: 'short-hang',
      name: 'Trave corta',
      description: '',
      equipment: 'hangboard',
      type: 'timed_hang',
      illustration: 'max-hang',
      sets: 2,
      repsPerSet: 1,
      hangTime: 2,
      restBetweenReps: 0,
      restBetweenSets: 3,
    },
  ],
}

const spoken = (page: Page) => page.evaluate(() => window.__spokenTexts ?? [])
const skip = (page: Page) => page.getByLabel('Salta timer').click()
const lastSaid = (page: Page) => expect.poll(async () => (await spoken(page)).at(-1), { timeout: 8000 })

async function start(page: Page) {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.addInitScript((day) => {
    if (localStorage.getItem('LSDita-settings')) return
    localStorage.setItem(
      'LSDita-settings',
      JSON.stringify({
        state: { selectedProgram: 'lead_autumn_2026', countdownDuration: 3, dayOverrides: { 'lead_autumn_2026:2:monday': day } },
        version: 0,
      }),
    )
  }, SHORT_DAY)
  await page.goto('#/workout/2/monday/active')
  await page.getByRole('button', { name: /^Inizia/ }).click()
  await lastSaid(page).toBe('Preparati!')
}

/** Everything said from now until set 2 (the last one) begins */
async function untilSet2(page: Page, timeout = 10_000) {
  const from = (await spoken(page)).length
  await expect.poll(async () => (await spoken(page)).slice(from), { timeout }).toContain('Ultima serie, vai!')
  return (await spoken(page)).slice(from)
}

test('skipped countdown, then the rest runs out: straight to "Vai!", no extra countdown', async ({ page }) => {
  await start(page)
  await skip(page)
  await lastSaid(page).toBe('Vai!')
  // The hang and the rest both run out on their own
  await lastSaid(page).toBe('Riposo, tre secondi')
  expect(await untilSet2(page)).toEqual(['Ultima serie, vai!'])
})

test('skipped hang, then the rest runs out: straight to "Vai!", no extra countdown', async ({ page }) => {
  await start(page)
  // The countdown runs out on its own, the hang is skipped
  await lastSaid(page).toBe('Vai!')
  await skip(page)
  await lastSaid(page).toBe('Riposo, tre secondi')
  expect(await untilSet2(page)).toEqual(['Ultima serie, vai!'])
})

test('a rest skipped by hand always ends in the "Preparati!" countdown', async ({ page }) => {
  await start(page)
  await skip(page)
  await lastSaid(page).toBe('Vai!')
  await skip(page)
  await lastSaid(page).toBe('Riposo, tre secondi')
  const from = (await spoken(page)).length
  await skip(page)
  await expect(page.getByText('Preparati', { exact: true })).toBeVisible()
  // …then the countdown starts set 2
  await expect.poll(async () => (await spoken(page)).slice(from), { timeout: 8000 }).toEqual(['Preparati!', 'Ultima serie, vai!'])
})

test('"+30″" after skipped timers: the longer rest that runs out still goes straight to "Vai!"', async ({ page }) => {
  test.setTimeout(60_000)
  await start(page)
  await skip(page)
  await skip(page)
  await lastSaid(page).toBe('Riposo, tre secondi')
  await page.getByRole('button', { name: 'Aggiungi 30 secondi di recupero' }).click()
  await lastSaid(page).toBe('Più trenta secondi')
  // 3″ + 30″: still resting well after the original 3″…
  await page.waitForTimeout(5000)
  expect(await spoken(page)).not.toContain('Ultima serie, vai!')
  // …and when it runs out, set 2 starts with no countdown
  expect(await untilSet2(page, 40_000)).toEqual(['Ultima serie, vai!'])
})
