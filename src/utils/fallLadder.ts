import type { BenchmarkConfig, FallSession } from '../types'
import type { BenchmarkResults } from '../store/useBenchmarkStore'
import { getResult } from './benchmarks'

/**
 * "La scala del volo", the program's fall-fear protocol: falls in small,
 * regular, growing doses, always on overhanging rock, 3–5 at the start of
 * the lead session. Easiest rung first.
 */
export const FALL_LEVELS = [
  { level: 1, title: 'Rinvio alla vita', detail: 'Rinvio all’altezza della vita, lasci.' },
  { level: 2, title: 'Rinvio alle ginocchia', detail: 'Rinvio all’altezza delle ginocchia.' },
  { level: 3, title: 'Rinvio ai piedi', detail: 'Rinvio all’altezza dei piedi.' },
  { level: 4, title: 'Piedi sopra il rinvio', detail: 'Piedi mezzo metro sopra il rinvio.' },
  { level: 5, title: 'Un movimento sopra', detail: 'Un movimento intero sopra il rinvio, circa un metro.' },
  {
    level: 6,
    title: 'Volo a sorpresa',
    detail: 'Durante una via facile chi ti fa sicura dice «vola!» quando vuole, e tu lasci subito.',
  },
  { level: 7, title: 'Volo vero', detail: 'Provi davvero un passo al limite sopra il rinvio, e se cadi cadi.' },
] as const

export const TOP_LEVEL = FALL_LEVELS.length
/** Falls to take at the day's level */
export const FALLS_PER_LEVEL = 2
/** Anxiety up to this is calm: two calm sessions in a row at a level and you go up */
export const CALM_ANXIETY = 3
/** Anxiety over this is a bad fall: one level down next time */
export const BAD_ANXIETY = 7
/** The program's test that records the ladder ("3 · ansia 5") */
export const FALL_TEST_ID = 'fall_ladder'

export function fallLevel(level: number) {
  return FALL_LEVELS[Math.min(TOP_LEVEL, Math.max(1, Math.round(level))) - 1]
}

export type AnxietyBand = 'calm' | 'mid' | 'bad'

export function anxietyBand(anxiety: number): AnxietyBand {
  if (anxiety <= CALM_ANXIETY) return 'calm'
  return anxiety > BAD_ANXIETY ? 'bad' : 'mid'
}

/**
 * Why the ladder says this level:
 * - start: nothing logged and no test, first rung
 * - test: nothing logged, from the test result
 * - up: two calm sessions in a row at the level below
 * - top: two calm sessions in a row at the last rung: stay there
 * - one_more: one calm session at this level, one more and up
 * - stay: anxiety over 3 last time
 * - down: a bad fall (anxiety over 7) last time
 */
export type FallReason = 'start' | 'test' | 'up' | 'top' | 'one_more' | 'stay' | 'down'

export interface FallAdvice {
  level: number
  reason: FallReason
  /** The session the advice comes from (the latest one before the day) */
  last?: FallSession
}

/** Sessions oldest first */
export function sortSessions(sessions: FallSession[]): FallSession[] {
  return [...sessions].sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * The level to fall at next, by the program's rules: two falls per level;
 * up a level after two sessions in a row with anxiety at most 3; a bad fall
 * (anxiety over 7) sends you one level down the next time.
 *
 * `before` (YYYY-MM-DD) leaves out the sessions on that day and later: the
 * advice for a session being logged or corrected, not the one after it.
 * `testLevel` is where a ladder with no sessions starts (the test's level).
 */
export function nextFallLevel(
  sessions: FallSession[],
  { before, testLevel = null }: { before?: string; testLevel?: number | null } = {},
): FallAdvice {
  const past = sortSessions(sessions).filter((s) => before == null || s.date < before)
  const last = past[past.length - 1]
  if (!last) {
    return testLevel != null ? { level: fallLevel(testLevel).level, reason: 'test' } : { level: 1, reason: 'start' }
  }
  const level = fallLevel(last.level).level
  if (last.anxiety > BAD_ANXIETY) return { level: Math.max(1, level - 1), reason: 'down', last }
  if (last.anxiety > CALM_ANXIETY) return { level, reason: 'stay', last }
  const prev = past[past.length - 2]
  const calmTwice = prev != null && fallLevel(prev.level).level === level && prev.anxiety <= CALM_ANXIETY
  if (!calmTwice) return { level, reason: 'one_more', last }
  return level >= TOP_LEVEL ? { level, reason: 'top', last } : { level: level + 1, reason: 'up', last }
}

/** One line on why the level is this one */
export function describeAdvice(advice: FallAdvice): string {
  switch (advice.reason) {
    case 'start':
      return 'Si parte dal primo gradino.'
    case 'test':
      return 'Si parte dal livello del test.'
    case 'up':
      return `Due sedute di fila con ansia fino a ${CALM_ANXIETY}: si sale di un livello.`
    case 'top':
      return `Ultimo gradino con ansia fino a ${CALM_ANXIETY} due volte di fila: la scala è tua, continua a volare così.`
    case 'one_more':
      return `Ansia fino a ${CALM_ANXIETY}: ancora una seduta così e sali.`
    case 'stay':
      return `L’ultima volta ansia sopra ${CALM_ANXIETY}: resta qui finché scende.`
    case 'down':
      return advice.last && fallLevel(advice.last.level).level === 1
        ? `L’ultima volta ansia sopra ${BAD_ANXIETY}: resta al primo gradino.`
        : `L’ultima volta ansia sopra ${BAD_ANXIETY}: un livello indietro.`
  }
}

/** The ladder's level in a test result as typed ("3 · ansia 5", "livello 4"); null when there is none */
export function parseFallTest(value: string | undefined): number | null {
  const m = /^\s*(?:liv(?:ello)?\.?\s*)?([1-7])(?!\d)/i.exec(value ?? '')
  return m ? Number(m[1]) : null
}

/** A session as the test wants it: "3 · ansia 5" */
export function formatFallTest(session: Pick<FallSession, 'level' | 'anxiety'>): string {
  return `${session.level} · ansia ${session.anxiety}`
}

/** The level of the latest test phase that has one, for a ladder with no sessions yet */
export function testFallLevel(
  config: BenchmarkConfig | undefined,
  results: BenchmarkResults,
  programId: string,
): number | null {
  if (!config?.tests.some((t) => t.id === FALL_TEST_ID)) return null
  for (let i = config.phases.length - 1; i >= 0; i--) {
    const level = parseFallTest(getResult(config, results, programId, config.phases[i].id, FALL_TEST_ID))
    if (level != null) return level
  }
  return null
}

/** The test phase done in `weekNumber`, when the program has the ladder's test */
export function fallTestPhase(config: BenchmarkConfig | undefined, weekNumber: number) {
  if (!config?.tests.some((t) => t.id === FALL_TEST_ID)) return null
  return config.phases.find((p) => p.weekNumber === weekNumber) ?? null
}

/** "Livello 3 · 2 voli" (the anxiety goes in its coloured chip) */
export function formatFallSession(s: Pick<FallSession, 'level' | 'falls'>): string {
  return `Livello ${s.level} · ${s.falls} ${s.falls === 1 ? 'volo' : 'voli'}`
}

/** Highest level ever fallen at, 0 with no sessions */
export function bestFallLevel(sessions: FallSession[]): number {
  return sessions.reduce((best, s) => Math.max(best, s.level), 0)
}
