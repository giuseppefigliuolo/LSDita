/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { COLOR } from './tokens'

// Read from disk: Vitest empties CSS imports, even with ?raw
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
const theme = css.slice(css.indexOf('@theme'), css.indexOf('/* Fonts */'))

/** App sources (not tests), keyed by path relative to src/ */
const sources = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  ).map(([path, text]) => [path.replace(/^\.\.\//, ''), text]),
)

/** Hex colours allowed in components, with the reason */
const ALLOWED_HEX: Record<string, string[]> = {
  // Sunburst: the mask reads luminance, not a palette colour
  'components/ui/Sunburst.tsx': ['#000'],
  // The status bar per theme: <meta name="theme-color">, as the script in index.html sets it before CSS loads
  'utils/theme.ts': ['#101018', '#1a0d20'],
}

/** A block's `--color-*: #hex` declarations */
function tokens(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]))
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** The night theme's values: the :root block over the day ones, then the text block */
const nightStart = css.indexOf(':root[data-theme="dark"] {')
const day = tokens(theme)
const nightRoot = css.slice(nightStart, css.indexOf('}', nightStart))
const textStart = css.indexOf('/* Text: cream')
const nightText = css.slice(textStart, css.indexOf('}', textStart))
const fillStart = css.indexOf('/* …and dark on the bright fills')
const nightFill = css.slice(fillStart, css.indexOf('}', fillStart))
const night = { ...day, ...tokens(nightRoot), ...tokens(nightText) }
const onFill = { ...night, ...tokens(nightFill) }

describe('palette', () => {
  it('defines every COLOR token in the @theme block', () => {
    for (const value of Object.values(COLOR)) {
      const name = value.slice('var('.length, -1)
      expect(theme, name).toContain(`${name}:`)
    }
  })

  it('keeps hex colours out of components', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(40)
    const offenders = Object.entries(sources).flatMap(([rel, text]) => {
      const hexes = text.match(/#[0-9a-f]{3,8}\b/gi) ?? []
      return hexes.filter((hex) => !ALLOWED_HEX[rel]?.includes(hex)).map((hex) => `${rel}: ${hex}`)
    })
    expect(offenders).toEqual([])
  })

  describe('night theme', () => {
    const atLeast = (fg: string, bg: string, min: number, t = night) =>
      expect(contrast(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(min)

    it('keeps text readable on the page and the surfaces', () => {
      for (const bg of ['page', 'surface', 'surface-raised']) {
        atLeast('ink', bg, 11)
        atLeast('ink-soft', bg, 7)
        atLeast('ink-muted', bg, 4.5)
        atLeast('brown', bg, 4.5)
        for (const accent of ['mustard', 'mustard-ink', 'poster-red-ink', 'teal-ink', 'green-ink', 'violet', 'danger'])
          atLeast(accent, bg, 4.5)
      }
    })

    it('puts dark text on the bright fills', () => {
      for (const fill of ['mustard', 'poster-red', 'pastel-mint', 'pastel-peach', 'pastel-sage', 'pastel-butter', 'pastel-lavender', 'pastel-coral', 'teal', 'green'])
        atLeast('on-fill', fill, 4.5)
      for (const fill of ['mustard', 'poster-red', 'teal', 'violet', 'danger', 'teal-ink', 'poster-red-ink', 'green-ink'])
        atLeast('on-accent', fill, 4.5)
      for (const fill of ['pastel-mint', 'pastel-peach', 'pastel-sage', 'pastel-butter', 'pastel-lavender', 'pastel-coral', 'mustard']) {
        for (const text of ['ink', 'ink-soft', 'ink-muted', 'brown', 'mustard-ink', 'poster-red-ink', 'teal-ink', 'green-ink'])
          atLeast(text, fill, 4.5, onFill)
      }
    })

    it('draws borders soft but visible, and never pure white', () => {
      atLeast('line', 'page', 2.3)
      atLeast('line', 'surface', 2.1)
      expect(contrast(night.line, night.page)).toBeLessThan(3)
      expect(nightRoot + nightText + nightFill).not.toMatch(/#fff(fff)?\b/i)
      // The day's white highlight becomes a faint cream
      expect(nightRoot).toMatch(/--color-gloss:\s*color-mix\(in srgb, #F4E7C5/)
    })

    it('fixes yellow as text in the day theme', () => {
      atLeast('mustard-ink', 'paper', 6, day)
      atLeast('mustard-ink', 'cream', 5.4, day)
    })
  })
})
