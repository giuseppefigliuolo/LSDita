import { create } from 'zustand'
import type { ProgramId, TrainingProgram } from '../types'

export type BuiltInProgramId = Exclude<ProgramId, 'custom'>

/**
 * Each built-in program is a chunk of its own (Lead Ott–Dic alone is 340 KB
 * of JSON): only the one in use is downloaded and parsed. The service worker
 * precaches every chunk, so switching program works offline too. Only this
 * file may import the program JSONs (a unit test checks it).
 */
const loaders: Record<BuiltInProgramId, () => Promise<{ default: unknown }>> = {
  home: () => import('../data/training-program.json'),
  travel: () => import('../data/training-program-travel.json'),
  hypertrophy: () => import('../data/training-program-hypertrophy.json'),
  girl_workout: () => import('../data/training-program-girlfriend.json'),
  lead_autumn_2026: () => import('../data/training-program-lead-autumn-2026.json'),
  margherita: () => import('../data/training-program-margherita.json'),
  chiurazzi_ottobre: () => import('../data/training-program-chiurazzi-ottobre.json'),
  salvatore_ipertrofia: () => import('../data/training-program-salvatore-ipertrofia.json'),
}

export const BUILT_IN_PROGRAM_IDS = Object.keys(loaders) as BuiltInProgramId[]

export function isBuiltInProgram(id: string): id is BuiltInProgramId {
  return Object.hasOwn(loaders, id)
}

interface ProgramDataStore {
  /** Built-in programs loaded so far */
  programs: Partial<Record<BuiltInProgramId, TrainingProgram>>
  /** Programs whose chunk failed to load last time it was asked for */
  failed: Partial<Record<BuiltInProgramId, true>>
}

/** Not persisted: the chunks themselves are cached by the browser and the service worker */
export const useProgramDataStore = create<ProgramDataStore>(() => ({ programs: {}, failed: {} }))

const inFlight = new Map<BuiltInProgramId, Promise<TrainingProgram>>()

/** The program, if its chunk is loaded */
export function loadedProgram(id: BuiltInProgramId): TrainingProgram | undefined {
  return useProgramDataStore.getState().programs[id]
}

/** Loads a built-in program's chunk once; calls while it's on its way share the same promise. */
export function loadProgram(id: BuiltInProgramId): Promise<TrainingProgram> {
  const program = loadedProgram(id)
  if (program) return Promise.resolve(program)
  const pending = inFlight.get(id)
  if (pending) return pending

  if (useProgramDataStore.getState().failed[id]) {
    useProgramDataStore.setState((s) => {
      const failed = { ...s.failed }
      delete failed[id]
      return { failed }
    })
  }
  const request = loaders[id]().then(
    (module) => {
      const loaded = module.default as TrainingProgram
      inFlight.delete(id)
      useProgramDataStore.setState((s) => ({ programs: { ...s.programs, [id]: loaded } }))
      return loaded
    },
    (error: unknown) => {
      inFlight.delete(id)
      useProgramDataStore.setState((s) => ({ failed: { ...s.failed, [id]: true } }))
      throw error
    },
  )
  inFlight.set(id, request)
  return request
}
