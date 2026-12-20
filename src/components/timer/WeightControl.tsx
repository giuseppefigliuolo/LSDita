import { motion } from 'framer-motion'
import type { Exercise } from '../../types'
import { kgText } from '../../utils/plates'
import { nextKgStep } from '../../utils/setLog'
import { weightQualifier } from '../../utils/nextUp'
import { RepeatButton } from './RepeatButton'
import { parseKg, roundStepClass, useSteppedNumber } from './setControls'
import { FitField, MinusIcon, PlusIcon } from './RepsControl'

interface WeightControlProps {
  exercise: Partial<Pick<Exercise, 'equipment' | 'weight'>>
  kg: number
  /** Given, − and + beside the pill change the kilos, and the kilos are typeable */
  onChange?: (kg: number) => void
  /** Kilos per −/+ tap */
  step?: number
  /** Given, the step shows on the pill's bottom edge and a tap moves to the next one */
  onStepChange?: (step: number) => void
  /** The lift's step on the card, kept in the round of steps (2 kg dumbbells) */
  ownStep?: number
  /** warmup: the pill's edge (and the step's) in the warm-up's yellow */
  tone: 'warmup' | 'work'
  /** False: "per manubrio" and the like left out of the pill, for a narrow spot that says them elsewhere */
  qualified?: boolean
}

/**
 * The weight of a set as one pill under the reps: the kilos in poster
 * letters, "kg", what they are ("per manubrio", "zavorra"). With `onChange`,
 * − and + on its sides; the step (±2 kg) sits across its bottom edge and
 * goes round the steps when tapped.
 */
export default function WeightControl({ exercise, kg, onChange, step = 1, onStepChange, ownStep, tone, qualified = true }: WeightControlProps) {
  const ballast = exercise.equipment === 'pull_up_bar'
  const qualifier = qualified ? weightQualifier(exercise, kg) : undefined
  const edge = tone === 'warmup' ? 'var(--state)' : 'var(--color-line)'
  const stepper = useSteppedNumber({
    value: kg,
    format: kgText,
    parse: parseKg,
    onChange: onChange ?? (() => {}),
    step,
    min: 0,
    max: 500,
  })
  const kgSize = 'text-[38px] tiny:text-[32px]'

  const pill = (
    <div
      className="relative flex min-h-[60px] max-w-full min-w-0 items-baseline justify-center gap-1.5 rounded-full border-2 bg-surface-raised px-6 pt-2 pb-2.5 shadow-[4px_4px_0_var(--color-shadow)] tiny:min-h-[52px] narrow:px-4"
      style={{ borderColor: edge }}
      data-testid={tone === 'warmup' ? 'warmup-kg' : 'weight-pill'}
    >
      {onChange ? (
        <span className={`flex items-baseline font-poster leading-[1.15] text-ink ${kgSize}`}>
          {ballast && kg > 0 && <span aria-hidden="true">+</span>}
          <FitField
            text={stepper.text}
            className=""
            tight
            input={
              <input
                type="text"
                inputMode="decimal"
                size={1}
                aria-label="Chili"
                {...stepper.field}
                className="absolute inset-0 h-full w-full min-w-0 bg-transparent p-0 indent-[0.08em] text-left tabular-nums outline-none"
              />
            }
          />
        </span>
      ) : ballast && kg <= 0 ? (
        // Nothing to hang on: the words say it, no "+0 kg"
        <span className="font-poster text-[26px] leading-[1.3] text-ink tiny:text-[22px]">Corpo libero</span>
      ) : (
        <span className={`pr-[0.08em] font-poster leading-[1.15] text-ink tabular-nums ${kgSize}`}>
          {ballast ? '+' : ''}
          {kgText(kg)}
        </span>
      )}
      {(onChange || !ballast || kg > 0) && <span className="font-sans text-base font-extrabold text-ink">kg</span>}
      {qualifier && (onChange || !ballast || kg > 0) && (
        <span className="truncate font-sans text-sm font-bold text-ink-muted" data-testid="weight-qualifier">
          {qualifier}
        </span>
      )}
      {onStepChange && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => onStepChange(nextKgStep(step, ownStep))}
          aria-label={`Passo del peso: ${kgText(step)} kg. Tocca per cambiare`}
          className="absolute -bottom-[13px] left-1/2 -translate-x-1/2 cursor-pointer whitespace-nowrap rounded-full border-[1.5px] bg-page px-2 py-[3px] font-mono text-[10.5px] leading-none font-bold uppercase tracking-[0.08em] text-ink before:absolute before:-inset-x-2 before:-inset-y-[11px] before:content-[''] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
          style={{ borderColor: edge }}
          data-testid="kg-step"
        >
          ±{kgText(step)} kg
        </motion.button>
      )}
    </div>
  )

  if (!onChange) return <div className="flex max-w-full justify-center px-5">{pill}</div>
  return (
    <div className="flex max-w-full items-center justify-center gap-3 px-4 narrow:gap-2 narrow:px-2">
      <RepeatButton className={roundStepClass(36)} aria-label="Meno peso" disabled={stepper.atMin} onStep={() => stepper.bump(-1)}>
        <MinusIcon size={16} />
      </RepeatButton>
      {pill}
      <RepeatButton className={roundStepClass(36)} aria-label="Più peso" disabled={stepper.atMax} onStep={() => stepper.bump(1)}>
        <PlusIcon size={16} />
      </RepeatButton>
    </div>
  )
}
