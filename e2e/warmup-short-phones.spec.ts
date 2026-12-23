import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { expect, PT_SETTINGS, seedStorage, test } from './fixtures'

/**
 * A warm-up set on the short phones: 375×667 (iPhone SE 2nd/3rd gen, 8) and
 * 320×568 (SE 1st gen). Under the kilos come "Poi: 80 kg × 6", the ±kg step,
 * "Dischi" on a barbell lift, then "Salta riscaldamento" and the bar with
 * "Fatto": each one whole, none lying on another, none inside the bar.
 * e2e/ios-safe-area.spec.ts checks this screen at 402×874 only, and the
 * 320×568 case of e2e/lift-warmup.spec.ts checks "Salta riscaldamento"
 * against "Fatto" alone: "Poi:" under "Salta riscaldamento" and "Dischi" in
 * the bar went through both (collaudo of 2026-12-21).
 */

// The app's own default: every warm-up on
test.use({ liftWarmupOff: null })

const LEAD = JSON.parse(readFileSync(new URL('../src/data/training-program-lead-autumn-2026.json', import.meta.url), 'utf8'))
const RAISES = 'lead_autumn_2026-alzate-laterali-con-manubri'

const PHONES = [
  { width: 375, height: 667 },
  { width: 320, height: 568 },
]

type Box = { x: number; y: number; width: number; height: number }

/** Waits until none of the boxes moves any more: three reads in a row the same */
async function settledBoxes(targets: Locator[]): Promise<Box[]> {
  let boxes: Box[] = []
  const reads: string[] = []
  await expect
    .poll(
      async () => {
        const read = await Promise.all(targets.map((t) => t.boundingBox()))
        if (read.some((b) => b == null)) return false
        boxes = read as Box[]
        reads.push(JSON.stringify(boxes.map((b) => [b.x, b.y, b.width, b.height].map(Math.round))))
        const last = reads.slice(-3)
        return last.length === 3 && last.every((r) => r === last[0])
      },
      { intervals: [120] },
    )
    .toBe(true)
  return boxes
}

const overlap = (a: Box, b: Box) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.5 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.5

const span = (b: Box) => `y ${Math.round(b.y)}–${Math.round(b.y + b.height)}`

/**
 * Every item of the warm-up set whole on screen: inside the width, above the
 * bar (the region of "Fatto" up to the content), and clear of each other.
 * All that's wrong is listed at once.
 */
async function expectWhole(page: Page, items: Record<string, Locator>) {
  const done = page.getByRole('button', { name: 'Riscaldamento 1 fatto' })
  const skip = page.getByRole('button', { name: 'Salta riscaldamento' })
  for (const item of Object.values(items)) await expect(item).toBeVisible()
  const names = Object.keys(items)
  const boxes = await settledBoxes([...Object.values(items), done])
  // The bar: the outermost box holding "Fatto" that doesn't hold the content too
  const barTop = await page.evaluate(
    ([fatto, salta]) => {
      let bar: Element = fatto!
      while (bar.parentElement && !bar.parentElement.contains(salta!)) bar = bar.parentElement
      return bar.getBoundingClientRect().top
    },
    [await done.elementHandle(), await skip.elementHandle()],
  )
  const width = page.viewportSize()!.width

  const wrong: string[] = []
  names.forEach((name, i) => {
    const box = boxes[i]
    if (box.x < 0 || box.x + box.width > width) wrong.push(`"${name}" out of the screen's width`)
    if (box.y + box.height > barTop) wrong.push(`"${name}" (${span(box)}) in the bar (from y ${Math.round(barTop)})`)
    for (let j = i + 1; j < names.length; j++) {
      if (overlap(box, boxes[j])) wrong.push(`"${name}" (${span(box)}) on "${names[j]}" (${span(boxes[j])})`)
    }
  })
  expect(wrong).toEqual([])
}

for (const phone of PHONES) {
  test.describe(`on a ${phone.width}×${phone.height} phone`, () => {
    test.use({ viewport: phone })

    test('bench press, warm-up 1 of 3: "Poi:", the step, "Dischi" and "Salta riscaldamento" each whole, above the bar', async ({ page }) => {
      await page.clock.install({ time: new Date('2026-12-21T18:00:00') })
      await seedStorage(page, PT_SETTINGS)
      await page.goto('#/workout/1/b/active')
      await page.getByRole('button', { name: /^Inizia/ }).click()

      await expect(page.getByTestId('set-bar-label')).toHaveText('Riscaldamento 1 di 3')
      await expect(page.getByTestId('warmup-then')).toHaveText('Poi: 80 kg × 6')
      await expectWhole(page, {
        'Poi:': page.getByTestId('warmup-then'),
        '±kg': page.getByTestId('kg-step'),
        Dischi: page.getByRole('button', { name: 'Dischi' }),
        'Salta riscaldamento': page.getByRole('button', { name: 'Salta riscaldamento' }),
      })
    })

    test('lateral raises at 6 kg, their warm-up: "Poi:", the ±2 kg step and "Salta riscaldamento" each whole, above the bar', async ({ page }) => {
      await page.clock.install({ time: new Date('2026-12-21T18:00:00') })
      const day = LEAD.weeks[0].days.find((d: { dayOfWeek: string }) => d.dayOfWeek === 'casa-a')
      const raises = day.exercises.find((e: { track?: string }) => e.track === RAISES)
      await seedStorage(
        page,
        { selectedProgram: 'lead_autumn_2026', dayOverrides: { 'lead_autumn_2026:1:casa-a': { ...day, exercises: [raises] } } },
        {
          'LSDita-set-log': {
            state: {
              entries: [
                {
                  id: `${RAISES}:1`,
                  track: RAISES,
                  exerciseName: 'Alzate laterali con manubri',
                  programId: 'lead_autumn_2026',
                  weekNumber: 1,
                  date: '2026-12-14',
                  runId: '1',
                  sets: [{ kg: 6, reps: 12 }, { kg: 6, reps: 12 }, { kg: 6, reps: 12 }],
                },
              ],
            },
            version: 0,
          },
        },
      )
      await page.goto('#/workout/1/casa-a/active')
      await page.getByRole('button', { name: /^Inizia/ }).click()

      await expect(page.getByTestId('set-bar-label')).toHaveText('Riscaldamento 1 di 1')
      await expect(page.getByTestId('warmup-then')).toHaveText('Poi: 6 kg × 12')
      await expect(page.getByTestId('kg-step')).toHaveText('±2 kg')
      await expectWhole(page, {
        'Poi:': page.getByTestId('warmup-then'),
        '±2 kg': page.getByTestId('kg-step'),
        'Salta riscaldamento': page.getByRole('button', { name: 'Salta riscaldamento' }),
      })
    })
  })
}
