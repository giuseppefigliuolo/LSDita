import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The bottom inset is spent differently on Android (a gesture bar to keep
 * clear: design + the whole inset) and in the iPhone app (a thin home
 * indicator: 12px into the 34px inset). Writing env(safe-area-inset-bottom)
 * by hand gets one of them wrong: "design + inset" left iPhone buttons 68px
 * up, "inset − 12px" put Android buttons on the gesture bar. Bottom spacing
 * goes through pb-safe-[…] / bottom-safe-[…] (and --nav-bottom), which do
 * both; see --inset-add in src/index.css. e2e/ios-safe-area.spec.ts checks
 * the result on screen, on both.
 */
const SRC = join(__dirname, '..')

function componentFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return componentFiles(path)
    return /\.tsx?$/.test(name) && !name.endsWith('.test.ts') ? [path] : []
  })
}

describe('bottom safe area', () => {
  it('no bottom spacing reads the inset by hand: pb-safe-[…] / bottom-safe-[…] instead', () => {
    const offenders = componentFiles(SRC).flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .map((line, i) => ({ line: line.trim(), at: `${path.slice(SRC.length + 1)}:${i + 1}` }))
        .filter(({ line }) => /(^|[\s"'`:])(pb|bottom|mb)-\[[^\]]*safe-area-inset-bottom/.test(line))
        .map(({ at, line }) => `${at}  ${line}`),
    )
    expect(offenders).toEqual([])
  })
})
