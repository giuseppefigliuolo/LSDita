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

/** px from the bottom edge of a button to the bottom of the screen */
async function buttonGap(button: Locator) {
  await expect(button).toBeVisible()
  await settled(button)
  const box = (await button.boundingBox())!
  return SCREEN.height - (box.y + box.height)
}

for (const phone of PHONES) {
  test(`${phone.name}: the bottom buttons of a session sit just over the home indicator`, async ({ page }) => {
    // Each bar keeps its buttons `design` px off the edge on Android. On iPhone
    // they sit 12px into the 34px home-indicator inset, like the bottom nav:
    // adding the whole inset on top pushed "Serie fatta" 68px up, the day's
    // "Inizia" 48px. A few px of slack: buttons are centred in their bar.
    const expectLow = async (button: Locator, design: number) => {
      const gap = await buttonGap(button)
      const name = (await button.textContent())?.trim()
      expect(gap, `${name} over the home indicator`).toBeGreaterThanOrEqual(12)
      expect(gap, `${name} floating`).toBeLessThanOrEqual(Math.max(design, phone.bottom - 12) + 6)
    }

    await open(page, phone, '#/workout/1/a', { pt: true })
    // The day's plan: "Inizia allenamento" in the bar at the bottom
    await expectLow(page.getByRole('button', { name: /^▶/ }), 14)

    await page.getByRole('button', { name: /^▶/ }).click()
    // The exercise preview, then the exercise
    const start = page.getByRole('button', { name: /^Inizia/ })
    await expectLow(start, 14)
    await start.click()
    await expectLow(page.getByRole('button', { name: 'Serie fatta' }), 34)
  })
}

/** The app as added to an iPhone's Home screen: Safari's user agent, display-mode standalone */
async function asIOSApp(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 Version/27.2 Mobile/15E148 Safari/604.1',
    })
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query: string) => {
      const result = matchMedia(query)
      return query === '(display-mode: standalone)' ? ({ ...result, matches: true } as MediaQueryList) : result
    }
  })
}

for (const phone of PHONES) {
  test(`${phone.name}: the runner's top buttons sit close under the status bar`, async ({ page }) => {
    const iPhone = phone.bottom > 0
    if (iPhone) await asIOSApp(page)
    await open(page, phone, '#/workout/1/a/active', { pt: true })
    await page.getByRole('button', { name: /^Inizia/ }).click()
    const close = page.getByRole('button', { name: 'Chiudi' }).first()
    await expect(close).toBeVisible()
    await settled(close)
    // Below the page top, the safe-area inset (iOS ≤ 26.0) or the bar iOS paints (26.1+)
    const below = (await close.boundingBox())!.y - phone.top
    // Android keeps 56px under its own status bar. On iPhone the status bar is
    // already empty room: 56px more left a band of nothing above the buttons
    if (iPhone) expect(below, 'room above the buttons').toBeLessThanOrEqual(24)
    else expect(below).toBe(56)
  })
}

/**
 * Every button you can tap right now (on screen, not covered, its centre
 * below the status bar: one cut in half by the bar still counts), as the
 * highest and the lowest: px from the top of the page area and from the
 * bottom of the screen, with its name.
 */
async function edgeButtons(page: Page, statusBar: number) {
  return page.evaluate(({ height, statusBar }) => {
    const tappable = Array.from(document.querySelectorAll<HTMLElement>('button, [role="button"], a[href]'))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ el, r }) => {
        // Centre under the status bar: hidden there behind the cover, not something to tap
        if (r.width < 8 || r.height < 8 || r.top + r.height / 2 < statusBar || r.top >= height) return false
        const hit = document.elementFromPoint(r.left + r.width / 2, Math.min(height - 1, Math.max(0, r.top + r.height / 2)))
        return !!hit && (el.contains(hit) || hit.contains(el))
      })
      .map(({ el, r }) => ({
        name: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40),
        top: r.top,
        gap: height - r.bottom,
      }))
    const top = tappable.reduce((a, b) => (b.top < a.top ? b : a))
    const low = tappable.reduce((a, b) => (b.gap < a.gap ? b : a))
    return { top, low }
  }, { height: SCREEN.height, statusBar })
}

/**
 * The spacing rules on a screen, for each phone:
 * - nothing to tap under the status bar or over the home indicator (its bar
 *   sits in the bottom ~13px)
 * - `topRoom`: the screen keeps its top buttons that many px under Android's
 *   status bar; on iPhone the status bar is already empty room, so ≤ 24px
 * - `bottomRoom`: the bottom bar keeps its buttons that many px off the edge
 *   on Android; on iPhone 12px into the 34px inset, not the inset on top
 */
