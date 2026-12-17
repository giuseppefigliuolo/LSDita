import { useMemo } from 'react'
import type { Exercise } from '../../types'
import { useWorkoutStore } from '../../store/useWorkoutStore'
import { findLastTime } from '../../utils/lastTime'

/**
 * "L'ultima volta": how the exercise went the last time it was done to the
 * end (when, load, sets, the session's feeling). Nothing without history.
 */
export default function LastTimeLine({ exercise }: { exercise: Pick<Exercise, 'id' | 'name'> }) {
  const workouts = useWorkoutStore((s) => s.completedWorkouts)
  const notes = useWorkoutStore((s) => s.notes)
  const last = useMemo(() => findLastTime(workouts, notes, exercise), [workouts, notes, exercise])
  if (!last) return null

  const facts = [last.when, last.load, last.sets, last.feeling && `${last.feeling.emoji} ${last.feeling.label}`].filter(
    (f): f is string => Boolean(f),
  )

  return (
    // Drawn like the load tag above it: the label on the top edge, the facts in one row (wrapping on narrow screens)
    <div
      data-testid="last-time"
      className="relative mt-3 inline-flex max-w-full rounded-[18px] border-2 border-line bg-surface px-3 pt-3.5 pb-1.5 shadow-[3px_3px_0_var(--color-shadow)]"
    >
      <span className="sr-only">L&apos;ultima volta: {facts.join(', ')}</span>
      <span
        aria-hidden="true"
        className="absolute -top-3 left-3 whitespace-nowrap rounded-full border-2 border-line bg-plum px-2 py-1 font-mono text-[10px] font-bold uppercase leading-none tracking-[0.14em] text-cream"
      >
        L&apos;ultima volta
      </span>
      <p aria-hidden="true" className="flex flex-wrap gap-x-1.5 font-mono text-[11px] font-bold leading-snug">
        {facts.map((fact, i) => (
          <span key={fact} className="whitespace-nowrap">
            {fact}
            {i < facts.length - 1 && <span className="ml-1.5 text-ink-muted">·</span>}
          </span>
        ))}
      </p>
    </div>
  )
}
