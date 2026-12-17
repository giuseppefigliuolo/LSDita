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
import { detectRecord, repsGoal, type SetRecord } from '../../utils/setLog'
import { extraLabel, extraPlan, suggestExtra } from '../../utils/extraSets'
import { describeDuration, describeSetRest } from '../../utils/voiceCues'
import { getSetStartCue } from '../../utils/sides'
import { liftSetText, warmupCue, warmupKgText, type WarmupSet } from '../../utils/liftWarmup'
import WarmupFooter from './WarmupFooter'
import SkipConfirmDialog from './SkipConfirmDialog'

type Step =
  /** Warm-up set `index` (0-based), before the first real set */
  | { kind: 'warmup'; index: number }
  /** The rest after a warm-up set; `index` is what follows (the warm-up's length: the first real set) */
  | { kind: 'warmup-rest'; index: number; endsAt: number; total: number }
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
  /** Warm-up sets to do before this set (the first one), lighter going up; not logged */
  warmup?: WarmupSet[]
  /** Skips the whole exercise with no question (the warm-up's × already asked) */
  onSkipExerciseNow?: () => void
  /**
   * The warm-up is over, done or skipped, and set 1 begins (not called when
   * the whole lift is skipped in the middle of it). Taken when the set opens,
   * like the warm-up
   */
  onWarmupDone?: () => void
}

