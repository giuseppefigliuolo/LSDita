import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { betaUser, mockProject, seedSession, USER } from './cloudMock'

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
 *  - Android with a 3-button bar: no insets
 *  - Android drawn edge to edge: the gesture bar is a 24px inset at the bottom
 * The two platforms spend the bottom inset differently, and a fix for one
 * must not move the other: on iPhone content sits 12px into the 34px inset
 * (the home indicator is a thin bar), on Android it stays its design on top
 * of the whole inset (the gesture bar is a strip to keep clear).
 * The screen is the iPhone 16 Pro / 17 one, 402×874.
 */

const SCREEN = { width: 402, height: 874 }

const PHONES = [
  { name: 'iPhone, page under the status bar (iOS ≤ 26.0)', ios: true, top: 62, bottom: 34 },
  { name: 'iPhone, status bar painted by iOS (iOS 26.1+)', ios: true, top: 0, bottom: 34 },
  { name: 'Android', ios: false, top: 0, bottom: 0 },
  { name: 'Android, edge to edge over the gesture bar', ios: false, top: 0, bottom: 24 },
] as const

type Phone = (typeof PHONES)[number]

/**
 * Where a bottom button may sit, in px from the screen edge, for a bar that
 * keeps it `design` px off the edge with no inset. iPhone: clear of the home
 * indicator (~13px), 12px into the inset, never the inset on top. Android:
 * the design on top of the whole gesture-bar inset, as before the iPhone
 * fixes. A few px of slack: buttons are centred in their bars, a sheet's
 * border can sit them a little lower.
 */
function bottomRange(phone: Phone, design: number) {
  return phone.ios
    ? { min: 12, max: Math.max(design, phone.bottom - 12) + 6 }
    : { min: design + phone.bottom - 4, max: design + phone.bottom + 6 }
}

test.use({ viewport: SCREEN })

/** Cream page and sunburst ray, blue channel: how much of a ray a pixel shows */
const CREAM_BLUE = 0xc5
const RAY_BLUE = 0x8a

