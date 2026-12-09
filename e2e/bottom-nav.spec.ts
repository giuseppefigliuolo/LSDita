import { expect, test } from './fixtures'

const TABS = [
  { label: 'Home', hash: '' },
  { label: 'Timer', hash: '#/timer' },
  { label: 'Logbook', hash: '#/logbook' },
  { label: 'Progressi', hash: '#/progress' },
  { label: 'Impostazioni', hash: '#/settings' },
]

for (const width of [320, 375]) {
  for (const active of TABS) {
    test(`every bottom-nav label reads in full at ${width}px with ${active.label} active`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 })
      await page.goto(active.hash)
      const nav = page.locator('nav').last()
      await expect(nav.getByRole('button', { name: active.label, exact: true })).toHaveAttribute('aria-current', 'page')

      for (const tab of TABS) {
        const button = nav.getByRole('button', { name: tab.label, exact: true })
        const label = button.locator('span').last()
        await expect(label).toHaveText(tab.label)
        // The text fits its tab, and the tab is a full-size target inside the bar
        expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
        expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
        const box = (await button.boundingBox())!
        const text = (await label.boundingBox())!
        expect(text.x).toBeGreaterThanOrEqual(box.x)
        expect(text.x + text.width).toBeLessThanOrEqual(box.x + box.width + 0.5)
        expect(box.width).toBeGreaterThanOrEqual(44)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
      }

      // The pill sits behind the active tab and is as wide as it
      await expect
        .poll(async () => {
          const activeBox = (await nav.getByRole('button', { name: active.label, exact: true }).boundingBox())!
          const pill = (await nav.locator('div.pointer-events-none').boundingBox())!
          return Math.abs(pill.x - activeBox.x) <= 1 && Math.abs(pill.width - activeBox.width) <= 1
        })
        .toBe(true)
    })
  }
}
