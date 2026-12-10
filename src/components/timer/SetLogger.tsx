import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { LoggedSet } from '../../types'
import { kgText } from '../../utils/plates'
import { clampKg, nextKgStep } from '../../utils/setLog'

interface SetLoggerProps {
  value: LoggedSet
  onChange: (value: LoggedSet) => void
  /** Kilos per −/+ tap */
  kgStep: number
  /** Given, the step shows under the kilos and a tap moves to the next one */
  onKgStepChange?: (step: number) => void
  /** The lift's step on the card, kept in the round of steps (2 kg dumbbells) */
  ownKgStep?: number
  /** Small line above the steppers, e.g. "La volta scorsa 85 kg × 8" */
  hint?: string
  /** Barbell lifts: opens the plates for the kilos in the log */
  onShowPlates?: () => void
  /**
   * Kilos above reps, each a whole row: for a narrow box (the set editor in a
   * lift's history, inside a sheet and a card), where side by side the −/+
   * would cover the value and its step
   */
  stacked?: boolean
}

/**
 * What the set was: kilos and reps, each with −/+ (held down, they repeat)
 * and typeable. The kilos' step is picked by tapping it (0,5 · 1 · 1,25 ·
 * 2,5 · 5). Starts from the suggested set; "Fatto" in the action bar saves it.
 */
export default function SetLogger({ value, onChange, kgStep, onKgStepChange, ownKgStep, hint, onShowPlates, stacked = false }: SetLoggerProps) {
  return (
    <div className={`flex w-full flex-col items-center gap-2 ${stacked ? '' : 'px-5 narrow:px-3'}`} data-testid="set-logger">
      {(hint || onShowPlates) && (
        <div className="flex max-w-[360px] flex-wrap items-center justify-center gap-x-3 gap-y-1">
          {hint && (
            <p className="text-center text-balance font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-plum-soft">
              {hint}
            </p>
          )}
          {onShowPlates && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={onShowPlates}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-plum bg-paper px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-plum shadow-[2px_2px_0_var(--color-plum)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="2.5" />
              </svg>
              Dischi
            </motion.button>
          )}
        </div>
      )}
      <div className={`flex w-full gap-3 narrow:gap-2 ${stacked ? 'max-w-[300px] flex-col' : 'max-w-[360px]'}`}>
        <Stepper
          label={
            onKgStepChange ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => onKgStepChange(nextKgStep(kgStep, ownKgStep))}
                aria-label={`Passo dei chili: ${kgText(kgStep)}. Tocca per cambiarlo`}
                className="-my-0.5 cursor-pointer whitespace-nowrap rounded-full border-[1.5px] border-plum bg-cream px-1.5 py-px font-mono text-[10px] font-bold uppercase tracking-[0.02em] text-plum focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
              >
                {/* "kg" goes on the narrowest phones: "±1,25 kg" would run under − and + */}
                ±{kgText(kgStep)}
                <span className="narrow:hidden"> kg</span>
              </motion.button>
            ) : (
              'kg'
            )
          }
          name="Chili"
          value={value.kg}
          format={kgText}
          parse={(raw) => {
            // "80kg", "82,5", "82.5": the number in it; nothing to read keeps the kilos
            const number = raw.replace(',', '.').match(/-?\d+(?:\.\d+)?/)
            return number ? clampKg(Number(number[0])) : null
          }}
          onChange={(kg) => onChange({ ...value, kg })}
          step={kgStep}
          min={0}
          max={500}
          decimal
        />
        <Stepper
          label="rep"
          name="Ripetizioni"
          value={value.reps}
          format={String}
          parse={(raw) => {
            // The whole reps typed ("8,5" is 8); nothing to read keeps them
            const number = raw.match(/\d+/)
            return number ? Math.min(99, Number(number[0])) : null
          }}
          onChange={(reps) => onChange({ ...value, reps })}
          step={1}
          min={0}
          max={99}
        />
      </div>
    </div>
  )
}

/**
 * 28px, or smaller so the whole value shows in the field: "142,5" in the
 * kilos between − and + on a 320px phone. A poster digit is about 0.62em wide.
 */
function fitFontSize(text: string): string {
  return `min(28px, calc(100cqw / ${(Math.max(text.length, 1) * 0.62).toFixed(2)}))`
}

