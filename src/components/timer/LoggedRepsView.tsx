import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react'
import type { LoggedSet } from '../../types'
import RepsExerciseView from './RepsExerciseView'
import ExerciseNotesButton from './ExerciseNotesButton'
import { PrimaryBarButton, SkipExerciseButton } from './ActiveExerciseScreen'
import SetStage, { ContextLine, PlatesPill, SkipWarmupPill } from './SetStage'
import RestScreen from './RestScreen'
import RepsControl from './RepsControl'
import WeightControl from './WeightControl'
import { nextUpLift } from '../../utils/nextUp'
import PlatesSheet from '../pt/PlatesSheet'
import { kgText } from '../../utils/plates'
import NewRecordCelebration from '../pt/NewRecordCelebration'
import { useSetLogStore } from '../../store/useSetLogStore'
import { useSpeech } from '../../hooks/useSpeech'
import { useAudio } from '../../hooks/useAudio'
import { useVibration } from '../../hooks/useVibration'
import { DEFAULT_KG_STEP, detectRecord, liftSetText, repsGoal, type SetRecord } from '../../utils/setLog'
import { extraLabel, extraPlan, suggestExtra } from '../../utils/extraSets'
import { describeDuration, describeSetRest } from '../../utils/voiceCues'
import { getSetStartCue } from '../../utils/sides'
import { warmupCue, type WarmupSet } from '../../utils/liftWarmup'
import SkipConfirmDialog from './SkipConfirmDialog'