/**
 * Reps view with the set log: kg × reps start from the suggestion, "Fatto"
 * saves them. With a warm-up, its sets come first, each with its kilos and
 * reps and a short rest after; "Salta riscaldamento" goes straight to the set. On barbell lifts "Dischi" shows the plates for the kilos.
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
  warmup: warmupProp,
  onSkipExerciseNow,
  onWarmupDone,
  ...rest
}: LoggedRepsViewProps) {
  const { exercise, currentSet, exerciseIndex, weekNumber, onClose, onOpenInfo, onOpenNotes, onSkipExercise, actionsHidden } = rest
  const [value, setValue] = useState(initial)
  const [extra, setExtra] = useState<LoggedSet>(initial)
  // Fixed when the set opens: logging it or turning the warm-up off elsewhere doesn't move it
  const [warmup] = useState<WarmupSet[]>(() => warmupProp ?? [])
  const warmupDoneRef = useRef(onWarmupDone)
  const [step, setStep] = useState<Step>(() => (warmup.length > 0 ? { kind: 'warmup', index: 0 } : { kind: 'main' }))
  const [showPlates, setShowPlates] = useState(false)
  const [askSkipWarmup, setAskSkipWarmup] = useState(false)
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
  /** The lift of a warm-up set: the partner's in a jumpset's shared warm-up */
  const liftOf = (set: WarmupSet | undefined) => set?.lift ?? exercise
  const paired = warmup.some((s) => s.lift)
  /** The first real set, as the warm-up leads to it: "80 kg × 6" */
  const workText = liftSetText(exercise, initial.kg, repsGoal(exercise, currentSet))

  // The first warm-up set says itself (the runner's "Vai!" just before is cut short)
  useEffect(() => {
    if (warmup.length > 0) speak(warmupCue(liftOf(warmup[0]), warmup[0], 0, warmup.length))
    // Once, when the set opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Warm-up set `index`, or the first real set once they're all done */
  const goWarmup = useCallback(
    (index: number) => {
      if (index < warmup.length) {
        setStep({ kind: 'warmup', index })
        speak(warmupCue(warmup[index].lift ?? exercise, warmup[index], index, warmup.length, index === 0 || paired))
      } else {
        setStep({ kind: 'main' })
        speak(getSetStartCue(exercise, currentSet))
        warmupDoneRef.current?.()
      }
      beepStart()
      vibrateShort()
    },
    [warmup, exercise, currentSet, speak, beepStart, vibrateShort, paired],
  )

  const doneWarmup = (index: number) => {
    const rest = warmup[index].restAfter
    if (rest <= 0) {
      goWarmup(index + 1)
      return
    }
    setStep({ kind: 'warmup-rest', index: index + 1, endsAt: Date.now() + rest * 1000, total: rest })
    speak(describeSetRest(rest))
  }

  const skipWarmup = () => {
    setStep({ kind: 'main' })
    speak(getSetStartCue(exercise, currentSet))
    warmupDoneRef.current?.()
  }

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

  // The short timers: a deadline on the clock, so they keep time with the screen off
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (step.kind !== 'rest' && step.kind !== 'warmup-rest') return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t < step.endsAt) return
      if (step.kind === 'rest') goExtra(step.index)
      else goWarmup(step.index)
    }
    const id = setInterval(tick, 200)
    return () => clearInterval(id)
  }, [step, goExtra, goWarmup])

  // The kilos on the bar now, or next during a rest
  const platesKg =
    step.kind === 'extra' || step.kind === 'rest'
      ? extra.kg
      : step.kind === 'warmup' || (step.kind === 'warmup-rest' && step.index < warmup.length)
        ? warmup[step.index].kg
        : value.kg
  const plates = showPlates && <PlatesSheet kg={platesKg} onClose={() => setShowPlates(false)} />

  if (step.kind === 'warmup') {
    const last = step.index + 1 === warmup.length
    const closeThen = (go: () => void) => {
      setAskSkipWarmup(false)
      go()
    }
    const set = warmup[step.index]
    const lift = liftOf(set)
    return (
      <>
        <ActiveExerciseScreen
          title={lift.name}
          exerciseIndex={exerciseIndex}
          weekNumber={weekNumber}
          onClose={onClose}
          onOpenInfo={onOpenInfo}
          actionsHidden={actionsHidden}
          progress={{
            total: exercise.sets,
            current: currentSet,
            state: 'active',
            warmup: { total: warmup.length, current: step.index + 1 },
          }}
          contentKey={`${exerciseIndex}-warmup-${step.index}`}
          value={set.reps}
          label="Ripetizioni"
          caption={
            <CaptionParts
              parts={[
                `Riscaldamento ${step.index + 1} di ${warmup.length}`,
                // The first set to come is this lift's, not the partner's
                ...(set.lift ? [] : [`poi ${workText}`]),
              ]}
            />
          }
          compact
          footer={
            <WarmupFooter
              exercise={lift}
              kg={set.kg}
              onShowPlates={lift.equipment === 'barbell' ? () => setShowPlates(true) : undefined}
              onSkip={skipWarmup}
            />
          }
          actions={
            <>
              {/* Set 1 hasn't started: the ▶| skips this warm-up set, the warm-up or the whole lift */}
              <ExerciseNotesButton size="lg" exerciseId={exercise.id} onClick={onOpenNotes} />
              <PrimaryBarButton
                // A new button per warm-up set: each one settles when it shows
                key={`warmup-${step.index}`}
                onClick={() => doneWarmup(step.index)}
                aria-label={`Riscaldamento ${step.index + 1} fatto`}
                settle
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Fatto
              </PrimaryBarButton>
              <SkipExerciseButton
                onClick={() => (onSkipExerciseNow ? setAskSkipWarmup(true) : (onSkipWholeExercise ?? onSkipExercise)())}
              />
            </>
          }
        />
        {plates}
        <SkipConfirmDialog
          open={askSkipWarmup}
          title="Cosa salti?"
          message={
            last
              ? "Il riscaldamento, per partire dalla serie 1, o tutto l'esercizio."
              : `Solo il riscaldamento ${step.index + 1} di ${warmup.length}, tutto il riscaldamento o tutto l'esercizio.`
          }
          confirmLabel="Tutto l'esercizio"
          secondary={
            last
              ? { label: 'Solo il riscaldamento', onClick: () => closeThen(skipWarmup) }
              : [
                  { label: 'Solo questo riscaldamento', onClick: () => closeThen(() => goWarmup(step.index + 1)) },
                  { label: 'Tutto il riscaldamento', onClick: () => closeThen(skipWarmup) },
                ]
          }
          onConfirm={() => closeThen(() => onSkipExerciseNow?.())}
          onCancel={() => setAskSkipWarmup(false)}
        />
      </>
    )
  }

  if (step.kind === 'warmup-rest') {
    const next = warmup[step.index]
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
          progress={{
            total: exercise.sets,
            current: currentSet,
            state: 'active',
            warmup: { total: warmup.length, current: step.index + 1, resting: true },
          }}
          contentKey={`${exerciseIndex}-warmup-rest-${step.index}`}
          timer={{ kind: 'rest', remaining, total: step.total, running: true }}
          caption={
            <CaptionParts
              parts={
                next
                  ? [
                      `Poi riscaldamento ${step.index + 1} di ${warmup.length}`,
                      `${paired ? `${liftOf(next).name} ` : ''}${warmupKgText(liftOf(next), next.kg)} × ${next.reps}`,
                    ]
                  : [`Poi serie ${currentSet}`, workText]
              }
            />
          }
          actions={
            <>
              <PrimaryBarButton onClick={() => goWarmup(step.index)} aria-label="Vai subito">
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
              <ExerciseNotesButton size="lg" exerciseId={exercise.id} onClick={onOpenNotes} />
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
              <SkipExerciseButton onClick={onSkipWholeExercise ?? onSkipExercise} />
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
      className="flex h-[60px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[22px] border-[3px] border-line bg-surface px-4 font-bold shadow-[4px_4px_0_var(--color-shadow)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
    >
      Dischi
    </button>
  )
}

/**
 * Caption parts joined by " · ": a narrow screen breaks the line between two,
 * never inside one, and the dot stays at the end of the first line
 */
function CaptionParts({ parts }: { parts: string[] }) {
  return parts.map((part, i) => (
    <span key={i}>
      <span className="whitespace-nowrap">
        {part}
        {i < parts.length - 1 && ' ·'}
      </span>
      {i < parts.length - 1 && ' '}
    </span>
  ))
}
