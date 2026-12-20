import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { CompletedExercise, Exercise, LoggedSet, SetLogEntry } from '../../types'
import ExercisePreview from './ExercisePreview'
import WorkoutComplete from './WorkoutComplete'
import HangRecordCelebration from './HangRecordCelebration'
import RepsExerciseView from './RepsExerciseView'
import LoggedRepsView from './LoggedRepsView'
import { useSetLogStore } from '../../store/useSetLogStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import { useLiftWarmupStore } from '../../store/useLiftWarmupStore'
import {
  DEFAULT_KG_STEP,
  formatSets,
  getTrackHistory,
  liftSetText,
  loggedSets,
  repsGoal,
  setLogEntryId,
  detectStall,
  suggestSet,
  recordHistory,
  recordsOpen,
} from '../../utils/setLog'
import LastSetSheet from './LastSetSheet'
import {
  formatWarmup,
  liftedInKg,
  pairWarmups,
  warmedUpBy,
  warmupSets,
  type WarmupSet,
} from '../../utils/liftWarmup'
import { buildSessionReport } from '../../utils/sessionReport'
import { JUMPSET_REST, jumpsetRestText } from '../../utils/jumpset'
import { nextUpLift, type NextUp } from '../../utils/nextUp'
import { findHangRecords } from '../../utils/hangLoad'
import TimedExerciseView from './TimedExerciseView'
import SkipConfirmDialog from './SkipConfirmDialog'
import ExerciseInfoModal from './ExerciseInfoModal'
import ExerciseNotesModal from './ExerciseNotesModal'
import { useWorkoutFlow, type WorkoutResumeState } from './useWorkoutFlow'

export interface WorkoutProgress {
  exercisesCompleted: number
  exercisesTotal: number
  duration: number
  /** Seconds spent hanging: the work phase of timed exercises, as it really went */
  hangSeconds: number
  skippedExercises: string[]
  /** The exercises done to the end, with their sets and load */
  exercises: CompletedExercise[]
}

/** Where to pick the session up again, or `null` when there is nothing to resume. */
export type WorkoutCheckpoint = WorkoutResumeState | null

interface WorkoutRunnerProps {
  exercises: Exercise[]
  dayTitle: string
  weekNumber?: number
  /**
   * Navigation bar shown when there is no exercise to run. The preview, the
   * in-progress views and the final screen carry their own close/audio buttons.
   */
  header?: ReactNode
  /**
   * Called after every exercise ends (done or skipped) so progress survives a
   * crash. `finished` is true once the final screen is reached.
   */
  onProgress?: (data: WorkoutProgress, finished: boolean) => void
  /** Progress to restore when resuming an interrupted session. */
  initialState?: WorkoutResumeState
  /** Called whenever the resume point moves (set done, exercise done/skipped). */
  onCheckpoint?: (checkpoint: WorkoutCheckpoint) => void
  onComplete: (
    data: WorkoutProgress & {
      note: string
      feeling: 1 | 2 | 3 | 4 | 5
    },
  ) => void
  onExit: () => void
  /**
   * Set log for exercises with a `track`: after each set you write kg and
   * reps. `runId` names this run (its entries), `onLogSet` saves a set.
   */
  /** Shown on the final screen (the last session of the week in PT mode: "Condividi settimana") */
  completeExtra?: ReactNode
  /**
   * The heaviest total ever hung on each grip in the other sessions (see
   * bestHangTotals): a grip of this run that beats it gets "Nuovo record" at the end
   */
  hangBest?: ReadonlyMap<string, number>
  /** The milestone stamp (50, 100, 200 sessions): over the final screen once the hang records are seen */
  milestone?: ReactNode
  setLog?: {
    runId: string
    /** The run's day (YYYY-MM-DD): a resumed run keeps the day it started */
    date: string
    onLogSet: (exercise: Exercise, setNumber: number, set: LoggedSet) => void
    /** Saves a drop or rest-pause mini-set (`index`, 1-based) done after set `setNumber` */
    onLogExtra: (exercise: Exercise, setNumber: number, index: number, set: LoggedSet) => void
    /**
     * The load the card planned for a past entry's lift in its week, so the
     * kilos start from last time unless the coach changed them since
     */
    plannedKg?: (entry: SetLogEntry) => number | undefined
    /** False in a deload week: staying at the same kilos is the point, no "Fermo da 3 volte" */
    stallAdvice?: boolean
  }
}