type Step =
  /** Warm-up set `index` (0-based), before the first real set */
  | { kind: 'warmup'; index: number }
  /** The rest after a warm-up set; `index` is what follows (the warm-up's length: the first real set) */
  | { kind: 'warmup-rest'; index: number; endsAt: number; total: number }
  | { kind: 'main' }
  /** The short rest before drop or mini-set `index`, after the set (or drop) `after` */
  | { kind: 'rest'; index: number; endsAt: number; after: LoggedSet }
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
  /** What follows this set in a jumpset, e.g. "poi Spinte con manubri" */
  then?: string
  /** The × during a drop or mini-set: the set is already logged, only the whole exercise can go */
  onSkipWholeExercise?: () => void
  /** Warm-up sets to do before this set (the first one), lighter going up; not logged as sets */
  warmup?: WarmupSet[]
  /**
   * A warm-up set changed with − and + is done: the lift's warm-up as it is
   * now (the partner's in a jumpset's shared warm-up), to start from next
   * time. `workKg`: the kilos of the first set it led to, once logged
   */
  onWarmupEdit?: (partner: boolean, sets: LoggedSet[], workKg?: number) => void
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
 * reps (− and + change them, and the lift remembers them for next time)
 * and a short rest after; "Salta riscaldamento" goes straight to the set. On barbell lifts "Dischi" shows the plates for the kilos.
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
  onWarmupEdit,
  ...rest
}: LoggedRepsViewProps) {
  const { exercise, currentSet, exerciseIndex, weekNumber, onClose, onOpenInfo, onOpenNotes, onSkipExercise, actionsHidden } = rest
  const [value, setValue] = useState(initial)
  const [extra, setExtra] = useState<LoggedSet>(initial)
  // Fixed when the set opens: logging it or turning the warm-up off elsewhere doesn't move it;
  // − and + change its kilos and reps
  const [warmup, setWarmup] = useState<WarmupSet[]>(() => warmupProp ?? [])
  const proposedRef = useRef(warmup)
  /** The lifts whose warm-up was changed: the own one (false) and the partner's (true) */
  const editedRef = useRef(new Set<boolean>())
  const warmupDoneRef = useRef(onWarmupDone)
  const [step, setStep] = useState<Step>(() => (warmup.length > 0 ? { kind: 'warmup', index: 0 } : { kind: 'main' }))
  const [showPlates, setShowPlates] = useState(false)
  const [askSkipWarmup, setAskSkipWarmup] = useState(false)
  // The step picked for this lift wins over the program's
  const pickedStep = useSetLogStore((s) => (exercise.track ? s.kgSteps?.[exercise.track] : undefined))
  const setKgStep = useSetLogStore((s) => s.setKgStep)
  const liftStep = pickedStep ?? kgStep
  const changeStep = exercise.track ? (next: number) => setKgStep(exercise.track!, next) : undefined
  // The partner's step, for its sets of a jumpset's shared warm-up
  const partnerTrack = warmup.find((s) => s.lift)?.lift?.track
  const partnerPicked = useSetLogStore((s) => (partnerTrack ? s.kgSteps?.[partnerTrack] : undefined))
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

  /** Changes warm-up set `index`'s kilos or reps */
  const editWarmup = (index: number, change: Partial<LoggedSet>) =>
    setWarmup((sets) => sets.map((s, i) => (i === index ? { ...s, ...change } : s)))

  /** A warm-up set back as it was proposed: one skipped on its own isn't remembered changed */
  const resetWarmup = (index: number) => editWarmup(index, { kg: proposedRef.current[index].kg, reps: proposedRef.current[index].reps })

  /** The sets of the own lift's warm-up (or the partner's) */
  const liftSets = (partner: boolean) => warmup.filter((s) => !!s.lift === partner).map(({ kg, reps }) => ({ kg, reps }))

  const doneWarmup = (index: number) => {
    const set = warmup[index]
    const proposed = proposedRef.current[index]
    if (set.kg !== proposed.kg || set.reps !== proposed.reps) {
      const partner = !!set.lift
      editedRef.current.add(partner)
      onWarmupEdit?.(partner, liftSets(partner))
    }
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
      setStep({ kind: 'rest', index, endsAt: Date.now() + plan.restSeconds * 1000, after: previousRef.current })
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
    // The warm-up changed by hand belongs to the kilos actually lifted
    if (editedRef.current.has(false) && value.kg !== initial.kg) onWarmupEdit?.(false, liftSets(false), value.kg)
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
    const own = !set.lift
    return (
      <>
        <SetStage
          tone="warmup"
          exerciseIndex={exerciseIndex}
          title={lift.name}
          onClose={onClose}
          headerLabel={weekNumber != null ? `Settimana ${weekNumber}` : undefined}
          onOpenInfo={onOpenInfo}
          actionsHidden={actionsHidden}
          bar={{
            total: exercise.sets,
            current: currentSet,
            warmup: { total: warmup.length, current: step.index + 1 },
            label: `Riscaldamento ${step.index + 1} di ${warmup.length}`,
          }}
          contentKey={`${exerciseIndex}-warmup-${step.index}`}
          markerLift={120}
          bottom={<SkipWarmupPill onClick={skipWarmup} />}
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
        >
          {/* Changed by hand, the warm-up is remembered for the lift */}
          <RepsControl value={set.reps} onChange={(reps) => editWarmup(step.index, { reps })} />
          <div className="mt-7 flex w-full justify-center short:mt-4 tiny:mt-3" data-testid="warmup-load">
            <WeightControl
              tone="warmup"
              exercise={lift}
              kg={set.kg}
              onChange={(kg) => editWarmup(step.index, { kg })}
              step={own ? liftStep : (partnerPicked ?? lift.kgStep ?? DEFAULT_KG_STEP)}
              onStepChange={own ? changeStep : partnerTrack ? (next) => setKgStep(partnerTrack, next) : undefined}
              ownStep={own ? kgStep : (lift.kgStep ?? DEFAULT_KG_STEP)}
            />
          </div>
          {/* Side by side on a short phone, one under the other with room */}
          <div className="mt-7 flex w-full flex-col items-center gap-2 short:mt-5 short:flex-row short:justify-center short:gap-0 short:px-5">
            {/* The first set to come is this lift's, not the partner's */}
            {!set.lift && <ContextLine testId="warmup-then">Poi: {workText}</ContextLine>}
            {lift.equipment === 'barbell' && <PlatesPill onClick={() => setShowPlates(true)} />}
          </div>
        </SetStage>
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
                  {
                    label: 'Solo questo riscaldamento',
                    onClick: () =>
                      closeThen(() => {
                        resetWarmup(step.index)
                        goWarmup(step.index + 1)
                      }),
                  },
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
    const done = warmup[step.index - 1]
    const doneLift = liftOf(done)
    // `now` ticks: at the start it is a moment behind
    const remaining = Math.min(done.restAfter, Math.max(0, (step.endsAt - now) / 1000))
    return (
      <>
        <RestScreen
          exerciseIndex={exerciseIndex}
          onClose={onClose}
          actionsHidden={actionsHidden}
          saved={{ name: doneLift.name, text: `riscaldamento ${step.index} · ${liftSetText(doneLift, done.kg, done.reps)}` }}
          remaining={remaining}
          total={step.total}
          next={
            next
              ? nextUpLift(liftOf(next), `Riscaldamento ${step.index + 1} di ${warmup.length}`, next.kg, next.reps)
              : nextUpLift(exercise, `Serie ${currentSet} di ${exercise.sets}`, initial.kg, repsGoal(exercise, currentSet))
          }
          contentKey={`${exerciseIndex}-warmup-rest-${step.index}`}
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
    const remaining = Math.min(total, Math.max(0, (step.endsAt - now) / 1000))
    const done = step.index === 1 ? `serie ${currentSet}` : extraLabel(plan.kind, step.index - 1, plan.count).toLowerCase()
    return (
      <>
        <RestScreen
          exerciseIndex={exerciseIndex}
          onClose={onClose}
          actionsHidden={actionsHidden}
          saved={{ name: exercise.name, text: `${done} · ${liftSetText(exercise, step.after.kg, step.after.reps)}` }}
          remaining={remaining}
          total={total}
          next={nextUpLift(exercise, extraLabel(plan.kind, step.index, plan.count), extra.kg, extra.reps)}
          contentKey={`${exerciseIndex}-extra-rest-${currentSet}-${step.index}`}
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
    const label = extraLabel(plan.kind, step.index, plan.count)
    return (
      <>
        <RepsExerciseView
          {...rest}
          setLabel={label}
          contentKey={`${exerciseIndex}-extra-${currentSet}-${step.index}`}
          captionExtra={`Fino a cedimento · ${plan.kind === 'drop' ? 'peso più basso, stesse rep' : 'stesso peso'}`}
          log={{
            value: extra,
            onChange: setExtra,
            kgStep: liftStep,
            onKgStepChange: changeStep,
            ownKgStep: kgStep,
            onShowPlates: isBarbell ? () => setShowPlates(true) : undefined,
          }}
          onSetDone={() => doneExtra(step.index)}
          actions={
            <>
              <ExerciseNotesButton size="lg" exerciseId={exercise.id} onClick={onOpenNotes} />
              <PrimaryBarButton
                // A new button per drop: each one settles when it shows
                key={`extra-${step.index}`}
                onClick={() => doneExtra(step.index)}
                aria-label={`${label} fatto`}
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
        lastTime={hint}
        log={{
          value,
          onChange: setValue,
          kgStep: liftStep,
          onKgStepChange: changeStep,
          ownKgStep: kgStep,
          onShowPlates: isBarbell ? () => setShowPlates(true) : undefined,
        }}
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
