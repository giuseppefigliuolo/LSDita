interface SetBarProps {
  total: number
  /** The set under way (1-based) */
  current: number
  /**
   * Warm-up sets before set 1, drawn as short segments ahead of the real
   * ones; `current` (1-based) is the one under way. While they're there, no
   * real set is under way.
   */
  warmup?: { total: number; current: number }
  /** The mono label under the bar, in the state's colour: "Serie 3 di 3", "Riscaldamento 1 di 2" */
  label: string
}

/**
 * The sets as a row of rounded segments, ~70% of the screen wide: done in
 * ink, the current one filled with the state's colour and ringed, the ones
 * to come outlined. Warm-up sets are short segments ahead of the others.
 * Under it, its label.
 */
export default function SetBar({ total, current, warmup, label }: SetBarProps) {
  const segments = [
    ...Array.from({ length: warmup?.total ?? 0 }, (_, i) => ({
      key: `w${i}`,
      short: true,
      state: !warmup ? 'todo' : i < warmup.current - 1 ? 'done' : i === warmup.current - 1 ? 'current' : 'todo',
    })),
    ...Array.from({ length: total }, (_, i) => ({
      key: `s${i}`,
      short: false,
      state: warmup ? 'todo' : i < current - 1 ? 'done' : i === current - 1 ? 'current' : 'todo',
    })),
  ]
  return (
    <div className="flex flex-col items-center gap-2.5">
      <ol aria-hidden="true" className="flex w-[70%] max-w-[300px] items-center gap-1.5" data-testid="set-bar">
        {segments.map((s) => (
          <li
            key={s.key}
            data-state={s.state}
            data-warmup={s.short || undefined}
            className={`h-2 min-w-1.5 rounded-full ${
              s.state === 'done'
                ? 'bg-ink'
                : s.state === 'current'
                  ? 'bg-[var(--state)] shadow-[0_0_0_2px_var(--color-page),0_0_0_4px_var(--state)]'
                  : 'border-2 border-line'
            }`}
            style={{ flex: s.short ? 0.45 : 1 }}
          />
        ))}
      </ol>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--state-ink)]" data-testid="set-bar-label">
        {label}
      </p>
    </div>
  )
}