async function expectSpacing(page: Page, phone: Phone, screen: string, { topRoom, bottomRoom }: { topRoom?: number; bottomRoom?: number }) {
  const iPhone = phone.bottom > 0
  const { top, low } = await edgeButtons(page, phone.top)
  expect(top.top - phone.top, `${screen}: "${top.name}" under the status bar`).toBeGreaterThanOrEqual(0)
  expect(low.gap, `${screen}: "${low.name}" over the home indicator`).toBeGreaterThanOrEqual(iPhone ? 12 : 0)
  if (topRoom != null) {
    expect(top.top - phone.top, `${screen}: room above "${top.name}"`).toBeLessThanOrEqual(iPhone ? 24 : topRoom + 2)
  }
  if (bottomRoom != null) {
    expect(low.gap, `${screen}: "${low.name}" floating`).toBeLessThanOrEqual(Math.max(bottomRoom, phone.bottom - 12) + 6)
  }
}

/** Opens the app as on each phone: on iPhone, as added to the Home screen */
async function openOn(page: Page, phone: Phone, path: string, opts?: { pt?: boolean }) {
  if (phone.bottom > 0) await asIOSApp(page)
  await open(page, phone, path, opts)
}

/** One lift, one set: "Serie fatta" ends the session */
const ONE_SET_DAY = {
  dayOfWeek: 'monday',
  type: 'finger_strength',
  title: 'Forza',
  icon: 'hangboard',
  description: '',
  exercises: [
    {
      id: 'one-set',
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

for (const phone of PHONES) {
  test.describe(`${phone.name}: spacing on every screen with bars`, () => {
    test('session: day plan, preview, exercise, end of the session', async ({ page }) => {
      await page.addInitScript((day) => {
        if (localStorage.getItem('LSDita-settings')) return
        localStorage.setItem(
          'LSDita-settings',
          JSON.stringify({ state: { selectedProgram: 'lead_autumn_2026', dayOverrides: { 'lead_autumn_2026:11:monday': day } }, version: 0 }),
        )
      }, ONE_SET_DAY)
      await openOn(page, phone, '#/workout/11/monday')
      const go = page.getByRole('button', { name: /^▶/ })
      await settled(go)
      await expectSpacing(page, phone, 'day plan', { bottomRoom: 14 })

      await go.click()
      const start = page.getByRole('button', { name: /^Inizia/ })
      await settled(start)
      await expectSpacing(page, phone, 'preview', { topRoom: 56, bottomRoom: 14 })

      await start.click()
      await settled(page.getByLabel('Serie fatta'))
      await expectSpacing(page, phone, 'exercise', { topRoom: 56, bottomRoom: 34 })

      await page.getByLabel('Serie fatta').click()
      await expect(page.getByText('Allenamento Completato!')).toBeVisible()
      await page.waitForTimeout(1_200) // the end screen's entrance
      await expectSpacing(page, phone, 'end of the session', { topRoom: 56, bottomRoom: 34 })
    })

    test('guided load test', async ({ page }) => {
      await page.clock.install({ time: new Date('2026-11-16T10:00:00+01:00') })
      await page.addInitScript(() => {
        if (localStorage.getItem('LSDita-settings')) return
        localStorage.setItem('LSDita-settings', JSON.stringify({ state: { selectedProgram: 'lead_autumn_2026' }, version: 0 }))
        localStorage.setItem(
          'LSDita-benchmarks',
          JSON.stringify({ state: { results: { lead_autumn_2026: { w0: { cr_half_crimp: '55' } } }, bodyweightKg: null }, version: 0 }),
        )
      })
      await openOn(page, phone, '#/tests')
      await page.getByRole('button', { name: /Settimana 0/ }).click()
      await page.getByRole('button', { name: 'Fai il test guidato' }).first().click()
      const start = page.getByRole('button', { name: 'Inizia' })
      await settled(start)
      await expectSpacing(page, phone, 'guided test, setup', { topRoom: 56, bottomRoom: 14 })
      await start.click()
      await page.waitForTimeout(800)
      await expectSpacing(page, phone, 'guided test, running', { topRoom: 56, bottomRoom: 34 })
    })

    test('sheets from the bottom: body measures, Novità', async ({ page }) => {
      await openOn(page, phone, '#/progress', { pt: true })
      await page.getByRole('button', { name: '+ Nuova misura' }).click()
      const save = page.getByRole('button', { name: 'Salva misura' })
      await save.scrollIntoViewIfNeeded()
      await settled(save)
      await expectSpacing(page, phone, 'body measures sheet', { bottomRoom: 24 })
    })
  })

  test.describe(`${phone.name}: Novità sheet`, () => {
    test.use({ seenVersion: '1.0.0' })
    test('its "Allez!" sits just over the home indicator', async ({ page }) => {
      await openOn(page, phone, '')
      const allez = page.getByRole('button', { name: 'Allez!' })
      await expect(allez).toBeVisible()
      await page.waitForTimeout(900) // slid up and settled
      await expectSpacing(page, phone, 'Novità', { bottomRoom: 16 })
    })
  })
}
