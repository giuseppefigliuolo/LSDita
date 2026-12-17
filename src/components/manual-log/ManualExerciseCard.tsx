import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Exercise, LoggedSet } from '../../types'
import SetLogger from '../timer/SetLogger'
import Button from '../ui/Button'
import { getExerciseColor } from '../../utils/exerciseColors'
import { getExerciseTechLine, getExerciseVolume } from '../../utils/exerciseLabels'
import { changeSet, doneExercise, type ManualExercise } from '../../utils/manualLog'
import { DEFAULT_KG_STEP } from '../../utils/setLog'
import { kgText } from '../../utils/plates'
import { liftSetText } from '../../utils/liftWarmup'
import { formatLoadKg } from '../../utils/benchmarks'
import { canAdjustLoad, describeAdjust, hangStepFor, MAX_HANG_ADJUST, roundAdjust } from '../../utils/hangLoad'
import { useSetLogStore } from '../../store/useSetLogStore'
import { useSettingsStore } from '../../store/useSettingsStore'

/** Sets one exercise can be given in the form */
const MAX_SETS = 20

interface Props {
  planned: Exercise
  index: number
  state: ManualExercise
  onChange: (state: ManualExercise) => void
  /** Switches to the "oppure" (or back): the page gives the sets of the other lift */
  onSwitchAlternative: (useAlternative: boolean) => void
  /** Name of the other exercise of its jumpset */
  jumpsetWith?: string
}

/**
 * One exercise of "Registra a mano": done or skipped, and how. A lift lists
 * its sets as chips (a tap opens kg × reps for that set, and the sets after
 * it follow until touched); a CR hangboard exercise has its load −/+ and its
 * sets; anything else just its sets.
 */
