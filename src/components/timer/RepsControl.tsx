import type { CSSProperties, ReactNode } from 'react'
import { RepeatButton } from './RepeatButton'
import { BIG_NUMBER_STYLE, parseReps, roundStepClass, useSteppedNumber } from './setControls'

export function MinusIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
      <line x1="6" y1="12" x2="18" y2="12" />
    </svg>
  )
}

export function PlusIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
      <line x1="6" y1="12" x2="18" y2="12" />
      <line x1="12" y1="6" x2="12" y2="18" />
    </svg>
  )
}

/**
 * A number typed in place, as wide as what it shows: an invisible copy of
 * the text sizes the cell, the field sits on top of it.
 */
export function FitField({
  text,
  className,
  style,
  input,
  tight = false,
}: {
  text: string
  className: string
  style?: CSSProperties
  input: ReactNode
  /** No outline nor drop on the text: less room after it */
  tight?: boolean
}) {
  return (
    // The text sets the width; the field lies over it, out of the layout, so a
    // browser that keeps text fields wide (Chrome on Android) can't push − and + away
    <span className={`relative inline-block ${className}`} style={style}>
      {/* The room after the text is for the slant, the outline and the drop: a field clips what overflows it */}
      <span aria-hidden="true" className={`invisible block whitespace-pre pl-[0.08em] ${tight ? 'pr-[0.12em]' : 'pr-[0.26em]'}`}>
        {text || '0'}
      </span>
      {input}
    </span>
  )
}

/** Sizes of the reps number: smaller on short and tiny screens, and for a range ("10–12") */
const REPS_SIZE = 'text-[132px] short:text-[112px] tiny:text-[92px] narrow:text-[104px]'
const RANGE_SIZE = 'text-[96px] short:text-[84px] tiny:text-[72px] narrow:text-[76px]'

/**
 * The reps of a set, big in the state's colour, under them "Ripetizioni".
 * With `onChange` they are changed where they're read: − and + on the sides
 * (held down they repeat), the number itself typeable. Without, a number to
 * read (a warm-up set, a set that isn't logged), or the coach's range.
 */
export default function RepsControl({
  value,
  onChange,
  label = 'Ripetizioni',
}: {
  value: number | string
  onChange?: (reps: number) => void
  label?: string
}) {
  const range = typeof value === 'string' ? value.match(/^(\d+)–(\d+)$/) : null
  return (
    <div className="flex flex-col items-center gap-1.5" data-testid="reps-control">
      {onChange && typeof value === 'number' ? (
        <EditableReps value={value} onChange={onChange} />
      ) : range ? (
        <span data-testid="reps-range" className={`whitespace-nowrap font-poster leading-[1.1] ${RANGE_SIZE}`} style={BIG_NUMBER_STYLE}>
          <span aria-hidden="true">
            {range[1]}
            <span className="mx-[0.06em] inline-block align-[0.18em] text-[0.55em]">–</span>
            {range[2]}
          </span>
          <span className="sr-only">
            da {range[1]} a {range[2]}
          </span>
        </span>
      ) : (
        <span className={`pr-[0.12em] font-poster leading-[1.1] tabular-nums ${REPS_SIZE}`} style={BIG_NUMBER_STYLE} data-testid="reps-value">
          {value}
        </span>
      )}
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-ink-muted">{label}</p>
    </div>
  )
}

function EditableReps({ value, onChange }: { value: number; onChange: (reps: number) => void }) {
  const { text, bump, atMin, atMax, field } = useSteppedNumber({
    value,
    format: String,
    parse: parseReps,
    onChange,
    step: 1,
    min: 0,
    max: 99,
  })
  return (
    <div className="flex items-center gap-3.5 narrow:gap-2">
      <RepeatButton className={roundStepClass(44)} aria-label="Meno ripetizioni" disabled={atMin} onStep={() => bump(-1)}>
        <MinusIcon />
      </RepeatButton>
      <FitField
        text={text}
        className={`font-poster leading-[1.1] ${REPS_SIZE}`}
        input={
          <input
            type="text"
            inputMode="numeric"
            size={1}
            aria-label="Ripetizioni"
            {...field}
            className="absolute inset-0 h-full w-full min-w-0 bg-transparent p-0 indent-[0.08em] text-left tabular-nums outline-none"
            style={BIG_NUMBER_STYLE}
          />
        }
      />
      <RepeatButton className={roundStepClass(44)} aria-label="Più ripetizioni" disabled={atMax} onStep={() => bump(1)}>
        <PlusIcon />
      </RepeatButton>
    </div>
  )
}
