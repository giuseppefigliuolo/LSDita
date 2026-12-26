import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

const value = (page: Page) => page.getByTestId('ruler-value')

/**
 * The phone the bug was seen on: a smooth scroll that takes half a second
 * and no `scrollend` event (Safari). Chrome's own smooth scroll is so quick
 * that the old fixed 300ms lock only rarely let a mid-way frame through.
 */
async function safariLikeScroll(page: Page) {
  await page.addInitScript(() => {
    const nativeScrollTo = Element.prototype.scrollTo
    const anims = new WeakMap<Element, number>()
    Element.prototype.scrollTo = function (this: Element, ...args: unknown[]) {
      const opts = args[0] as ScrollToOptions | undefined
      if (typeof opts !== 'object' || opts?.behavior !== 'smooth' || opts.left == null) {
        return (nativeScrollTo as (...a: unknown[]) => void).apply(this, args)
      }
      const from = this.scrollLeft
      const to = opts.left
      const t0 = performance.now()
      cancelAnimationFrame(anims.get(this) ?? 0)
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / 500)
        this.scrollLeft = from + (to - from) * (1 - Math.pow(1 - p, 3))
        if (p < 1) anims.set(this, requestAnimationFrame(step))
      }
      anims.set(this, requestAnimationFrame(step))
    }
    const nativeAdd = EventTarget.prototype.addEventListener
    EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, ...rest: unknown[]) {
      if (type === 'scrollend') return
      return (nativeAdd as (...a: unknown[]) => void).call(this, type, ...rest)
    }
  })
}

const ENGINES = [
  { name: 'Chrome', setup: async () => {} },
  { name: 'Safari-like scroll', setup: safariLikeScroll },
]

/** Taps a button `times` times as fast as a finger can (well under the old 300ms lock) */
async function tapFast(page: Page, button: Locator, times: number) {
  // Centred on screen once the editor has finished opening: what the finger
  // lands on is the button, not the bottom bar over it
  let box = (await button.boundingBox())!
  await expect(async () => {
    await button.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    box = (await button.boundingBox())!
    // Still: the editor's opening (height 0 → auto) has ended
    await page.waitForTimeout(250)
    const again = (await button.boundingBox())!
    expect([again.x, again.y]).toEqual([box.x, box.y])
    const hit = await page.evaluate(
      ([x, y]) => !!document.elementFromPoint(x, y)?.closest('button[aria-label*="secondo"]'),
      [box.x + box.width / 2, box.y + box.height / 2],
    )
    expect(hit).toBe(true)
  }).toPass({ timeout: 3000 })
  for (let i = 0; i < times; i++) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(90)
  }
}

/** The ruler is still and stands exactly on `expected`: the number and the centre line agree */
async function settledOn(page: Page, expected: number, min: number) {
  const ruler = page.getByTestId('seconds-ruler')
  await expect.poll(() => ruler.evaluate((el) => Math.round(el.scrollLeft)), { timeout: 4000 }).toBe((expected - min) * 10)
  await expect(value(page)).toHaveText(String(expected))
  // …and nothing moves it afterwards
  await page.waitForTimeout(600)
  await expect(value(page)).toHaveText(String(expected))
  expect(await ruler.evaluate((el) => Math.round(el.scrollLeft))).toBe((expected - min) * 10)
}

for (const engine of ENGINES) for (const height of [812, 667]) {
  test(`free Timer: rapid −/+ taps on the ruler land on the exact second, at 375×${height} (${engine.name})`, async ({ page }, info) => {
    await engine.setup(page)
    await page.setViewportSize({ width: 375, height })
    await page.goto('#/timer')
    await page.getByRole('button', { name: /Lavoro/ }).click()
    await expect(value(page)).toHaveText('7')
    const plus = page.getByRole('button', { name: 'Lavoro: più un secondo' })
    const minus = page.getByRole('button', { name: 'Lavoro: meno un secondo' })
    const box = (await plus.boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(36)

    await tapFast(page, plus, 8)
    await settledOn(page, 15, 1)
    await tapFast(page, minus, 5)
    await settledOn(page, 10, 1)
    // The tile above follows
    await expect(page.getByRole('button', { name: /Lavoro/ }).first()).toContainText('10s')
    await page.screenshot({ path: info.outputPath(`timer-ruler-375x${height}-${engine.name.split(' ')[0]}.png`), animations: 'disabled' })
  })
}

for (const engine of ENGINES) for (const height of [812, 667]) {
  test(`exercise preview: rapid −/+ taps on the ruler land on the exact second, at 375×${height} (${engine.name})`, async ({ page }, info) => {
    await engine.setup(page)
    await page.setViewportSize({ width: 375, height })
    await page.goto('#/workout/2/monday/active')
    await page.getByRole('button', { name: /^Tempo: 10s/ }).click()
    await expect(value(page)).toHaveText('10')
    const plus = page.getByRole('button', { name: 'Tempo: più un secondo' })
    await plus.scrollIntoViewIfNeeded()
    await tapFast(page, plus, 7)
    await settledOn(page, 17, 3)
    await tapFast(page, page.getByRole('button', { name: 'Tempo: meno un secondo' }), 9)
    await settledOn(page, 8, 3)
    await expect(page.getByRole('button', { name: /^Tempo: 8s/ })).toBeVisible()
    await page.getByTestId('seconds-ruler').scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath(`preview-ruler-375x${height}-${engine.name.split(' ')[0]}.png`), animations: 'disabled' })
  })
}

for (const engine of ENGINES) test(`dragging the ruler still sets the value and settles on a tick (${engine.name})`, async ({ page }) => {
  await engine.setup(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('#/timer')
  await page.getByRole('button', { name: /Riposo/ }).click()
  const ruler = page.getByTestId('seconds-ruler')
  // The ruler goes to its value (3s) just after it shows up: a drag sooner
  // than that, on a slow machine, would be undone
  await expect.poll(() => ruler.evaluate((el) => Math.round(el.scrollLeft))).toBe(20)
  await ruler.evaluate((el) => el.scrollTo({ left: 123 }))
  await expect.poll(() => ruler.evaluate((el) => Math.round(el.scrollLeft)), { timeout: 4000 }).toBe(120)
  await expect(value(page)).toHaveText('13')
})
