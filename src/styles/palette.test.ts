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
const ALLOWED_HEX: Record<string, string> = {
  // Sunburst: the mask reads luminance, not a palette colour
  'components/ui/Sunburst.tsx': '#000',
}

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
      return hexes.filter((hex) => ALLOWED_HEX[rel] !== hex).map((hex) => `${rel}: ${hex}`)
    })
    expect(offenders).toEqual([])
  })
})
