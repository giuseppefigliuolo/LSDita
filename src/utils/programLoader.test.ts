/// <reference types="node" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BUILT_IN_PROGRAM_IDS, isBuiltInProgram, loadedProgram, loadProgram, useProgramDataStore } from './programLoader'
import { programOptions } from './getProgram'

/** App sources (not tests), keyed by path relative to src/ */
const sources = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  ).map(([path, text]) => [path.replace(/^\/src\//, ''), text]),
)

describe('programLoader', () => {
  beforeEach(() => {
    useProgramDataStore.setState({ programs: {}, failed: {} })
  })

  it('has a loader for every program offered in Impostazioni', () => {
    expect(BUILT_IN_PROGRAM_IDS.sort()).toEqual(programOptions.map((o) => o.id).sort())
  })

  it('loads each built-in program from its own file', async () => {
    for (const id of BUILT_IN_PROGRAM_IDS) {
      const program = await loadProgram(id)
      expect(program.id).toBe(id)
      expect(program.weeks.length).toBeGreaterThan(0)
      expect(loadedProgram(id)).toBe(program)
    }
  })

  it('knows nothing until a program is asked for', () => {
    expect(loadedProgram('travel')).toBeUndefined()
  })

  it('loads a program once: calls on its way share the request, later ones get it at once', async () => {
    const first = loadProgram('travel')
    expect(loadProgram('travel')).toBe(first)
    const program = await first
    await expect(loadProgram('travel')).resolves.toBe(program)
  })

  it('tells built-in ids from the rest', () => {
    expect(isBuiltInProgram('lead_autumn_2026')).toBe(true)
    expect(isBuiltInProgram('custom')).toBe(false)
    expect(isBuiltInProgram('toString')).toBe(false)
  })

  it('keeps the program JSONs out of the main bundle: only the loader imports them, and only on demand', () => {
    const importers = Object.entries(sources)
      .filter(([, text]) => /training-program[\w-]*\.json/.test(text))
      .map(([rel]) => rel)
    expect(importers).toEqual(['utils/programLoader.ts'])
    const loader = sources['utils/programLoader.ts']
    expect(loader).not.toMatch(/^import .*\.json/m)
    expect(loader.match(/import\('\.\.\/data\/training-program[\w-]*\.json'\)/g)).toHaveLength(BUILT_IN_PROGRAM_IDS.length)
  })
})

describe('programLoader when a chunk fails (offline before it was ever cached)', () => {
  afterEach(() => {
    vi.doUnmock('../data/training-program-travel.json')
    vi.resetModules()
  })

  it('marks it failed, and a new try clears the mark and can succeed', async () => {
    vi.resetModules()
    vi.doMock('../data/training-program-travel.json', () => {
      throw new Error('offline')
    })
    const loader = await import('./programLoader')
    await expect(loader.loadProgram('travel')).rejects.toThrow()
    expect(loader.useProgramDataStore.getState().failed.travel).toBe(true)
    expect(loader.loadedProgram('travel')).toBeUndefined()

    // Back online: the next call tries again
    vi.doUnmock('../data/training-program-travel.json')
    const retry = loader.loadProgram('travel')
    expect(loader.useProgramDataStore.getState().failed.travel).toBeUndefined()
    await expect(retry).resolves.toMatchObject({ id: 'travel' })
    expect(loader.loadedProgram('travel')?.id).toBe('travel')
  })
})