export default function WorkoutRunner({
  exercises: planned,
  dayTitle,
  weekNumber,
  header,
  onProgress,
  initialState,
  onCheckpoint,
  onComplete,
  onExit,
  completeExtra,
  hangBest,
  milestone,
  setLog,
}: WorkoutRunnerProps) {
  // "Correggi la serie": the set it was opened on, as logged and as being changed
  const [fix, setFix] = useState<SetFix | null>(null)
  // The rest ends with the sheet still open (its time ran out): the numbers
  // changed in it are kept before the next set starts from them, and it goes
  const keepFix = () => {
    if (!fix) return
    if (setLog && (fix.draft.kg !== fix.initial.kg || fix.draft.reps !== fix.initial.reps))
      setLog.onLogSet(fix.exercise, fix.set, fix.draft)
    setFix(null)
  }
  const flow = useWorkoutFlow({ exercises: planned, initialState, onSetRestEnd: keepFix })
  const logEntries = useSetLogStore((s) => s.entries)
  const noWarmup = useLiftWarmupStore((s) => s.off)
  // Lifts already warmed up with their jumpset partner in this run: marked
  // once that shared warm-up is over, not when it starts (the partner skipped
  // whole in the middle of it leaves the lift its own warm-up)
  const [pairWarmed, setPairWarmed] = useState<ReadonlySet<number>>(() => new Set())
  const markPairWarmed = useCallback(
    (index: number) => setPairWarmed((s) => (s.has(index) ? s : new Set(s).add(index))),
    [],
  )
  const setWarmup = useLiftWarmupStore((s) => s.setWarmup)
  const savedWarmups = useLiftWarmupStore((s) => s.saved)
  const saveWarmup = useLiftWarmupStore((s) => s.saveWarmup)
  // Lifts whose warm-up was switched back on in this run's preview although
  // an earlier lift had already warmed their muscles up (by track)
  const [warmAnyway, setWarmAnyway] = useState<ReadonlySet<string>>(() => new Set())
  const barKg = useSettingsStore((s) => s.barKg)
  const kgSteps = useSetLogStore((s) => s.kgSteps)
  // The first set's kilos picked in the preview for a lift with none on the
  // card and no history (by track): the set log keeps them once it's logged
  const [startKg, setStartKg] = useState<Readonly<Record<string, number>>>({})
  const {
    phase,
    exercise,
    exerciseIndex,
    currentSet,
    currentRep,
    wasPausedPhase,
    pendingAutoStartSeconds,
    timer,
    startExercise,
    skipExercise,
    finishExerciseEarly,
    skipTimer,
    extendRest,
    pauseTimer,
    resumeTimer,
    repsSetDone,
    skipSet,
    setsSkipped,
    pauseForInfo,
    resumeFromInfo,
    completedExercises,
    exerciseLog,
    finalDuration,
    finalHangSeconds,
    getElapsedSeconds,
    getHangSeconds,
    skippedExercises,
    skipExerciseCompleteWait,
    resumePoint,
    overrides,
    jumpsetDone,
    jumpsetPartner,
    pendingStep,
    alternatives,
    usingAlternative,
    toggleAlternative,
    loadAdjust,
    changeLoad,
  } = flow
  // The session as it is run, with any "oppure" picked
  const exercises = flow.exercises

  const onProgressRef = useRef(onProgress)
  const onCheckpointRef = useRef(onCheckpoint)
  useEffect(() => {
    onProgressRef.current = onProgress
    onCheckpointRef.current = onCheckpoint
  }, [onProgress, onCheckpoint])

  const isWorkoutComplete = phase === 'workout_complete'
  const processedExercises = completedExercises + skippedExercises.length

  // Hangboard records, celebrated one after the other on the final screen
  const hangRecords = useMemo(
    () => (isWorkoutComplete && hangBest ? findHangRecords(exerciseLog, hangBest) : []),
    [isWorkoutComplete, hangBest, exerciseLog],
  )
  const [hangRecordsSeen, setHangRecordsSeen] = useState(0)
  const hangRecord = hangRecords[hangRecordsSeen]

  // Checkpoint after each finished/skipped exercise, and once more on the
  // final screen (with the final duration) before the feedback is entered.
  useEffect(() => {
    if (processedExercises === 0) return
    onProgressRef.current?.(
      {
        exercisesCompleted: completedExercises,
        exercisesTotal: exercises.length,
        duration: isWorkoutComplete ? finalDuration : getElapsedSeconds(),
        hangSeconds: isWorkoutComplete ? finalHangSeconds : getHangSeconds(),
        skippedExercises,
        exercises: exerciseLog,
      },
      isWorkoutComplete,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processedExercises, isWorkoutComplete])

  // Save the resume point whenever it moves. Nothing is saved until the
  // session has actually progressed past the very first set, or logged a
  // set of it: a reload in the first set's drops or record would otherwise
  // start a new run and leave that set as a run of its own.
  const resumeExerciseIndex = resumePoint?.exerciseIndex
  const resumeSet = resumePoint?.currentSet
  const loggedInRun = setLog != null && logEntries.some((e) => e.runId === setLog.runId)
  useEffect(() => {
    if (resumeExerciseIndex === undefined || resumeSet === undefined) {
      onCheckpointRef.current?.(null)
      return
    }
    if (resumeExerciseIndex === 0 && resumeSet === 1 && processedExercises === 0 && !loggedInRun)
      return
    onCheckpointRef.current?.({
      exerciseIndex: resumeExerciseIndex,
      currentSet: resumeSet,
      overrides,
      skippedExercises,
      completedExercises,
      elapsedSeconds: getElapsedSeconds(),
      jumpsetDone,
      alternatives,
      hangSeconds: getHangSeconds(),
      exercises: exerciseLog,
      loadAdjust,
      setsSkipped,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeExerciseIndex, resumeSet, processedExercises, loggedInRun, loadAdjust, setsSkipped])

  // "set": the × of a reps set, which can skip just that set
  const [showSkipConfirm, setShowSkipConfirm] = useState<false | 'exercise' | 'set'>(false)
  const [showFinishConfirm, setShowFinishConfirm] = useState(false)
  const [showInfo, setShowInfo] = useState(false)

  const openInfo = useCallback(() => {
    pauseForInfo()
    setShowInfo(true)
  }, [pauseForInfo])

  const closeInfo = useCallback(() => {
    setShowInfo(false)
    resumeFromInfo()
  }, [resumeFromInfo])

  // The notes sheet belongs to the exercise it was opened on. Closed and reopened
  // on the same exercise it keeps a half-written note; opened on another one it
  // starts empty (keyed by id). Notes are written mid-set, so the timer keeps
  // running (unlike the info sheet): when the exercise ends with the sheet open,
  // the sheet stays up over the next screen and still saves to its own exercise.
  const [notes, setNotes] = useState<{ open: boolean; exerciseId: string; exerciseName: string } | null>(null)
  const showNotes = notes?.open ?? false
  const exerciseId = exercise?.id
  const exerciseName = exercise?.name
  const openNotes = useCallback(() => {
    if (exerciseId === undefined || exerciseName === undefined) return
    setNotes({ open: true, exerciseId, exerciseName })
  }, [exerciseId, exerciseName])
  const closeNotes = useCallback(() => setNotes((n) => (n ? { ...n, open: false } : n)), [])

  const confirmSkip = useCallback(() => {
    setShowSkipConfirm(false)
    skipExercise()
  }, [skipExercise])

  const confirmSkipSet = useCallback(() => {
    setShowSkipConfirm(false)
    skipSet()
  }, [skipSet])

  const confirmFinish = useCallback(() => {
    setShowFinishConfirm(false)
    finishExerciseEarly()
  }, [finishExerciseEarly])

  const handleSave = useCallback(
    (note: string, feeling: 1 | 2 | 3 | 4 | 5) => {
      onComplete({
        exercisesCompleted: completedExercises,
        exercisesTotal: exercises.length,
        duration: finalDuration,
        hangSeconds: finalHangSeconds,
        skippedExercises,
        exercises: exerciseLog,
        note,
        feeling,
      })
    },
    [
      onComplete,
      completedExercises,
      exercises.length,
      finalDuration,
      finalHangSeconds,
      skippedExercises,
      exerciseLog,
    ],
  )

  const notesSheet = notes && (
    <ExerciseNotesModal
      key={notes.exerciseId}
      open={notes.open}
      exerciseId={notes.exerciseId}
      exerciseName={notes.exerciseName}
      onClose={closeNotes}
    />
  )
  // Every screen gets the sheet as its second child, so React keeps it (and its draft) across phases;
  // a celebration over the screen comes after it
  const withNotes = (screen: ReactNode, overlay?: ReactNode) => (
    <>
      {screen}
      {notesSheet}
      {overlay}
    </>
  )

  const shell = (content: ReactNode) => (
    <>
      {header}
      <div className="flex-1 min-h-0 flex items-center justify-center">
        {content}
      </div>
    </>
  )

  if (phase === 'workout_complete') {
    return withNotes(
      <WorkoutComplete
        dayTitle={dayTitle}
        weekNumber={weekNumber}
        exercisesCompleted={completedExercises}
        exercisesTotal={exercises.length}
        duration={finalDuration}
        hangSeconds={finalHangSeconds}
        weekDone={completeExtra}
        lifts={
          setLog
            ? buildSessionReport(
                logEntries,
                setLog.runId,
                // Both lifts of an "oppure", whichever was done: the planned
                // list holds each with its alternative (the run's list only the one picked)
                planned.flatMap((e) => [e, e.alternative]).filter((e): e is Exercise => e?.track != null),
              )
            : undefined
        }
        setsLogged={
          setLog && exercises.some((e) => e.track)
            ? logEntries
                .filter((e) => e.runId === setLog.runId)
                .reduce((n, e) => n + loggedSets(e).length, 0)
            : undefined
        }
        skippedExercises={skippedExercises}
        onSave={handleSave}
        onClose={onExit}
      />,
      // One poster at a time: the records first, then the milestone
      hangRecord ? (
        <HangRecordCelebration
          key={hangRecord.name}
          record={hangRecord}
          onClose={() => setHangRecordsSeen((n) => n + 1)}
        />
      ) : (
        milestone
      ),
    )
  }

  const historyOf = (ex: Exercise) =>
    ex.track && setLog ? getTrackHistory(logEntries, ex.track, setLog.runId) : []

  /** This run's entry of a lift, if it has logged a set yet */
  const thisRunOf = (ex: Exercise) =>
    ex.track && setLog ? logEntries.find((e) => e.id === setLogEntryId(ex.track!, setLog.runId)) : undefined

  /**
   * What the set log starts from for set `set` of a lift: this run, else last
   * time, else the card, else the kilos picked in the preview
   */
  const suggestionFor = (ex: Exercise, set: number) => {
    const last = historyOf(ex)[0]
    const picked = ex.track != null && ex.targetKg == null ? startKg[ex.track] : undefined
    const card = picked != null ? { ...ex, targetKg: picked } : ex
    return suggestSet(card, set, thisRunOf(ex), last, last && setLog?.plannedKg?.(last))
  }

  /** A lift in kilos about to start with nothing to start from: no kilos on the card, never done */
  const needsStartKg = (ex: Exercise) =>
    !!ex.track &&
    !!setLog &&
    liftedInKg(ex) &&
    ex.targetKg == null &&
    historyOf(ex).length === 0 &&
    !thisRunOf(ex)?.sets.some((s) => s != null)

  /**
   * The warm-up sets before a lift's first set, from the kilos it starts
   * with: none once that set is logged (a run picked up again), or when the
   * lift's warm-up is turned off
   */
  const warmupFor = (ex: Exercise) => {
    if (!ex.track || !setLog || thisRunOf(ex)?.sets[0]) return []
    const first = suggestionFor(ex, 1)
    return warmupSets(ex, first.kg, first.reps, barKg, savedWarmups[ex.track])
  }

  /**
   * The warm-up before the set starting now: a lift whose jumpset partner
   * hasn't started warms up together with it, a set each (`partner`: its
   * index); once that warm-up is over the partner starts with none of its own
   */
  /** The lifts done in this run so far (a set at least), as run: with the "oppure" if picked */
  const doneLifts = exerciseLog.flatMap((done) => {
    if (done.setsDone <= 0) return []
    const lift =
      exercises.find((e) => e.id === done.exerciseId) ??
      planned.map((e) => (e.alternative?.id === done.exerciseId ? e.alternative : e)).find((e) => e.id === done.exerciseId)
    return lift ? [lift] : []
  })

  /** The lift done earlier that warmed up this one's muscles, unless its warm-up was asked for anyway */
  const warmFrom = (ex: Exercise) => (ex.track && !warmAnyway.has(ex.track) ? warmedUpBy(ex, doneLifts) : null)

  /** Whether a lift warms up: not when switched off, nor when its muscles are already warm */
  const warmupOn = (ex: Exercise) => !!ex.track && !noWarmup.includes(ex.track) && !warmFrom(ex)

  /**
   * The preview's switch: off for the lift (remembered), or on; a lift that
   * was already warm is turned on for this run only
   */
  const toggleWarmup = (ex: Exercise, track: string, on: boolean) => {
    const warm = warmedUpBy(ex, doneLifts) != null
    if (on) {
      if (warm && warmAnyway.has(track)) {
        setWarmAnyway((s) => {
          const next = new Set(s)
          next.delete(track)
          return next
        })
      } else setWarmup(track, false)
      return
    }
    if (noWarmup.includes(track)) setWarmup(track, true)
    if (warm) setWarmAnyway((s) => new Set(s).add(track))
  }

  const warmupNow = (ex: Exercise, index: number): { sets: WarmupSet[]; partner?: number } => {
    if (pairWarmed.has(index)) return { sets: [] }
    const own = warmupOn(ex) ? warmupFor(ex) : []
    const partnerIndex = jumpsetPartner != null && (jumpsetDone[jumpsetPartner] ?? 0) === 0 ? jumpsetPartner : undefined
    const partner = partnerIndex != null ? exercises[partnerIndex] : undefined
    const theirs = partner && warmupOn(partner) ? warmupFor(partner) : []
    if (partnerIndex == null || !partner || theirs.length === 0) return { sets: own }
    return { sets: pairWarmups(own, theirs, partner), partner: partnerIndex }
  }

  if (phase === 'preview' && exercise) {
    const plannedHere = planned[exerciseIndex]
    const other = plannedHere?.alternative
      ? usingAlternative
        ? plannedHere
        : plannedHere.alternative
      : null
    // The lift starting now and, in a jumpset, its partner if it hasn't started
    const starting = [
      currentSet === 1 ? exerciseIndex : null,
      jumpsetPartner != null && (jumpsetDone[jumpsetPartner] ?? 0) === 0 ? jumpsetPartner : null,
    ]
      .filter((i): i is number => i != null)
      .sort((a, b) => a - b)
    const startKgRows = starting.flatMap((i) => {
      const ex = i === exerciseIndex ? exercise : exercises[i]
      if (!ex.track || !needsStartKg(ex)) return []
      const track = ex.track
      return [
        {
          id: track,
          exercise: ex,
          kg: startKg[track] ?? 0,
          step: kgSteps?.[track] ?? ex.kgStep ?? DEFAULT_KG_STEP,
          onChange: (kg: number) => setStartKg((all) => ({ ...all, [track]: kg })),
        },
      ]
    })
    const warmups = starting
      // A lift that warmed up with its partner already has nothing to show
      .filter((i) => !pairWarmed.has(i))
      .flatMap((i) => {
        const ex = i === exerciseIndex ? exercise : exercises[i]
        const sets = warmupFor(ex)
        if (sets.length === 0 || !ex.track) return []
        const first = suggestionFor(ex, 1)
        const track = ex.track
        const on = warmupOn(ex)
        const warm = noWarmup.includes(track) ? null : warmFrom(ex)
        return [
          {
            id: track,
            name: ex.name,
            plan: formatWarmup(ex, sets),
            then: liftSetText(ex, first.kg, repsGoal(ex, 1)),
            on,
            warmFrom: warm?.name,
            onToggle: () => toggleWarmup(ex, track, on),
          },
        ]
      })
    return withNotes(
      <ExercisePreview
        key={exercise.id}
        warmups={warmups}
        startKg={startKgRows}
        stall={
          exercise.track && setLog && setLog.stallAdvice !== false && liftedInKg(exercise)
            ? detectStall(
                exercise,
                historyOf(exercise),
                kgSteps?.[exercise.track] ?? exercise.kgStep ?? DEFAULT_KG_STEP,
                setLog.plannedKg,
              )
            : null
        }
        lastTime={historyOf(exercise)[0]}
        jumpsetWith={jumpsetPartner != null ? exercises[jumpsetPartner] : undefined}
        jumpsetRest={
          jumpsetPartner != null
            ? jumpsetPartner > exerciseIndex
              ? jumpsetRestText(exercise, exercises[jumpsetPartner])
              : jumpsetRestText(exercises[jumpsetPartner], exercise)
            : undefined
        }
        alternative={
          other ? { name: other.name, active: usingAlternative, onToggle: toggleAlternative } : undefined
        }
        exercise={exercise}
        exerciseIndex={exerciseIndex}
        totalExercises={exercises.length}
        upcomingExercises={exercises.slice(exerciseIndex + 1, exerciseIndex + 4)}
        onStart={startExercise}
        onSkip={skipExercise}
        resumeFromSet={currentSet > 1 ? currentSet : undefined}
        autoStartSeconds={pendingAutoStartSeconds ?? undefined}
        weekNumber={weekNumber}
        onClose={onExit}
      />
    )
  }

  if (!exercise) return withNotes(shell(null))

  const isRepsExercise = exercise.type === 'reps'
  const showRepsView = isRepsExercise && phase === 'hanging'
  const lastTime: SetLogEntry | undefined = historyOf(exercise)[0]
  // Between sets of a lift: the set just logged (to correct it) and the kilos of the next one
  const restPhase = phase === 'paused' ? wasPausedPhase : phase
  const justLogged = restPhase === 'set_rest' && setLog ? thisRunOf(exercise)?.sets[currentSet - 1] : undefined
  const next = pendingStep ?? (currentSet < exercise.sets ? { index: exerciseIndex, set: currentSet + 1 } : null)
  const nextLift = next ? exercises[next.index] : undefined
  const nextKg =
    nextLift?.track && setLog && nextLift.type === 'reps'
      ? ` · ${liftSetText(nextLift, suggestionFor(nextLift, next!.set).kg, repsGoal(nextLift, next!.set))}`
      : ''
  // The "Dopo" card of a lift's rest: the set coming next with its kilos × reps
  // (as its set log will start), just the reps on a lift that isn't logged
  const nextCard: NextUp | null =
    next && nextLift
      ? nextUpLift(
          nextLift,
          `Serie ${next.set} di ${nextLift.sets}`,
          nextLift.type === 'reps' && nextLift.track && setLog ? suggestionFor(nextLift, next.set).kg : null,
          nextLift.type === 'reps' ? repsGoal(nextLift, next.set) : null,
        )
      : null
  // The warm-up of a lift's first set, fixed when the set opens (LoggedRepsView keeps the first one it gets)
  const warmup = showRepsView && setLog && currentSet === 1 ? warmupNow(exercise, exerciseIndex) : undefined
  const warmedWith = warmup?.partner
  // In a jumpset a minute's rest comes before the partner, unless the lift rests 0 seconds
  const restsBeforePartner = Math.min(JUMPSET_REST, exercise.restBetweenSets) > 0

  return withNotes(
    <>
      {showRepsView && exercise.track && setLog ? (
        <LoggedRepsView
          key={`${exerciseIndex}-${currentSet}`}
          initial={suggestionFor(exercise, currentSet)}
          warmup={warmup?.sets}
          onWarmupDone={warmedWith != null ? () => markPairWarmed(warmedWith) : undefined}
          onWarmupEdit={(partner, sets, workKg) => {
            const lift = partner && warmedWith != null ? exercises[warmedWith] : exercise
            if (!lift.track) return
            saveWarmup(lift.track, { workKg: workKg ?? suggestionFor(lift, 1).kg, sets })
          }}
          hint={lastTimeHint(exercise, lastTime?.sets, currentSet)}
          kgStep={exercise.kgStep ?? DEFAULT_KG_STEP}
          history={
            // No records yet in a lift's first days: an empty history beats nothing
            recordsOpen(logEntries, exercise.track, setLog.date)
              ? recordHistory(logEntries, exercise.track, setLog.runId, currentSet)
              : []
          }
          onLog={(set) => setLog.onLogSet(exercise, currentSet, set)}
          onLogExtra={(index, set) => setLog.onLogExtra(exercise, currentSet, index, set)}
          then={
            jumpsetPartner != null &&
            jumpsetPartner > exerciseIndex &&
            (jumpsetDone[jumpsetPartner] ?? 0) < (exercises[jumpsetPartner]?.sets ?? 0)
              ? `poi ${restsBeforePartner ? '' : 'subito '}${exercises[jumpsetPartner].name}`
              : undefined
          }
          exercise={exercise}
          exerciseIndex={exerciseIndex}
          weekNumber={weekNumber}
          currentSet={currentSet}
          onSetDone={repsSetDone}
          onSkipExercise={() => setShowSkipConfirm(exercise.sets > 1 ? 'set' : 'exercise')}
          onSkipWholeExercise={() => setShowSkipConfirm('exercise')}
          onSkipExerciseNow={skipExercise}
          onOpenInfo={openInfo}
          onOpenNotes={openNotes}
          onClose={onExit}
          actionsHidden={showInfo}
        />
      ) : showRepsView ? (
        <RepsExerciseView
          exercise={exercise}
          exerciseIndex={exerciseIndex}
          weekNumber={weekNumber}
          currentSet={currentSet}
          onSetDone={repsSetDone}
          onSkipExercise={() => setShowSkipConfirm(exercise.sets > 1 ? 'set' : 'exercise')}
          onOpenInfo={openInfo}
          onOpenNotes={openNotes}
          onClose={onExit}
          actionsHidden={showInfo}
        />
      ) : (
        <TimedExerciseView
          exercise={exercise}
          exerciseIndex={exerciseIndex}
          weekNumber={weekNumber}
          phase={phase}
          wasPausedPhase={wasPausedPhase}
          currentSet={currentSet}
          currentRep={currentRep}
          timeRemaining={timer.timeRemaining}
          timerDuration={timer.duration}
          onPause={pauseTimer}
          onResume={resumeTimer}
          onSkipTimer={skipTimer}
          onExtendRest={extendRest}
          onSkipExercise={() => setShowSkipConfirm('exercise')}
          onFinishExercise={() => setShowFinishConfirm(true)}
          onOpenInfo={openInfo}
          onOpenNotes={openNotes}
          onClose={onExit}
          actionsHidden={showInfo}
          loadAdjust={loadAdjust[exerciseIndex] ?? 0}
          onChangeLoad={changeLoad}
          nextUp={
            next && (pendingStep || nextKg)
              ? next.index === exerciseIndex
                ? `Poi: serie ${next.set}${nextKg}`
                : `Poi: ${exercises[next.index].name} · serie ${next.set}${nextKg}`
              : undefined
          }
          nextCard={isRepsExercise ? nextCard : undefined}
          lastSet={
            justLogged && exercise.track
              ? {
                  name: exercise.name,
                  text: `serie ${currentSet} · ${liftSetText(exercise, justLogged.kg, justLogged.reps)}`,
                  onEdit: () =>
                    setFix({ exercise, index: exerciseIndex, set: currentSet, initial: justLogged, draft: justLogged }),
                }
              : undefined
          }
        />
      )}

      <AnimatePresence>
        {phase === 'exercise_complete' && (
          <motion.button
            key="complete-overlay"
            type="button"
            onClick={skipExerciseCompleteWait}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 w-full h-full bg-transparent flex items-end justify-center pb-10 outline-none cursor-pointer"
            aria-label="Passa al prossimo esercizio"
          >
            <motion.span
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-xs font-bold uppercase tracking-widest text-ink-muted bg-surface/80 border-[1.5px] border-dashed border-line/60 px-3 py-1.5 rounded-full pointer-events-none"
            >
              Tocca per continuare
            </motion.span>
          </motion.button>
        )}
      </AnimatePresence>

      <SkipConfirmDialog
        open={showSkipConfirm !== false}
        onConfirm={confirmSkip}
        onCancel={() => setShowSkipConfirm(false)}
        {...(showSkipConfirm === 'set' && {
          title: 'Cosa salti?',
          message: `Solo la serie ${currentSet} di ${exercise.sets}, o tutto l'esercizio. Una serie saltata non conta tra quelle fatte.`,
          confirmLabel: "Tutto l'esercizio",
          secondary: { label: 'Solo questa serie', onClick: confirmSkipSet },
        })}
      />

      <SkipConfirmDialog
        open={showFinishConfirm}
        title="Esercizio finito?"
        message="Le serie rimanenti non servono: l'esercizio verrà segnato come completato."
        confirmLabel="Completato"
        tone="positive"
        onConfirm={confirmFinish}
        onCancel={() => setShowFinishConfirm(false)}
      />

      {/* Only over the rest of the set it was opened on */}
      {fix && fix.index === exerciseIndex && fix.set === currentSet && justLogged && setLog && (
        <LastSetSheet
          setNumber={fix.set}
          value={fix.draft}
          onChange={(draft) => setFix((f) => f && { ...f, draft })}
          kgStep={exercise.kgStep ?? DEFAULT_KG_STEP}
          onSave={(set) => setLog.onLogSet(fix.exercise, fix.set, set)}
          onClose={() => setFix(null)}
        />
      )}

      <ExerciseInfoModal
        open={showInfo}
        exercise={exercise}
        exerciseIndex={exerciseIndex}
        onClose={closeInfo}
        onOpenNotes={openNotes}
        covered={showNotes}
      />
    </>
  )
}

/** "Correggi la serie" open on set `set` of the lift at `index` */
interface SetFix {
  exercise: Exercise
  index: number
  set: number
  /** The set as logged when the sheet opened */
  initial: LoggedSet
  /** The numbers as they're being changed */
  draft: LoggedSet
}

/** "Volta scorsa 85 kg × 8": the same set last time, or the whole session when it had fewer */
function lastTimeHint(
  exercise: Pick<Exercise, 'equipment'>,
  sets: (LoggedSet | null)[] | undefined,
  setNumber: number,
): string | undefined {
  if (!sets) return undefined
  const same = sets[setNumber - 1]
  return `Volta scorsa ${formatSets(same ? [same] : sets, exercise)}`
}
