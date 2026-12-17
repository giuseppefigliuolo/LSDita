interface SetProgressDotsProps {
  total: number
  current: number
  /** complete: the current set is done too (rest between sets) */
  activeState: 'active' | 'complete'
  /**
   * Warm-up sets before set 1, drawn as smaller dots ahead of the numbered
   * ones. `current` (1-based) is the one under way, or the one coming after
   * a rest when `resting`: past the last one (`total` + 1) in the rest before
   * set 1. While they're there, no real set is under way.
   */
  warmup?: { total: number; current: number; resting?: boolean }
}

/** Numbered circles: current in mustard, done in plum, upcoming on paper. */
export default function SetProgressDots({ total, current, activeState, warmup }: SetProgressDotsProps) {
  // Up to 10 sets stay on one line on a 375px phone, and on a 320px one with smaller dots
  const compact = total > 7
  // At 320 seven dots already need the compact size; with warm-up dots ahead, five
  const narrowCompact = total > 6 || (warmup != null && total > 4)

  return (
    <div>
      <p className="sr-only">
        {warmup
          ? warmup.current > warmup.total
            ? `Riscaldamento fatto, poi ${total} serie`
            : `Riscaldamento ${warmup.current} di ${warmup.total}, poi ${total} serie`
          : `Serie ${current} di ${total}`}
      </p>
      <ol
        aria-hidden="true"
        className={`flex flex-wrap items-center justify-center ${
          compact ? 'gap-1.5 narrow:gap-1' : narrowCompact ? 'gap-2.5 narrow:gap-1.5' : 'gap-2.5'
        }`}
      >
        {warmup && (
          <li className="flex items-center gap-1.5 pr-1" data-testid="warmup-dots">
            {Array.from({ length: warmup.total }, (_, i) => {
              const isDone = i < warmup.current - 1
              const isCurrent = i === warmup.current - 1 && !warmup.resting
              return (
                <span
                  key={i}
                  className={`block rounded-full border-2 border-line ${
                    compact || narrowCompact ? 'size-4 narrow:size-3.5' : 'size-5'
                  } ${
                    isDone
                      ? 'bg-plum'
                      : isCurrent
                        ? 'bg-mustard shadow-[2px_2px_0_var(--color-shadow)]'
                        : 'border-dashed bg-surface'
                  }`}
                />
              )
            })}
          </li>
        )}
        {Array.from({ length: total }, (_, i) => {
          const isCurrent = !warmup && i === current - 1 && activeState === 'active'
          const isDone = !warmup && (i < current - 1 || (i === current - 1 && activeState === 'complete'))

          return (
            <li
              key={i}
              className={`flex items-center justify-center rounded-full border-2 border-line font-poster leading-none ${
                compact
                  ? 'size-7 text-sm narrow:size-6 narrow:text-xs'
                  : narrowCompact
                    ? 'size-9 text-base narrow:size-7 narrow:text-sm'
                    : 'size-9 text-base'
              } ${
                isDone
                  ? 'bg-plum text-cream'
                  : isCurrent
                    ? 'bg-mustard text-ink shadow-[2px_2px_0_var(--color-shadow)]'
                    : 'bg-surface text-ink'
              }`}
            >
              {i + 1}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
