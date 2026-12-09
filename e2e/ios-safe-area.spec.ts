import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * The iPhone's safe areas, in the app added to the Home screen from Safari.
 *
 * The status bar and the home indicator reach the page only as
 * env(safe-area-inset-*), which no desktop browser has, so the layout broke on
 * iPhone more than once while Android stayed fine. Chrome fakes them through
 * DevTools (Emulation.setSafeAreaInsetsOverride), and every check runs on the
 * three phones the app meets:
 *  - iPhone up to iOS 26.0: the status bar is see-through and the page runs
 *    under it (62px on top), the home indicator takes 34px at the bottom
 *  - iPhone from iOS 26.1: iOS paints its own bar above the page and reports 0
 *    on top (WebKit bug 301994), still 34px at the bottom
 *  - Android: no insets
 * The screen is the iPhone 16 Pro / 17 one, 402×874.
 */

const SCREEN = { width: 402, height: 874 }

const PHONES = [
  { name: 'iPhone, page under the status bar (iOS ≤ 26.0)', top: 62, bottom: 34 },
  { name: 'iPhone, status bar painted by iOS (iOS 26.1+)', top: 0, bottom: 34 },
  { name: 'Android', top: 0, bottom: 0 },
] as const

type Phone = (typeof PHONES)[number]

test.use({ viewport: SCREEN })

/** Cream page and sunburst ray, blue channel: how much of a ray a pixel shows */
const CREAM_BLUE = 0xc5
const RAY_BLUE = 0x8a

async function open(page: Page, phone: Phone, path: string, { pt = false } = {}) {
  const cdp = await page.context().newCDPSession(page)
  // Not in Playwright's protocol types yet
  await (cdp as unknown as { send(method: string, params: object): Promise<unknown> }).send(
    'Emulation.setSafeAreaInsetsOverride',
    { insets: { top: phone.top, bottom: phone.bottom, left: 0, right: 0 } },
  )
  if (pt) {
    await page.addInitScript(() => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem(
        'LSDita-settings',
        JSON.stringify({ state: { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }, version: 0 }),
      )
    })
  }
  await page.goto(path)
  // The override really reached the page: otherwise every check below passes for nothing
  const seen = await page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.cssText =
      'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)'
    document.body.append(probe)
    const style = getComputedStyle(probe)
    const insets = { top: parseFloat(style.paddingTop), bottom: parseFloat(style.paddingBottom) }
    probe.remove()
    return insets
  })
  expect(seen).toEqual({ top: phone.top, bottom: phone.bottom })
}

/** Waits out the entrance animation: the element stops moving */
async function settled(target: Locator) {
  const reads: number[] = []
  await expect
    .poll(async () => {
      const box = await target.boundingBox()
      if (!box) return false
      reads.push(Math.round(box.y * 10))
      const last = reads.slice(-3)
      return last.length === 3 && last.every((y) => y === last[0])
    }, { intervals: [120] })
    .toBe(true)
}

/**
 * How much sunburst each screen row shows, from the top of the screen down to
 * `height`: 0 = plain cream, ~0.5 = rays at full strength (half of a row is ray).
 * The rays stand still for the screenshot.
 */
async function rayRows(page: Page, height: number): Promise<number[]> {
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: SCREEN.width, height }, animations: 'disabled' })
  return page.evaluate(
    async ({ b64, cream, ray }) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
      const rows: number[] = []
      for (let y = 0; y < bitmap.height; y++) {
        let sum = 0
        for (let x = 0; x < bitmap.width; x++) {
          const blue = data[(y * bitmap.width + x) * 4 + 2]
          sum += Math.min(1, Math.max(0, (cream - blue) / (cream - ray)))
        }
        rows.push(sum / bitmap.width)
      }
      return rows
    },
    { b64: png.toString('base64'), cream: CREAM_BLUE, ray: RAY_BLUE },
  )
}

/** The nav pill: px from its bottom edge to the bottom of the screen */
async function navGap(page: Page) {
  const pill = (await page.getByRole('navigation').locator('> div').boundingBox())!
  return SCREEN.height - (pill.y + pill.height)
}

/** Scrolled to the end, px between the last of the page and the top of the nav pill */
async function endClearance(page: Page) {
  return page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
    const main = document.querySelector('main')!
    const end = main.getBoundingClientRect().bottom - parseFloat(getComputedStyle(main).paddingBottom)
    return document.querySelector('nav > div')!.getBoundingClientRect().top - end
  })
}

for (const phone of PHONES) {
  test.describe(phone.name, () => {
    test('the Home header starts below the status bar and fades into it, no cut line', async ({ page }) => {
      await open(page, phone, '', { pt: true })
      const wordmark = page.getByTestId('pt-wordmark')
      await settled(wordmark)
      const logoTop = (await wordmark.boundingBox())!.y
      expect(logoTop, 'the logo clears the status bar').toBeGreaterThanOrEqual(phone.top + 48)

      // The band of rays above the logo
      const rows = await rayRows(page, Math.floor(logoTop) - 4)
      expect(Math.max(...rows), 'the rays are there').toBeGreaterThan(0.3)
      // The first row of the page, right under the status bar, is plain cream:
      // the bar above it (the cream cover, or the one iOS paints) runs into it seamlessly
      expect(rows[phone.top], 'rays right under the status bar').toBeLessThan(0.06)
      // …and from there the rays come in gradually: no row draws a line across the screen
      const steps = rows.slice(1).map((row, i) => Math.abs(row - rows[i]))
      const cut = steps.indexOf(Math.max(...steps)) + 1
      expect(Math.max(...steps), `hard edge at y=${cut}`).toBeLessThan(0.08)
    })

    test('the bottom nav sits just over the home indicator, and every page ends above it', async ({ page }) => {
      await open(page, phone, '', { pt: true })
      for (const tab of ['Home', 'Timer', 'Progressi', 'Impostazioni']) {
        await page.getByRole('button', { name: tab, exact: true }).click()
        await expect(page.getByRole('button', { name: tab, exact: true })).toHaveAttribute('aria-current', 'page')
        await settled(page.getByRole('navigation').locator('> div'))

        const gap = await navGap(page)
        // Clear of the home indicator (its bar sits in the bottom ~13px)…
        expect(gap, `${tab}: nav over the home indicator`).toBeGreaterThanOrEqual(12)
        // …but not floating: 12 + the whole 34px inset left the iPhone nav 46px up
        expect(gap, `${tab}: nav floating above the screen edge`).toBeLessThanOrEqual(24)

        expect(await endClearance(page), `${tab}: the end of the page under the nav`).toBeGreaterThanOrEqual(12)
      }
    })
  })
}

test('a page header stays below the see-through status bar while the page scrolls', async ({ page }) => {
  const phone = PHONES[0]
  await open(page, phone, '#/warmup')
  const header = page.locator('header').first()
  await expect(header).toContainText('Riscaldamento')
  await page.evaluate(() => window.scrollTo(0, 400))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
  await settled(header)
  expect((await header.boundingBox())!.y, 'the header under the status bar').toBeGreaterThanOrEqual(phone.top)
})
