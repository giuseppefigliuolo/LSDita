import { useMemo } from 'react'
import { useSetLogStore } from '../store/useSetLogStore'
import { useLiftWarmupStore } from '../store/useLiftWarmupStore'
import { getTrackHistory, suggestSet } from '../utils/setLog'
import type { LiftsAsDone } from '../utils/sessionDuration'

/**
 * The lifts as you do them, for a session's estimate: each starts from the
 * kilos of last time (else the card's), with its warm-up as you left it
 * (turned off, or changed by hand)
 */
export function useLiftsAsDone(): LiftsAsDone {
  const entries = useSetLogStore((s) => s.entries)
  const warmupOff = useLiftWarmupStore((s) => s.off)
  const saved = useLiftWarmupStore((s) => s.saved)
  return useMemo(
    () => ({
      workKg: (exercise) => {
        if (!exercise.track) return undefined
        const last = getTrackHistory(entries, exercise.track)[0]
        return last ? suggestSet(exercise, 1, undefined, last).kg : undefined
      },
      warmupOff,
      saved,
    }),
    [entries, warmupOff, saved],
  )
}
