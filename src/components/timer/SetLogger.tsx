import { useState } from 'react'
import { motion } from 'framer-motion'
import type { LoggedSet } from '../../types'
import { formatKg } from '../../utils/benchmarks'
import { clampKg } from '../../utils/setLog'

interface SetLoggerProps {
  value: LoggedSet
  onChange: (value: LoggedSet) => void
  /** Kilos per −/+ tap */
  kgStep: number
  /** Small line above the steppers, e.g. "La volta scorsa 85 kg × 8" */
  hint?: string
}

/**
 * What the set was: kilos and reps, each with −/+ and typeable. Starts from
 * the suggested set; "Fatto" in the action bar saves it.
 */
export default function SetLogger({ value, onChange, kgStep, hint }: SetLoggerProps) {
  return (
    <div className="flex w-full flex-col items-center gap-2 px-5" data-testid="set-logger">
      {hint && (
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-plum-soft">
          {hint}
        </p>
      )}
      <div className="flex w-full max-w-[360px] gap-3">
        <Stepper
          label="kg"
          name="Chili"
          value={value.kg}
          format={formatKg}
          parse={(raw) => clampKg(Number(raw.replace(',', '.')))}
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
          parse={(raw) => Math.min(99, Math.max(0, Math.round(Number(raw) || 0)))}
          onChange={(reps) => onChange({ ...value, reps })}
          step={1}
          min={0}
          max={99}
        />
      </div>
    </div>
  )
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
  label: string
  name: string
  value: number
  format: (n: number) => string
  parse: (raw: string) => number
  onChange: (n: number) => void
  step: number
  min: number
  max: number
  decimal?: boolean
}) {
  // While typing, the field holds the raw text; it settles on blur
  const [draft, setDraft] = useState<string | null>(null)
  const round = (n: number) => Math.round(n * 100) / 100
  const button =
    'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-plum bg-cream font-poster text-2xl leading-none text-plum disabled:opacity-30 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet'

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 rounded-[22px] border-2 border-plum bg-paper px-1.5 py-1.5 shadow-[3px_3px_0_var(--color-plum)]">
      <motion.button
        type="button"
        whileTap={{ scale: 0.88 }}
        className={button}
        aria-label={`${name}: meno ${format(step)}`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, round(value - step)))}
      >
        −
      </motion.button>
      <label className="flex min-w-0 flex-1 flex-col items-center">
        <input
          type="text"
          inputMode={decimal ? 'decimal' : 'numeric'}
          aria-label={name}
          value={draft ?? format(value)}
          onFocus={(e) => {
            setDraft(format(value))
            e.target.select()
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft != null && draft.trim() !== '') onChange(parse(draft))
            setDraft(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          }}
          className="w-full min-w-0 bg-transparent text-center font-poster text-[28px] leading-none text-plum tabular-nums outline-none"
        />
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-plum-soft">
          {label}
        </span>
      </label>
      <motion.button
        type="button"
        whileTap={{ scale: 0.88 }}
        className={button}
        aria-label={`${name}: più ${format(step)}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, round(value + step)))}
      >
        +
      </motion.button>
    </div>
  )
}
