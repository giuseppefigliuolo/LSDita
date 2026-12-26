import { test, expect } from './fixtures'

/** Run the iOS standalone-only viewport workaround in Chromium with a simulated Safari shell. */
async function simulateIOSStandalone(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
    })
    const nativeMatchMedia = window.matchMedia.bind(window)
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => {
        const result = nativeMatchMedia(query)
        return query === '(display-mode: standalone)' ? { ...result, matches: true } : result
      },
    })
    const fullHeight = window.innerHeight
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      get: () => (window as Window & { __simulatedHeight?: number }).__simulatedHeight ?? fullHeight,
    })
    ;(window as Window & { __viewportHeals?: number; __scrollRestores?: number[][] }).__viewportHeals = 0
    ;(window as Window & { __scrollRestores?: number[][] }).__scrollRestores = []
    const originalScrollTo = window.scrollTo.bind(window)
    window.scrollTo = ((x: number, y: number) => {
      ;(window as Window & { __scrollRestores?: number[][] }).__scrollRestores?.push([x, y])
      originalScrollTo(x, y)
    }) as typeof window.scrollTo
    const offsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        if (this.id === 'root' && this.style.display === 'none') {
          const win = window as Window & { __viewportHeals?: number }
          win.__viewportHeals = (win.__viewportHeals ?? 0) + 1
        }
        return offsetHeight.get!.call(this)
      },
    })
  })
}

/**
 * Puts `html` in a #root of its own, once the Home is drawn: main.tsx renders
 * after the program's chunk arrives, later than the page's load event, and on
 * a slow machine that first render wiped the fields. React keeps the old
 * root, off the page.
 */
async function replaceRoot(page: import('@playwright/test').Page, html: string) {
  await expect(page.locator('#root > *').first()).toBeAttached()
  await page.evaluate((content) => {
    const old = document.getElementById('root')!
    const root = old.cloneNode(false) as HTMLElement
    root.innerHTML = content
    old.replaceWith(root)
  }, html)
}

test('iOS standalone repairs a stuck short viewport after a text field closes', async ({ page }) => {
  await simulateIOSStandalone(page)
  await page.goto('/')

  await replaceRoot(
    page,
    `<input id="editor"><input id="next-editor">
      <div id="scroll" style="height:40px;overflow:auto"><div style="height:300px"></div></div>`,
  )
  await page.evaluate(() => {
    const scroll = document.getElementById('scroll')!
    scroll.scrollTop = 42
    ;(window as Window & { __simulatedHeight?: number }).__simulatedHeight = window.innerHeight - 48
    ;(document.getElementById('editor') as HTMLInputElement).focus()
    ;(document.getElementById('editor') as HTMLInputElement).blur()
  })

  await expect.poll(() => page.evaluate(() => (window as Window & { __viewportHeals?: number }).__viewportHeals)).toBe(1)
  await expect.poll(() => page.evaluate(() => (window as Window & { __scrollRestores?: number[][] }).__scrollRestores?.length)).toBe(1)
  expect(await page.locator('#scroll').evaluate((el) => el.scrollTop)).toBe(42)
  expect(await page.locator('#root').evaluate((el) => (el as HTMLElement).style.display)).toBe('')
})

test('iOS standalone waits while focus moves directly between text fields', async ({ page }) => {
  await simulateIOSStandalone(page)
  await page.goto('/')
  await replaceRoot(page, '<input id="first"><input id="second">')
  await page.evaluate(() => {
    ;(window as Window & { __simulatedHeight?: number }).__simulatedHeight = window.innerHeight - 48
    ;(document.getElementById('first') as HTMLInputElement).focus()
    ;(document.getElementById('second') as HTMLInputElement).focus()
  })

  await page.waitForTimeout(200)
  expect(await page.evaluate(() => (window as Window & { __viewportHeals?: number }).__viewportHeals)).toBe(0)
})