/** Opens the app as on each phone: on iPhone, as added to the Home screen */
async function open(page: Page, phone: Phone, path: string, { pt = false } = {}) {
  if (phone.ios) await asIOSApp(page)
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

      // The band of rays above the logo: from the top left corner, so they
      // cover a row only in part (~0.2 at full strength over half the screen)
      const rows = await rayRows(page, Math.floor(logoTop) - 4)
      expect(Math.max(...rows), 'the rays are there').toBeGreaterThan(0.12)
      // The first row of the page, right under the status bar, is plain cream:
      // the bar above it (the cream cover, or the one iOS paints) runs into it seamlessly
      expect(rows[phone.top], 'rays right under the status bar').toBeLessThan(0.06)
      // …and from there the rays come in gradually: no row draws a line across the screen
      const steps = rows.slice(1).map((row, i) => Math.abs(row - rows[i]))
      const cut = steps.indexOf(Math.max(...steps)) + 1
      expect(Math.max(...steps), `hard edge at y=${cut}`).toBeLessThan(0.08)
    })

    test("the coach's Home: 60px under the status bar, then card, week and numbers, the last 48px over the nav", async ({ page }) => {
      await open(page, phone, '', { pt: true })
      const header = page.getByTestId('pt-wordmark')
      await settled(header)
      // 60px of the design under the status bar (the inset, or the bar iOS paints)
      expect(Math.round((await header.boundingBox())!.y - phone.top), 'room above the logo').toBe(60)

      // In order down the page, each at its own height: the page scrolls rather than squeeze them
      const numbers = page.getByTestId('completed-count').locator('..')
      const blocks = [header, page.getByTestId('pt-next'), page.getByTestId('pt-week'), numbers]
      const boxes = []
      for (const block of blocks) boxes.push((await block.boundingBox())!)
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i].y, `block ${i} below block ${i - 1}`).toBeGreaterThanOrEqual(boxes[i - 1].y + boxes[i - 1].height + 20)
      }
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(SCREEN.height)

      // Scrolled to the end the numbers stay whole above the nav: 124px of
      // bottom padding in the design, the 64px nav 12px over the edge
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await settled(numbers)
      const end = (await numbers.boundingBox())!
      const nav = (await page.getByRole('navigation').locator('> div').boundingBox())!
      expect(Math.round(nav.y - (end.y + end.height)), 'air between the numbers and the nav').toBe(48)
    })

    test('the bottom nav sits just over the home indicator, and every page ends above it', async ({ page }) => {
      await open(page, phone, '', { pt: true })
      for (const tab of ['Home', 'Timer', 'Progressi', 'Impostazioni']) {
        await page.getByRole('button', { name: tab, exact: true }).click()
        await expect(page.getByRole('button', { name: tab, exact: true })).toHaveAttribute('aria-current', 'page')
        await settled(page.getByRole('navigation').locator('> div'))

        // iPhone: 12 + the whole 34px inset left the nav 46px up. Android: 12px over the gesture bar
        const gap = await navGap(page)
        const { min, max } = bottomRange(phone, 12)
        expect(gap, `${tab}: nav over the home indicator / gesture bar`).toBeGreaterThanOrEqual(min)
        expect(gap, `${tab}: nav floating above the screen edge`).toBeLessThanOrEqual(max)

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
      const { min, max } = bottomRange(phone, design)
      expect(gap, `${name} over the home indicator / gesture bar`).toBeGreaterThanOrEqual(min)
      expect(gap, `${name} floating`).toBeLessThanOrEqual(max)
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

/** Session A left at its 2nd exercise: the day's bar offers "Ricomincia" and "▶ Riprendi · 2/7" */
async function leftAtSecondExercise(page: Page) {
  await page.clock.install({ time: new Date('2026-12-10T18:00:00') })
  await page.addInitScript(() => {
    if (localStorage.getItem('LSDita-session-progress')) return
    localStorage.setItem(
      'LSDita-session-progress',
      JSON.stringify({
        state: {
          sessions: {
            'chiurazzi_ottobre:1:a': {
              exerciseIds: ['gc-w1-a-trazioni', 'gc-w1-a-spinte', 'gc-w1-a-deltoidi-post', 'gc-w1-a-alzate-laterali', 'gc-w1-a-curl-lat', 'gc-w1-a-push-down', 'gc-w1-a-affondi'],
              exerciseIndex: 1,
              currentSet: 1,
              overrides: {},
              skippedExercises: [],
              completedExercises: 1,
              elapsedSeconds: 600,
              startedAt: new Date('2026-12-10T17:30:00').getTime(),
              dateStr: '2026-12-10',
              updatedAt: '2026-12-10T16:40:00.000Z',
            },
          },
        },
        version: 0,
      }),
    )
  })
}

/**
 * A button's label as laid out: how many lines it takes, its bar's height,
 * and where "· 2/7" / "· 37 min" is: beside the label, or cut off below it
 * (never half shown); `whole` is false when the label itself is clipped.
 */
async function barLabel(button: Locator) {
  return button.evaluate((b) => {
    const style = getComputedStyle(b)
    const content = b.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
    const extra = b.querySelector('[data-testid="action-extra"]')
    const box = (extra?.parentElement ?? b).getBoundingClientRect()
    const inside = (el: Element) => {
      const r = el.getBoundingClientRect()
      return r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5
    }
    const main = extra?.previousElementSibling
    return {
      lines: Math.round(content / parseFloat(style.lineHeight)),
      bar: Math.round(b.closest('.fixed')!.getBoundingClientRect().height),
      whole: (!main || inside(main)) && b.scrollWidth <= b.clientWidth,
      extra: !extra ? 'none' : inside(extra) ? 'shown' : extra.getBoundingClientRect().top >= box.bottom - 0.5 ? 'hidden' : 'cut',
    }
  })
}

for (const phone of PHONES) {
  test(`${phone.name}: the day's bottom bar keeps one line down to 320px, "· 2/7" goes first`, async ({ page }) => {
    // "▶ Riprendi · 2/7" went to two or three lines from 375px down and the
    // bar grew 28px or more. The label never wraps: "· 2/7" (and "· 37 min")
    // shows only when it fits beside it, the buttons keep their height.
    await leftAtSecondExercise(page)
    await open(page, phone, '#/workout/1/a', { pt: true })
    const resume = page.getByRole('button', { name: /Riprendi/ })
    const restart = page.getByRole('button', { name: 'Ricomincia' })
    await settled(resume)
    const bars = new Set<number>()
    for (const width of [430, 402, 375, 360, 320]) {
      await page.setViewportSize({ width, height: SCREEN.height })
      const label = await barLabel(resume)
      expect(label.lines, `${width}px: "Riprendi" on one line`).toBe(1)
      expect(label.whole, `${width}px: "▶ Riprendi" whole`).toBe(true)
      expect(label.extra, `${width}px: "· 2/7" beside it or gone`).not.toBe('cut')
      expect((await barLabel(restart)).whole, `${width}px: "Ricomincia" whole`).toBe(true)
      expect((await resume.boundingBox())!.height).toBe((await restart.boundingBox())!.height)
      bars.add(label.bar)
      const { min, max } = bottomRange(phone, 14)
      const gap = SCREEN.height - ((await resume.boundingBox())!.y + (await resume.boundingBox())!.height)
      expect(gap, `${width}px: "Riprendi" over the home indicator / gesture bar`).toBeGreaterThanOrEqual(min)
      expect(gap, `${width}px: "Riprendi" floating`).toBeLessThanOrEqual(max)
      // Where there's room the count is there
      if (width >= 402) {
        await expect(resume).toContainText('2/7')
        expect(label.extra).not.toBe('hidden')
      }
    }

    // A session not started yet: "▶ Inizia allenamento · 37 min", the same bar
    await page.setViewportSize(SCREEN)
    await page.goto('#/workout/1/b')
    const start = page.getByRole('button', { name: /^▶ Inizia allenamento/ })
    await settled(start)
    for (const width of [402, 360, 320]) {
      await page.setViewportSize({ width, height: SCREEN.height })
      const label = await barLabel(start)
      expect(label.lines, `${width}px: "Inizia allenamento" on one line`).toBe(1)
      expect(label.whole, `${width}px: "▶ Inizia allenamento" whole`).toBe(true)
      expect(label.extra, `${width}px: "· N min" beside it or gone`).not.toBe('cut')
      bars.add(label.bar)
    }
    expect([...bars], 'the bar keeps its height at every width, resuming or not').toHaveLength(1)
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
    const iPhone = phone.ios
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
 *   on Android, on top of the gesture bar; on iPhone 12px into the 34px inset
 *   (bottomRange)
 */
async function expectSpacing(page: Page, phone: Phone, screen: string, { topRoom, bottomRoom }: { topRoom?: number; bottomRoom?: number } = {}) {
  const iPhone = phone.ios
  const { top, low } = await edgeButtons(page, phone.top)
  expect(top.top - phone.top, `${screen}: "${top.name}" under the status bar`).toBeGreaterThanOrEqual(0)
  expect(low.gap, `${screen}: "${low.name}" over the home indicator / gesture bar`).toBeGreaterThanOrEqual(iPhone ? 12 : phone.bottom)
  if (topRoom != null) {
    expect(top.top - phone.top, `${screen}: room above "${top.name}"`).toBeLessThanOrEqual(iPhone ? 24 : topRoom + 2)
  }
  if (bottomRoom != null) {
    const { min, max } = bottomRange(phone, bottomRoom)
    expect(low.gap, `${screen}: "${low.name}" off its place`).toBeGreaterThanOrEqual(min)
    expect(low.gap, `${screen}: "${low.name}" floating`).toBeLessThanOrEqual(max)
  }
}

const openOn = open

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

    test.describe('with the warm-up of the lifts on', () => {
      test.use({ liftWarmupOff: null })

      test('a warm-up set and its rest', async ({ page }) => {
        await openOn(page, phone, '#/workout/1/b/active', { pt: true })
        await page.getByRole('button', { name: /^Inizia/ }).click()
        const done = page.getByRole('button', { name: 'Riscaldamento 1 fatto' })
        await settled(done)
        await expectSpacing(page, phone, 'warm-up set', { topRoom: 56, bottomRoom: 34 })
        // "Salta riscaldamento" stays above the bar, whatever the inset
        const skip = (await page.getByRole('button', { name: 'Salta riscaldamento' }).boundingBox())!
        expect(skip.y + skip.height, '"Salta riscaldamento" on the bar').toBeLessThanOrEqual((await done.boundingBox())!.y - 12)

        await done.click()
        const go = page.getByRole('button', { name: 'Vai subito' })
        await settled(go)
        await expectSpacing(page, phone, 'warm-up rest', { topRoom: 56, bottomRoom: 34 })
      })
    })

    test('the rest between sets of a lift: the time up top, the "Dopo" card clear of the bar', async ({ page }) => {
      await openOn(page, phone, '#/workout/1/b/active', { pt: true })
      await page.getByRole('button', { name: /^Inizia/ }).click()
      await page.getByRole('button', { name: 'Serie fatta' }).click()
      const pause = page.getByRole('button', { name: 'Pausa' })
      await settled(pause)
      await expectSpacing(page, phone, 'set rest', { topRoom: 56, bottomRoom: 34 })
      const card = (await page.getByTestId('next-card').boundingBox())!
      expect(card.y + card.height, '"Dopo" on the bar').toBeLessThanOrEqual((await pause.boundingBox())!.y - 12)
      const time = (await page.getByRole('timer').boundingBox())!
      expect(time.y + time.height, 'the time clear of the card').toBeLessThan(card.y)
    })

    test("a session's plan ends well above its bar: the hand-log card, the mark-done button", async ({ page }) => {
      // Scrolled to the end, px from the last of the page to the bar's top border
      const endRoom = () =>
        page.evaluate(() => {
          window.scrollTo(0, document.documentElement.scrollHeight)
          const last = Array.from(document.querySelectorAll('button'))
            .filter((b) => !b.closest('[data-testid="session-action-bar"]'))
            .reduce((a, b) => (b.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? b : a))
          return document.querySelector('[data-testid="session-action-bar"]')!.getBoundingClientRect().top - last.getBoundingClientRect().bottom
        })

      // The gym's session: "Fatta senza telefono?" is the last card
      await openOn(page, phone, '#/workout/1/a', { pt: true })
      await settled(page.getByTestId('manual-log-link'))
      expect(await endRoom(), 'hand-log card on the bar').toBeGreaterThanOrEqual(24)

      // A day with a guide: "Segna la sessione come completata" comes last
      await page.evaluate(() =>
        localStorage.setItem('LSDita-settings', JSON.stringify({ state: { selectedProgram: 'lead_autumn_2026' }, version: 0 })),
      )
      await page.goto('#/workout/2/monday')
      await page.reload()
      const markDone = page.getByRole('button', { name: /Segna la sessione come completata/ })
      await settled(markDone)
      expect(await endRoom(), 'mark-done button on the bar').toBeGreaterThanOrEqual(24)
    })

    test('"Registra a mano": the save bar over the home indicator, the page ending above it', async ({ page }) => {
      await openOn(page, phone, '#/workout/1/a/log', { pt: true })
      const save = page.getByRole('button', { name: '✓ Salva la sessione' })
      await settled(save)
      await expectSpacing(page, phone, 'manual log', { bottomRoom: 14 })
      // Scrolled to the end, the notes field clears the bar: the page is padded by its height
      const clearance = await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        const notes = document.querySelector('textarea')!.getBoundingClientRect()
        return document.querySelector('[data-testid="manual-log-bar"]')!.getBoundingClientRect().top - notes.bottom
      })
      expect(clearance).toBeGreaterThanOrEqual(16)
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

    test('sheets from the bottom: the falls, the pyramid poster', async ({ page }) => {
      await page.clock.install({ time: new Date('2026-12-15T10:00:00+01:00') })
      await page.addInitScript(() => {
        if (localStorage.getItem('LSDita-logbook')) return
        const climb = { id: 'c1', date: '2026-11-22', name: 'Diedro', grade: '6b', style: 'sport', ascentType: 'redpoint', location: 'Ferentillo', rating: 3 }
        localStorage.setItem('LSDita-logbook', JSON.stringify({ state: { climbs: [climb] }, version: 0 }))
      })
      await openOn(page, phone, '#/progress')
      await page.getByRole('button', { name: '+ Segna una seduta di voli' }).click()
      const save = page.getByRole('button', { name: 'Salva', exact: true })
      await expect(save).toBeVisible()
      // The sheet scrolled to its end, as a thumb would to reach "Salva"
      await save.evaluate((el) => {
        let box = el.parentElement
        while (box && box.scrollHeight <= box.clientHeight) box = box.parentElement
        if (box) box.scrollTop = box.scrollHeight
      })
      await settled(save)
      await expectSpacing(page, phone, 'falls sheet', { bottomRoom: 24 })

      await page.goto('#/logbook')
      await page.getByRole('button', { name: 'Condividi la piramide' }).click()
      const download = page.getByRole('button', { name: 'Scarica PNG' })
      await expect(download).toBeEnabled()
      await settled(download)
      await expectSpacing(page, phone, 'pyramid poster sheet', { bottomRoom: 24 })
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

/**
 * Pages that scroll: since iOS 26 the system blurs scrolling content right
 * under the status bar (the scroll edge effect), so their first button keeps
 * 28px under it or it shows soft. Screens that don't scroll (runner, test)
 * aren't blurred and sit closer.
 */
const SCROLLING_PAGES = [
  ['day plan', '#/workout/1/monday'],
  ['Riscaldamento', '#/warmup'],
  ['Test', '#/tests'],
  ['Home', ''],
  ['Timer', '#/timer'],
  ['Logbook', '#/logbook'],
  ['Progressi', '#/progress'],
  ['Impostazioni', '#/settings'],
] as const

for (const phone of PHONES.filter((p) => p.ios)) {
  test(`${phone.name}: on pages that scroll, the first button is clear of the status bar's blur`, async ({ page }) => {
    await openOn(page, phone, '')
    for (const [name, path] of SCROLLING_PAGES) {
      await page.goto(path)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(700) // entrance animations
      const { top } = await edgeButtons(page, phone.top)
      expect(top.top - phone.top, `${name}: "${top.name}" in the blur under the status bar`).toBeGreaterThanOrEqual(28)
    }
  })
}

for (const phone of PHONES) {
  test(`${phone.name}: the login ticket sits under the status bar, "Salta" clear of the home indicator`, async ({ page }) => {
    await openOn(page, phone, '#/login')
    const skip = page.getByRole('button', { name: /^Salta/ })
    await settled(skip)
    await page.waitForTimeout(1_000) // the ticket's fall
    await expectSpacing(page, phone, 'login')
    const ticket = (await page.getByTestId('ticket').boundingBox())!
    expect(ticket.y - phone.top, 'the ticket under the status bar').toBeGreaterThanOrEqual(40)
    const box = (await skip.boundingBox())!
    const gap = SCREEN.height - (box.y + box.height)
    expect(gap, '"Salta" off the bottom edge').toBeGreaterThanOrEqual(phone.ios ? 12 : phone.bottom + 12)
  })
}

for (const phone of PHONES) {
  test(`${phone.name}: the beta's admin page, scrolled to the end, keeps its last account clear of the home indicator`, async ({ page }) => {
    const users = Array.from({ length: 12 }, (_, i) =>
      betaUser({ id: `6c1f9c1e-0000-4000-8000-${String(i + 10).padStart(12, '0')}`, email: `amico${i}@beta.it` })
    )
    await mockProject(page, { admin: true, users: [betaUser({ id: USER.id, email: USER.email }), ...users] })
    await seedSession(page)
    await openOn(page, phone, '#/admin')
    await expect(page.getByTestId('beta-user')).toHaveCount(13)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(400)
    const last = page.getByTestId('beta-user').last()
    const box = (await last.boundingBox())!
    // The card's own border and shadow sit just outside its content
    const gap = SCREEN.height - (box.y + box.height)
    expect(gap, 'the last account off the bottom edge').toBeGreaterThanOrEqual(phone.ios ? 24 : phone.bottom + 24)
    await expectSpacing(page, phone, 'admin')
  })
}

