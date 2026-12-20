import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const NIGHT_PAGE = 'rgb(26, 13, 32)' // #1a0d20
const DAY_PAGE = 'rgb(244, 231, 197)' // #f4e7c5

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme)
const statusBar = (page: Page) =>
  page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.getAttribute('content'))
const pageColour = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)

test.describe('night theme', () => {
  test('follows the phone by default', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('./')
    expect(await theme(page)).toBe('dark')
    expect(await statusBar(page)).toBe('#1a0d20')
    await expect.poll(() => pageColour(page)).toBe(NIGHT_PAGE)

    // The phone turns to day while the app is open
    await page.emulateMedia({ colorScheme: 'light' })
    await expect.poll(() => theme(page)).toBe('light')
    expect(await statusBar(page)).toBe('#101018')
    await expect.poll(() => pageColour(page)).toBe(DAY_PAGE)
  })

  test('is dark from the first paint, before the app loads', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('lsdita-theme', 'dark'))
    // No app code at all: only index.html's inline script and the stylesheet
    await page.route(/\.js($|\?)/, (route) => route.abort())
    await page.goto('./')
    expect(await theme(page)).toBe('dark')
    expect(await statusBar(page)).toBe('#1a0d20')
    expect(await pageColour(page)).toBe(NIGHT_PAGE)
  })

  test('Impostazioni › Aspetto pins night or day, and Sistema lets go', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('./#/settings')
    const picker = page.getByRole('radiogroup', { name: 'Tema' })
    await expect(picker.getByRole('radio', { name: /Sistema/ })).toHaveAttribute('aria-checked', 'true')

    await picker.getByRole('radio', { name: /Notte/ }).click()
    expect(await theme(page)).toBe('dark')
    expect(await statusBar(page)).toBe('#1a0d20')
    expect(await page.evaluate(() => localStorage.getItem('lsdita-theme'))).toBe('dark')

    // Kept across a restart, whatever the phone says
    await page.reload()
    expect(await theme(page)).toBe('dark')
    await expect(page.getByRole('radio', { name: /Notte/ })).toHaveAttribute('aria-checked', 'true')

    await page.getByRole('radio', { name: /Chiaro/ }).click()
    await page.emulateMedia({ colorScheme: 'dark' })
    expect(await theme(page)).toBe('light')

    await page.getByRole('radio', { name: /Sistema/ }).click()
    expect(await theme(page)).toBe('dark')
    expect(await page.evaluate(() => localStorage.getItem('lsdita-theme'))).toBeNull()
  })

  test('the switch is instant: no colour fades on the buttons', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('./#/settings')
    await expect(page.getByRole('radiogroup', { name: 'Tema' })).toBeVisible()
    // Tap Notte and read "Chiaro" (a transition-colors button) in the same turn:
    // with a fade running it would still show the day colour
    const r = await page.evaluate(() => {
      const radios = [...document.querySelectorAll<HTMLElement>('[role="radiogroup"][aria-label="Tema"] [role="radio"]')]
      const day = radios[1]
      const before = getComputedStyle(day).borderColor
      radios[2].click()
      return { before, after: getComputedStyle(day).borderColor, fades: day.getAnimations().length }
    })
    expect(r.after).not.toBe(r.before)
    expect(r.fades).toBe(0)
  })

  test('the shared posters keep the day palette', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('lsdita-theme', 'dark'))
    await page.goto('./')
    // What posterCanvas.ts palette() reads: a .poster-palette probe in the page
    const colours = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.className = 'poster-palette'
      document.body.appendChild(probe)
      const s = getComputedStyle(probe)
      const v = (n: string) => s.getPropertyValue(`--color-${n}`).trim().toLowerCase()
      return { mustard: v('mustard'), red: v('poster-red'), sand: v('sand'), cream: v('cream'), plum: v('plum') }
    })
    expect(colours).toMatchObject({ mustard: '#e9b425', red: '#e2572b', sand: '#e0cfa6', cream: '#f4e7c5', plum: '#3b1746' })
  })

  test('on a night set the reps and the kilos stay readable', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('lsdita-theme', 'dark')
      localStorage.setItem(
        'LSDita-settings',
        JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
      )
    })
    await page.goto('#/workout/1/b/active')
    await page.getByRole('button', { name: /^Inizia/ }).click()
    await expect(page.getByRole('textbox', { name: 'Ripetizioni' })).toBeVisible()

    const contrast = await page.evaluate(() => {
      const parse = (value: string) => {
        const m = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0]
      }
      const lum = ([r, g, b]: number[]) => {
        const lin = [r, g, b].map((c) => {
          const s = c / 255
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
      }
      const ratio = (fg: string, bg: string) => {
        const [a, b] = [lum(parse(fg)), lum(parse(bg))].sort((x, y) => y - x)
        return (a + 0.05) / (b + 0.05)
      }
      const stage = document.querySelector('[data-testid=set-stage]')!
      const bg = getComputedStyle(stage).backgroundColor
      const repsColour = getComputedStyle(document.querySelector('input[aria-label="Ripetizioni"]')!).color
      const kgColour = getComputedStyle(document.querySelector('input[aria-label="Chili"]')!).color
      return { reps: ratio(repsColour, bg), kg: ratio(kgColour, bg), repsColour, kgColour, bg }
    })
    expect(contrast.reps, `reps ${contrast.repsColour} on ${contrast.bg}`).toBeGreaterThanOrEqual(4.5)
    expect(contrast.kg, `kg ${contrast.kgColour} on ${contrast.bg}`).toBeGreaterThanOrEqual(4.5)
  })
})