function Stepper({
  label,
  name,
  value,
  format,
  parse,
  onChange,
  step,
  min,
  max,
  decimal = false,
}: {
  label: ReactNode
  name: string
  value: number
  format: (n: number) => string
  /** The value typed in, or null when there's no number in it (the value stays) */
  parse: (raw: string) => number | null
  onChange: (n: number) => void
  step: number
  min: number
  max: number
  decimal?: boolean
}) {
  // While typing, the field holds the raw text; it settles on blur, or
  // when −/+ is tapped (the step goes on top of what was typed). The ref
  // is what the handlers read: a tap on −/+ blurs the field after it stepped.
  const [draft, setDraftState] = useState<string | null>(null)
  const draftRef = useRef<string | null>(null)
  const setDraft = (next: string | null) => {
    draftRef.current = next
    setDraftState(next)
  }
  /** The typed text as a value (null if there's none to read), the field back to showing the value */
  const settle = (): number | null => {
    const typed = draftRef.current
    setDraft(null)
    return typed != null && typed.trim() !== '' ? parse(typed) : null
  }
  const round = (n: number) => Math.round(n * 100) / 100
  const text = draft ?? format(value)
  const button =
    'flex size-10 narrow:size-9 shrink-0 cursor-pointer touch-none select-none items-center justify-center rounded-full border-2 border-plum bg-cream font-poster text-2xl leading-none text-plum disabled:opacity-30 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet'

  // Hold −/+ to repeat: the latest value and step, read by the timer
  const latest = useRef({ value, step, onChange })
  useEffect(() => {
    latest.current = { value, step, onChange }
  })
  const bump = (sign: 1 | -1) => {
    const typed = settle()
    const { value: current, step: s, onChange: change } = latest.current
    const v = typed ?? current
    const next = Math.min(max, Math.max(min, round(v + sign * s)))
    latest.current.value = next
    change(next)
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-0.5 rounded-[22px] border-2 border-plum bg-paper px-1.5 py-1.5 shadow-[3px_3px_0_var(--color-plum)] narrow:px-1">
      <RepeatButton
        className={button}
        aria-label={`${name}: meno ${format(step)}`}
        disabled={value <= min}
        onStep={() => bump(-1)}
      >
        −
      </RepeatButton>
      <div className="@container flex min-w-0 flex-1 flex-col items-center gap-0.5">
        <input
          type="text"
          inputMode={decimal ? 'decimal' : 'numeric'}
          aria-label={name}
          value={text}
          onFocus={(e) => {
            setDraft(format(value))
            e.target.select()
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            const typed = settle()
            if (typed != null) onChange(typed)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          }}
          className="h-7 w-full min-w-0 bg-transparent text-center font-poster leading-none text-plum tabular-nums outline-none"
          style={{ fontSize: fitFontSize(text) }}
        />
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-plum-soft">{label}</span>
      </div>
      <RepeatButton
        className={button}
        aria-label={`${name}: più ${format(step)}`}
        disabled={value >= max}
        onStep={() => bump(1)}
      >
        +
      </RepeatButton>
    </div>
  )
}

/**
 * A −/+ button: a tap is one step; held down, it repeats after 400ms, faster
 * and faster. Keyboard (Enter/Space) still clicks once.
 */
function RepeatButton({
  onStep,
  children,
  ...props
}: {
  onStep: () => void
  children: ReactNode
  className: string
  disabled: boolean
  'aria-label': string
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const byPointer = useRef(false)
  const stop = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => stop, [])
  // A disabled button gets no pointerup: stop at the limit
  useEffect(() => {
    if (props.disabled) stop()
  }, [props.disabled])

  const repeat = (delay: number) => {
    timer.current = setTimeout(() => {
      onStep()
      repeat(Math.max(60, delay * 0.8))
    }, delay)
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.88 }}
      {...props}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        byPointer.current = true
        onStep()
        stop()
        timer.current = setTimeout(() => repeat(140), 400)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        // A pointer press already stepped on pointerdown
        if (byPointer.current) {
          byPointer.current = false
          return
        }
        onStep()
      }}
    >
      {children}
    </motion.button>
  )
}
