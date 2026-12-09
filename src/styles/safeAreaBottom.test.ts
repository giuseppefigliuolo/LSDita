import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * On iPhone the home indicator reaches the page as a 34px
 * env(safe-area-inset-bottom). Adding the whole inset to a bottom padding
 * designed for Android (`calc(34px + env(...))`) left buttons and bars 68px
 * off the edge. A bottom spacing takes the larger of the two instead:
 * `max(34px, calc(env(safe-area-inset-bottom, 0px) - 12px))`: the content sits just over
 * the home indicator, as the bottom nav does (--nav-bottom in index.css).
 * e2e/ios-safe-area.spec.ts checks the result on screen.
 */
const SRC = join(__dirname, '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(tsx?|css)$/.test(name) && !name.endsWith('.test.ts') ? [path] : []
  })
}

describe('bottom safe area', () => {
  it('no spacing adds the whole home-indicator inset on top of its own', () => {
    const offenders = sourceFiles(SRC).flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .map((line, i) => ({ line: line.trim(), at: `${path.slice(SRC.length + 1)}:${i + 1}` }))
        .filter(({ line }) => {
          const compact = line.replace(/\s/g, '')
          return (
            /calc\([\d.]+(px|rem)\+env\(safe-area-inset-bottom/.test(compact) ||
            /calc\(env\(safe-area-inset-bottom(,0px)?\)\+[\d.]+(px|rem)\)/.test(compact.replace(/max\([^,]+,calc\(env\(safe-area-inset-bottom(,0px)?\)[+-][\d.]+(px|rem)\)\)/g, ''))
          )
        })
        .map(({ at, line }) => `${at}  ${line}`),
    )
    expect(offenders).toEqual([])
  })
})