export default function ManualExerciseCard({ planned, index, state, onChange, onSwitchAlternative, jumpsetWith }: Props) {
  const exercise = doneExercise(planned, state)
  const [openSet, setOpenSet] = useState<number | null>(null)
  const [touched, setTouched] = useState<boolean[]>([])
  const pickedStep = useSetLogStore((s) => (exercise.track ? s.kgSteps?.[exercise.track] : undefined))
  const setKgStep = useSetLogStore((s) => s.setKgStep)
  const kgStep = pickedStep ?? exercise.kgStep ?? DEFAULT_KG_STEP
  const name = exercise.name
  /** The hangboard step picked for the grip in "Il carico di oggi" */
  const hangStep = useSettingsStore((s) => hangStepFor(s.hangSteps, exercise.name))

  function setSet(i: number, value: LoggedSet) {
    const next = changeSet(state.sets, touched, i, value)
    setTouched(next.touched)
    onChange({ ...state, sets: next.sets })
  }

  function addSet() {
    const last = state.sets[state.sets.length - 1] ?? { kg: exercise.targetKg ?? 0, reps: exercise.repsPerSet }
    onChange({ ...state, sets: [...state.sets, { ...last }] })
    setTouched([...touched.slice(0, state.sets.length), true])
    setOpenSet(state.sets.length)
  }

  function removeSet(i: number) {
    onChange({ ...state, sets: state.sets.filter((_, j) => j !== i) })
    setTouched(touched.filter((_, j) => j !== i))
    setOpenSet(null)
  }

  function switchAlternative(useAlternative: boolean) {
    if (useAlternative === state.useAlternative) return
    setOpenSet(null)
    setTouched([])
    onSwitchAlternative(useAlternative)
  }

  return (
    <section
      data-testid="manual-exercise"
      aria-label={name}
      className={`rounded-[22px] border-2 border-plum px-4 pt-3.5 pb-4 text-plum transition-colors ${
        state.done ? 'bg-paper shadow-[3px_3px_0_var(--color-plum)]' : 'border-dashed bg-cream'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="relative flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-plum font-poster text-lg leading-none"
          style={{ backgroundColor: state.done ? getExerciseColor(index).bg : 'transparent' }}
        >
          {index + 1}
          {jumpsetWith && (
            <span className="absolute -right-1.5 -bottom-1 rounded-full border-[1.5px] border-plum bg-mustard px-1 py-px font-mono text-[9px] font-bold leading-none">
              JS
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={`text-base font-extrabold leading-tight ${state.done ? '' : 'text-plum-muted line-through decoration-2'}`}>
            {name}
          </h3>
          <p className="mt-0.5 text-[13px] text-plum-muted">
            {getExerciseTechLine(exercise)} · {getExerciseVolume(exercise)}
          </p>
          {jumpsetWith && <p className="mt-0.5 text-[12px] font-bold text-violet">⇄ jumpset con {jumpsetWith}</p>}
        </div>
        <button
          type="button"
          aria-pressed={state.done}
          aria-label={`${name}: ${state.done ? 'fatto' : 'saltato'}`}
          onClick={() => onChange({ ...state, done: !state.done })}
          className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-full border-2 border-plum px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] narrow:size-8 narrow:justify-center narrow:p-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
            state.done ? 'bg-pastel-mint shadow-[2px_2px_0_var(--color-plum)]' : 'bg-cream text-plum-muted'
          }`}
        >
          {state.done ? (
            <>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span className="narrow:sr-only">Fatto</span>
            </>
          ) : (
            <>
              <span aria-hidden="true" className="hidden size-3 rounded-full border-2 border-current narrow:block" />
              <span className="narrow:sr-only">Saltato</span>
            </>
          )}
        </button>
      </div>

      {state.done && planned.alternative && (
        <div role="radiogroup" aria-label={`Quale hai fatto al posto ${index + 1}`} className="mt-3 grid grid-cols-2 gap-1.5">
          {[planned, planned.alternative].map((option, i) => {
            const selected = state.useAlternative === (i === 1)
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => switchAlternative(i === 1)}
                className={`min-w-0 cursor-pointer rounded-2xl border-2 border-plum px-2 py-1.5 text-[13px] leading-tight focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
                  selected ? 'bg-pastel-butter font-extrabold shadow-[2px_2px_0_var(--color-plum)]' : 'bg-cream font-semibold'
                }`}
              >
                {i === 1 && <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-plum-muted">oppure</span>}
                {option.name}
              </button>
            )
          })}
        </div>
      )}

      {state.done && exercise.track && (
        <div className="mt-3">
          <ul className="flex flex-wrap gap-2" aria-label={`Serie di ${name}`}>
            {state.sets.map((set, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-expanded={openSet === i}
                  aria-label={`Serie ${i + 1}: ${kgText(set.kg)} kg per ${set.reps}`}
                  onClick={() => setOpenSet(openSet === i ? null : i)}
                  className={`flex cursor-pointer items-baseline gap-1.5 rounded-full border-2 border-plum px-3 py-1.5 font-mono text-[13px] font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
                    openSet === i ? 'bg-pastel-butter shadow-[2px_2px_0_var(--color-plum)]' : 'bg-cream'
                  }`}
                >
                  <span className="text-[10px] text-plum-muted">S{i + 1}</span>
                  {liftSetText(exercise, set.kg, set.reps)}
                </button>
              </li>
            ))}
            {state.sets.length < MAX_SETS && (
              <li>
                <button
                  type="button"
                  onClick={addSet}
                  className="cursor-pointer rounded-full border-2 border-dashed border-plum px-3 py-1.5 font-mono text-[13px] font-bold text-plum-soft focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
                >
                  + Serie
                </button>
              </li>
            )}
          </ul>
          <AnimatePresence initial={false}>
            {openSet != null && state.sets[openSet] && (
              <motion.div
                key="editor"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="mt-3 flex flex-col items-center gap-3 border-t-2 border-dashed border-plum/40 pt-3" data-testid="manual-set-editor">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-plum-soft">
                    Serie {openSet + 1}
                    {touched.slice(openSet + 1).some((t) => !t) && openSet < state.sets.length - 1 ? ' · le successive la seguono' : ''}
                  </p>
                  <SetLogger
                    value={state.sets[openSet]}
                    onChange={(value) => setSet(openSet, value)}
                    kgStep={kgStep}
                    onKgStepChange={exercise.track ? (step) => setKgStep(exercise.track!, step) : undefined}
                    ownKgStep={exercise.kgStep}
                    stacked
                  />
                  <div className="flex w-full max-w-[300px] gap-2">
                    {state.sets.length > 1 && (
                      <Button variant="ghost" size="sm" className="flex-1" onClick={() => removeSet(openSet)}>
                        Togli serie
                      </Button>
                    )}
                    <Button size="sm" className="flex-1" onClick={() => setOpenSet(null)}>
                      OK
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {state.done && !exercise.track && (
        <div className="mt-3 flex flex-col gap-2">
          {canAdjustLoad(exercise) && exercise.resolvedLoad?.total != null && (
            <MiniStepper
              label="Carico"
              hint={state.loadAdjust ? describeAdjust(state.loadAdjust) : 'come la scheda'}
              value={`${formatLoadKg(exercise.resolvedLoad.total)} kg`}
              name={`Carico di ${name}`}
              onDec={() => onChange({ ...state, loadAdjust: roundAdjust(state.loadAdjust - hangStep) })}
              onInc={() => onChange({ ...state, loadAdjust: roundAdjust(state.loadAdjust + hangStep) })}
              decDisabled={state.loadAdjust <= -MAX_HANG_ADJUST || exercise.resolvedLoad.total - hangStep < 0}
              incDisabled={state.loadAdjust >= MAX_HANG_ADJUST}
            />
          )}
          <MiniStepper
            label="Serie"
            value={`${state.setsDone}/${exercise.sets}`}
            name={`Serie di ${name}`}
            onDec={() => onChange({ ...state, setsDone: state.setsDone - 1 })}
            onInc={() => onChange({ ...state, setsDone: state.setsDone + 1 })}
            decDisabled={state.setsDone <= 1}
            incDisabled={state.setsDone >= Math.max(MAX_SETS, exercise.sets)}
          />
        </div>
      )}
    </section>
  )
}

/** A label, and its value between − and + on one row */
function MiniStepper({
  label,
  hint,
  value,
  name,
  onDec,
  onInc,
  decDisabled,
  incDisabled,
}: {
  label: string
  hint?: string
  value: string
  /** What the buttons change, for their names */
  name: string
  onDec: () => void
  onInc: () => void
  decDisabled: boolean
  incDisabled: boolean
}) {
  const button =
    'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-plum bg-cream font-mono text-lg font-bold shadow-[2px_2px_0_var(--color-plum)] disabled:cursor-default disabled:opacity-30 disabled:shadow-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet'
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em]">{label}</p>
        {hint && <p className="text-[12px] text-plum-muted">{hint}</p>}
      </div>
      <button type="button" onClick={onDec} disabled={decDisabled} aria-label={`${name}: meno`} className={button}>
        −
      </button>
      <span className="min-w-[64px] text-center font-poster text-[22px] leading-none tabular-nums" aria-live="polite" aria-label={`${name}: ${value}`}>
        {value}
      </span>
      <button type="button" onClick={onInc} disabled={incDisabled} aria-label={`${name}: più`} className={button}>
        +
      </button>
    </div>
  )
}
