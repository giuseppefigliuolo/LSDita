import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react'
import type { LoggedSet } from '../../types'
import RepsExerciseView from './RepsExerciseView'
import SetLogger from './SetLogger'
import ExerciseNotesButton from './ExerciseNotesButton'
import ActiveExerciseScreen, { PrimaryBarButton, SkipExerciseButton } from './ActiveExerciseScreen'
import PlatesSheet from '../pt/PlatesSheet'
import { kgText } from '../../utils/plates'
import NewRecordCelebration from '../pt/NewRecordCelebration'
import { useSetLogStore } from '../../store/useSetLogStore'
import { useSpeech } from '../../hooks/useSpeech'
import { useAudio } from '../../hooks/useAudio'
import { useVibration } from '../../hooks/useVibration'
import { detectRecord, type SetRecord } from '../../utils/setLog'
import { extraLabel, extraPlan, suggestExtra } from '../../utils/extraSets'
import { describeDuration } from '../../utils/voiceCues'

type Step =
  | { kind: 'main' }
  /** The short rest before drop or mini-set `index` */
  | { kind: 'rest'; index: number; endsAt: number }
  | { kind: 'extra'; index: number }
  | { kind: 'celebrate'; record: SetRecord }

type LoggedRepsViewProps = ComponentProps<typeof RepsExerciseView> & {
  initial: LoggedSet
  hint?: string
  kgStep: number
  /** The lift's sets logged before this one, oldest first (this run's included): a record beats them */
  history: LoggedSet[]
  onLog: (set: LoggedSet) => void
  /** Saves drop or mini-set `index` (1-based) of this set */
  onLogExtra: (index: number, set: LoggedSet) => void
  /** What follows with no rest, e.g. "poi subito Spinte con manubri" (a jumpset) */
  then?: string
  /** The × during a drop or mini-set: the set is already logged, only the whole exercise can go */
  onSkipWholeExercise?: () => void
}

/**
 * Reps view with the set log: kg × reps start from the suggestion, "Fatto"
 * saves them. On barbell lifts "Dischi" shows the plates for the kilos.
 * A dropset or rest-pause follows on with a short timer and a log for each
 * drop or mini-set. A set that beats the lift's best gets its "Nuovo record!"
 * once the whole set is done, then the rest begins.
 */
