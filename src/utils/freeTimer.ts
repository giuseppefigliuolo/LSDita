/**
 * The free repeaters timer (/timer): an optional "Preparati…" countdown, then
 * `reps` work phases with a rest between each, then done. Pure, so the page
 * only wires it to the shared timer, beeps and wake lock.
 */
import type { TimerConfig } from '../types'

export type FreeTimerPhase = 'idle' | 'countdown' | 'work' | 'rest' | 'done'

export type FreeTimerConfig = TimerConfig

/** What the editors allow: 1-20 reps, 1-60 seconds of work and of rest */
export const TIMER_LIMITS = {
  reps: { min: 1, max: 20 },
  workTime: { min: 1, max: 60 },
  restTime: { min: 1, max: 60 },
} as const

/** What runs next: a phase of `duration` seconds on rep `rep`, or the end */
export type FreeTimerStep =
  | { phase: 'countdown' | 'work' | 'rest'; rep: number; duration: number }
  | { phase: 'done'; rep: number }

/** Work plus the rests between reps, without the countdown */
export function freeTimerTotal({ reps, workTime, restTime }: FreeTimerConfig): number {
  return reps * workTime + (reps - 1) * restTime
}

/** First step after Start: the countdown when the user set one, else the first rep */
export function firstStep(config: FreeTimerConfig, countdownSeconds: number): FreeTimerStep {
  if (countdownSeconds > 0) return { phase: 'countdown', rep: 0, duration: countdownSeconds }
  return { phase: 'work', rep: 1, duration: config.workTime }
}

/** The step after `ended` finished on rep `rep` */
export function nextStep(ended: FreeTimerPhase, rep: number, config: FreeTimerConfig): FreeTimerStep {
  switch (ended) {
    case 'countdown':
      return { phase: 'work', rep: 1, duration: config.workTime }
    case 'work':
      return rep >= config.reps
        ? { phase: 'done', rep }
        : { phase: 'rest', rep, duration: config.restTime }
    case 'rest':
      return { phase: 'work', rep: rep + 1, duration: config.workTime }
    default:
      return { phase: 'done', rep }
  }
}

/** Whole seconds on screen: the full length at the start, 1 during the last second */
export function displaySeconds(remaining: number): number {
  return Math.max(0, Math.ceil(remaining - 1e-6))
}

/** Short beep as the last 3 seconds of work tick in, once per second */
export function isWorkTick(phase: FreeTimerPhase, previous: number, current: number): boolean {
  return phase === 'work' && current !== previous && current >= 1 && current <= 3
}

export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

/** A saved preset's name: reps × work / rest, "6×10/50" */
export function presetName({ reps, workTime, restTime }: FreeTimerConfig): string {
  return `${reps}×${workTime}/${restTime}`
}