export default function LoggedRepsView({
  initial,
  hint,
  kgStep,
  history,
  onLog,
  onLogExtra,
  onSetDone,
  then,
  onSkipWholeExercise,
  ...rest
}: LoggedRepsViewProps) {
  const { exercise, currentSet, exerciseIndex, weekNumber, onClose, onOpenInfo, onOpenNotes, onSkipExercise, actionsHidden } = rest
  const [value, setValue] = useState(initial)
  const [extra, setExtra] = useState<LoggedSet>(initial)
  const [step, setStep] = useState<Step>({ kind: 'main' })
  const [showPlates, setShowPlates] = useState(false)
  // The step picked for this lift wins over the program's
  const pickedStep = useSetLogStore((s) => (exercise.track ? s.kgSteps?.[exercise.track] : undefined))
  const setKgStep = useSetLogStore((s) => s.setKgStep)
  const liftStep = pickedStep ?? kgStep
  const changeStep = exercise.track ? (next: number) => setKgStep(exercise.track!, next) : undefined
  const mainRef = useRef<LoggedSet>(initial)
  const previousRef = useRef<LoggedSet>(initial)
  const recordRef = useRef<SetRecord | null>(null)
  const { speak } = useSpeech()
  const { beepStart } = useAudio()
  const { vibrateShort } = useVibration()

  // The celebration can close by tap and by its timer: the set ends once
  const endedRef = useRef(false)
  const endSet = useCallback(() => {
    if (endedRef.current) return
    endedRef.current = true
    onSetDone()
  }, [onSetDone])

  const plan = extraPlan(exercise, currentSet, exercise.sets)
  const isBarbell = exercise.equipment === 'barbell'

  const finish = useCallback(() => {
    const record = recordRef.current
    if (record) setStep({ kind: 'celebrate', record })
    else endSet()
  }, [endSet])

  const goExtra = useCallback(
    (index: number) => {
      setStep({ kind: 'extra', index })
      speak('Vai!')
      beepStart()
      vibrateShort()
    },
    [speak, beepStart, vibrateShort],
  )

  const startRest = useCallback(
    (index: number) => {
      if (!plan) return
      const next = suggestExtra(exercise, plan.kind, previousRef.current, mainRef.current)
      setExtra(next)
      if (plan.restSeconds <= 0) {
        goExtra(index)
        return
      }
      setStep({ kind: 'rest', index, endsAt: Date.now() + plan.restSeconds * 1000 })
      speak(
        plan.kind === 'drop'
          ? `Drop! Scala a ${kgText(next.kg)} kg`
          : `Rest-pause, ${describeDuration(plan.restSeconds)}`,
      )
    },
    [plan, exercise, goExtra, speak],
  )

  const doneMain = () => {
    onLog(value)
    recordRef.current = detectRecord(history, value)
    mainRef.current = value
    previousRef.current = value
    if (plan) startRest(1)
    else finish()
  }

  const doneExtra = (index: number) => {
    onLogExtra(index, extra)
    previousRef.current = extra
    if (plan && index < plan.count) startRest(index + 1)
    else finish()
  }

  // The short timer: a deadline on the clock, so it keeps time with the screen off
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (step.kind !== 'rest') return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= step.endsAt) goExtra(step.index)
    }
    const id = setInterval(tick, 200)
    return () => clearInterval(id)
  }, [step, goExtra])

  const plates = showPlates && (
    <PlatesSheet kg={step.kind === 'extra' || step.kind === 'rest' ? extra.kg : value.kg} onClose={() => setShowPlates(false)} />
  )

  if (step.kind === 'celebrate') {
    return (
      <>
        <RepsExerciseView {...rest} doneLabel="Fatto" onSetDone={endSet} actionsHidden />
        <NewRecordCelebration record={step.record} liftName={exercise.name} onClose={endSet} />
      </>
    )
  }

  if (step.kind === 'rest' && plan) {
    const total = plan.restSeconds
    const remaining = Math.max(0, (step.endsAt - now) / 1000)
    return (
      <>
        <ActiveExerciseScreen
          title={exercise.name}
          exerciseIndex={exerciseIndex}
          weekNumber={weekNumber}
          onClose={onClose}
          onOpenInfo={onOpenInfo}
          actionsHidden={actionsHidden}
          progress={{ total: exercise.sets, current: currentSet, state: 'complete' }}
          contentKey={`${exerciseIndex}-extra-rest-${currentSet}-${step.index}`}
          timer={{ kind: 'rest', remaining, total, running: true }}
          caption={`${extraLabel(plan.kind, step.index, plan.count)} · ${kgText(extra.kg)} kg`}
          actions={
            <>
              <PrimaryBarButton onClick={() => goExtra(step.index)} aria-label="Vai subito">
                Vai subito
              </PrimaryBarButton>
              {isBarbell && <PlatesBarButton onClick={() => setShowPlates(true)} />}
            </>
          }
        />
        {plates}
      </>
    )
  }

  if (step.kind === 'extra' && plan) {
    return (
      <>
        <ActiveExerciseScreen
          title={exercise.name}
          exerciseIndex={exerciseIndex}
          weekNumber={weekNumber}
          onClose={onClose}
          onOpenInfo={onOpenInfo}
          actionsHidden={actionsHidden}
          progress={{ total: exercise.sets, current: currentSet, state: 'active' }}
          contentKey={`${exerciseIndex}-extra-${currentSet}-${step.index}`}
          value={extra.reps}
          label="Ripetizioni"
          caption={`${extraLabel(plan.kind, step.index, plan.count)} · fino a cedimento`}
          compact
          footer={
            <SetLogger
              value={extra}
              onChange={setExtra}
              kgStep={liftStep}
              onKgStepChange={changeStep}
              ownKgStep={kgStep}
              hint={plan.kind === 'drop' ? 'Peso più basso, stesse rep' : 'Stesso peso'}
              onShowPlates={isBarbell ? () => setShowPlates(true) : undefined}
            />
          }
          actions={
            <>
              <SkipExerciseButton onClick={onSkipWholeExercise ?? onSkipExercise} />
              <PrimaryBarButton
                // A new button per drop: each one settles when it shows
                key={`extra-${step.index}`}
                onClick={() => doneExtra(step.index)}
                aria-label={`${extraLabel(plan.kind, step.index, plan.count)} fatto`}
                settle
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Fatto
              </PrimaryBarButton>
              <ExerciseNotesButton size="lg" exerciseId={exercise.id} onClick={onOpenNotes} />
            </>
          }
        />
        {plates}
      </>
    )
  }

  return (
    <>
      <RepsExerciseView
        {...rest}
        doneLabel="Fatto"
        captionExtra={plan ? (plan.kind === 'drop' ? `poi ${plan.count} drop` : `poi ${plan.count} mini-serie`) : undefined}
        thenUp={then}
        logger={
          <SetLogger
            value={value}
            onChange={setValue}
            kgStep={liftStep}
            onKgStepChange={changeStep}
            ownKgStep={kgStep}
            hint={hint}
            onShowPlates={isBarbell ? () => setShowPlates(true) : undefined}
          />
        }
        onSetDone={doneMain}
      />
      {plates}
    </>
  )
}

/** "Dischi" in the action bar of the short rest: time to change the plates */
function PlatesBarButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-[60px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[22px] border-[3px] border-plum bg-paper px-4 font-bold shadow-[4px_4px_0_var(--color-plum)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
    >
      Dischi
    </button>
  )
}
