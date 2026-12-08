import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Exercise, WorkoutPhase } from '../../types'
import { useTimer } from '../../hooks/useTimer'
import { useAudio } from '../../hooks/useAudio'
import { useSpeech } from '../../hooks/useSpeech'
import { useVibration } from '../../hooks/useVibration'
import { useWakeLock } from '../../hooks/useWakeLock'
import { useSettingsStore } from '../../store/useSettingsStore'
import { fireConfetti } from '../../utils/confetti'
import { getGoCue, getRepRestCue } from '../../utils/sides'
import {
  getIndexAfter,
  getJumpsetPartner,
  getNextJumpsetStep,
  type JumpsetStep,
} from '../../utils/jumpset'

/** Seconds one tap on "+30″" adds to a rest */
export const REST_EXTENSION_SECONDS = 30

export type ExerciseOverride = {
  sets: number
  repsPerSet: number
  hangTime: number
}

/** Progress to restore when resuming an interrupted session. */
export interface WorkoutResumeState {
  exerciseIndex: number
  currentSet: number
  overrides: Record<number, ExerciseOverride>
  skippedExercises: string[]
  completedExercises: number
  elapsedSeconds: number
  /** Sets done per exercise index, for the exercises of a jumpset */
  jumpsetDone?: Record<number, number>
  /** Indexes where the "oppure" exercise is done in place of the planned one */
  alternatives?: number[]
}

/** The set the session would restart from if it were interrupted now. */
export interface WorkoutResumePoint {
  exerciseIndex: number
  currentSet: number
}

interface UseWorkoutFlowArgs {
  exercises: Exercise[]
  initialState?: WorkoutResumeState
}

/**
 * Central state machine for a workout session: owns phases, current exercise,
 * timer integration, audio/speech/vibration side effects, and wake lock.
 *
 * The exposed handlers are the only "actions" the UI should call; all state
 * derivations (labels, totals, etc.) belong to the view components.
 */
export function useWorkoutFlow({ exercises: planned, initialState }: UseWorkoutFlowArgs) {
  const [phase, setPhase] = useState<WorkoutPhase>('preview')
  const [exerciseIndex, setExerciseIndex] = useState(
    initialState?.exerciseIndex ?? 0,
  )
  const [currentSet, setCurrentSet] = useState(initialState?.currentSet ?? 1)
  const [currentRep, setCurrentRep] = useState(1)
  const [wasPausedPhase, setWasPausedPhase] = useState<WorkoutPhase | null>(
    null,
  )
  const [overrides, setOverrides] = useState<Record<number, ExerciseOverride>>(
    initialState?.overrides ?? {},
  )
  const [skippedExercises, setSkippedExercises] = useState<string[]>(
    initialState?.skippedExercises ?? [],
  )
  const [completedExercises, setCompletedExercises] = useState(
    initialState?.completedExercises ?? 0,
  )
  const [finalDuration, setFinalDuration] = useState(0)
  const [pendingAutoStartSeconds, setPendingAutoStartSeconds] = useState<
    number | null
  >(null)
  // Jumpsets: sets done per exercise index, and where the rest under way leads
  const [jumpsetDone, setJumpsetDone] = useState<Record<number, number>>(
    initialState?.jumpsetDone ?? {},
  )
  const [pendingStep, setPendingStep] = useState<JumpsetStep | null>(null)
  // Exercise the "complete" screen leads to (the one after a whole jumpset)
  const [afterIndex, setAfterIndex] = useState<number | null>(null)
  const [alternatives, setAlternatives] = useState<number[]>(
    initialState?.alternatives ?? [],
  )

  // The session as it is run: an "oppure" picked in the preview takes its slot
  // (keeping the slot's jumpset)
  const exercises = useMemo(
    () =>
      planned.map((e, i) =>
        e.alternative && alternatives.includes(i)
          ? { ...e.alternative, jumpset: e.jumpset }
          : e,
      ),
    [planned, alternatives],
  )

  const startTimeRef = useRef(0)
  const lastCountdownRef = useRef(0)
  const resumingRef = useRef(false)
  const pausedForInfoRef = useRef(false)
  const completeWaitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  )

  const countdownDuration = useSettingsStore((s) => s.countdownDuration)

  const { beepStart, beepEnd, beepCountdown, beepComplete } = useAudio()
  const { speak } = useSpeech()
  const { vibrateShort, vibrateMedium, vibrateLong } = useVibration()
  const { request: wakeLockRequest, release: wakeLockRelease } = useWakeLock()

  const initialElapsedRef = useRef(initialState?.elapsedSeconds ?? 0)

  // A resumed session keeps counting from where it stopped; the time spent
  // away is not included.
  useEffect(() => {
    startTimeRef.current = performance.now() - initialElapsedRef.current * 1000
  }, [])

  // Keep the screen on for the whole session, previews included.
  useEffect(() => {
    void wakeLockRequest()
  }, [wakeLockRequest])

  const getElapsedSeconds = useCallback(
    () => Math.floor((performance.now() - startTimeRef.current) / 1000),
    [],
  )

  const baseExercise = exercises[exerciseIndex]
  const exerciseOverride = overrides[exerciseIndex]
  const exercise = useMemo(() => {
    return baseExercise && exerciseOverride
      ? { ...baseExercise, ...exerciseOverride }
      : baseExercise
  }, [baseExercise, exerciseOverride])

  const isRepsExercise = exercise?.type === 'reps'

  // A set counts as done once its rest (or the exercise-complete screen)
  // begins; anything earlier restarts the set from its first rep.
  const effectivePhase = phase === 'paused' ? wasPausedPhase : phase
  const resumePoint = useMemo<WorkoutResumePoint | null>(() => {
    if (effectivePhase === 'workout_complete') return null
    if (effectivePhase === 'exercise_complete') {
      return { exerciseIndex: afterIndex ?? exerciseIndex + 1, currentSet: 1 }
    }
    if (effectivePhase === 'set_rest') {
      return pendingStep
        ? { exerciseIndex: pendingStep.index, currentSet: pendingStep.set }
        : { exerciseIndex, currentSet: currentSet + 1 }
    }
    return { exerciseIndex, currentSet }
  }, [effectivePhase, exerciseIndex, currentSet, afterIndex, pendingStep])

  /** Sets of the exercise at `i`, as edited in its preview */
  const setsOf = useCallback(
    (i: number) => overrides[i]?.sets ?? exercises[i]?.sets ?? 0,
    [overrides, exercises],
  )

  /**
   * Enters the next active work phase. Inserts a `countdown` preparation
   * phase when the exercise is timed and the user has a non-zero
   * `countdownDuration`; otherwise jumps straight to `hanging`.
   *
   * Centralized so every transition into active work (start of exercise,
   * skipped rest, resume-from-pause) behaves consistently. `goCue` is spoken
   * when the work starts right away ("Sinistra, vai!" on one-sided exercises).
   */
  const enterActivePhase = useCallback((goCue = 'Vai!') => {
    if (!isRepsExercise && countdownDuration > 0) {
      setPhase('countdown')
      speak('Preparati!')
    } else {
      setPhase('hanging')
      speak(goCue)
      beepStart()
      vibrateShort()
    }
  }, [isRepsExercise, countdownDuration, speak, beepStart, vibrateShort])

  const finishWorkout = useCallback(() => {
    setFinalDuration(
      Math.floor((performance.now() - startTimeRef.current) / 1000),
    )
    setPhase('workout_complete')
    beepComplete()
    vibrateLong()
    speak('Allenamento completato! Grande lavoro!')
    wakeLockRelease()
  }, [beepComplete, vibrateLong, speak, wakeLockRelease])

  const goToNextExerciseOrFinish = useCallback(() => {
    if (completeWaitTimeoutRef.current) {
      clearTimeout(completeWaitTimeoutRef.current)
      completeWaitTimeoutRef.current = null
    }
    setExerciseIndex((i) => afterIndex ?? i + 1)
    setAfterIndex(null)
    setCurrentSet(1)
    setCurrentRep(1)
    setPhase('preview')
  }, [afterIndex])

  /** The exercise (or the whole jumpset) is over: celebrate, then the next one */
  const advanceToNextExercise = useCallback(() => {
    const nextIndex = getIndexAfter(exercises, exerciseIndex)
    if (nextIndex < exercises.length) {
      const nextRest = exercises[nextIndex]?.restBetweenSets ?? 0
      setPendingAutoStartSeconds(nextRest > 0 ? nextRest : null)
      setAfterIndex(nextIndex)
      setPhase('exercise_complete')
      completeWaitTimeoutRef.current = setTimeout(() => {
        completeWaitTimeoutRef.current = null
        setExerciseIndex(nextIndex)
        setAfterIndex(null)
        setCurrentSet(1)
        setCurrentRep(1)
        setPhase('preview')
      }, 5000)
    } else {
      finishWorkout()
    }
  }, [exercises, exerciseIndex, finishWorkout])

  /**
   * A set of a jumpset exercise is done (or the exercise is over: skipped
   * sets count as done). Rests, then goes to the partner's next set, this
   * exercise's next set, or past the pair.
   */
  const completeJumpsetSet = useCallback(
    (setsDone: number) => {
      if (!exercise) return
      const done = { ...jumpsetDone, [exerciseIndex]: setsDone }
      setJumpsetDone(done)
      const next = getNextJumpsetStep(exercises, exerciseIndex, setsOf, done)
      if (next) {
        setPendingStep(next)
        speak(
          next.index === exerciseIndex
            ? 'Riposo tra le serie'
            : `Recupero. Poi ${exercises[next.index].name}`,
        )
        setPhase('set_rest')
      } else {
        speak('Jumpset completato!')
        vibrateMedium()
        advanceToNextExercise()
      }
    },
    [exercise, exercises, exerciseIndex, jumpsetDone, setsOf, speak, vibrateMedium, advanceToNextExercise],
  )

  const jumpsetPartner = getJumpsetPartner(exercises, exerciseIndex)

  const skipExerciseCompleteWait = useCallback(() => {
    if (!completeWaitTimeoutRef.current) return
    goToNextExerciseOrFinish()
  }, [goToNextExerciseOrFinish])

  useEffect(() => {
    return () => {
      if (completeWaitTimeoutRef.current) {
        clearTimeout(completeWaitTimeoutRef.current)
        completeWaitTimeoutRef.current = null
      }
    }
  }, [])

  /**
   * The timer of the current phase is over: it ran out (`skipped` false) or
   * the user tapped "Salta timer". Whether it was skipped is an argument,
   * never state, so it can't outlive the phase it belongs to.
   */
  const handleTimerComplete = useCallback((skipped: boolean) => {
    if (!exercise) return

    if (phase === 'countdown') {
      setPhase('hanging')
      speak(getGoCue(exercise, currentSet, currentRep))
      beepStart()
      vibrateShort()
      return
    }

    if (phase === 'hanging') {
      beepEnd()
      vibrateShort()

      const isLastRep = currentRep >= exercise.repsPerSet
      const isLastSet = currentSet >= exercise.sets

      if (isLastRep && jumpsetPartner != null) {
        if (isLastSet) setCompletedExercises((c) => c + 1)
        completeJumpsetSet(currentSet)
      } else if (isLastRep && isLastSet) {
        setCompletedExercises((c) => c + 1)
        speak('Esercizio completato!')
        vibrateMedium()
        advanceToNextExercise()
      } else if (isLastRep) {
        speak('Riposo tra le serie')
        setPhase('set_rest')
      } else if (exercise.restBetweenReps > 0) {
        speak(getRepRestCue(exercise, currentSet, currentRep))
        setPhase('resting')
      } else {
        setCurrentRep((r) => r + 1)
        speak(getGoCue(exercise, currentSet, currentRep + 1))
        beepStart()
      }
      return
    }

    if (phase === 'set_rest' && pendingStep) {
      // Jumpset: the rest leads to the partner's set (or this one's next)
      const target = exercises[pendingStep.index]
      const goCue = getGoCue(target, pendingStep.set, 1)
      setExerciseIndex(pendingStep.index)
      setCurrentSet(pendingStep.set)
      setCurrentRep(1)
      setPendingStep(null)
      const intro =
        pendingStep.index === exerciseIndex
          ? `Serie ${pendingStep.set}.`
          : `${target.name}, serie ${pendingStep.set}.`
      if (target.type !== 'reps' && countdownDuration > 0 && skipped) {
        setPhase('countdown')
        speak(`${intro} Preparati!`)
      } else {
        setPhase('hanging')
        speak(`${intro} ${goCue}`)
        beepStart()
        vibrateShort()
      }
      return
    }

    if (phase === 'resting' || phase === 'set_rest') {
      const goCue =
        phase === 'set_rest'
          ? getGoCue(exercise, currentSet + 1, 1)
          : getGoCue(exercise, currentSet, currentRep + 1)
      if (phase === 'set_rest') {
        setCurrentSet((s) => s + 1)
        setCurrentRep(1)
      } else {
        setCurrentRep((r) => r + 1)
      }
      // A rest skipped by hand always goes through the "Preparati!" countdown
      // (time to take the finger off the screen and get on the holds); a
      // rest that ran out goes straight to "Vai!". Only how this rest ended
      // counts, not a countdown or hang skipped before it.
      if (skipped) {
        enterActivePhase(goCue)
      } else {
        setPhase('hanging')
        speak(phase === 'set_rest' ? `Serie ${currentSet + 1}. ${goCue}` : goCue)
        beepStart()
        vibrateShort()
      }
    }
  }, [
    phase,
    exercise,
    exercises,
    exerciseIndex,
    currentRep,
    currentSet,
    countdownDuration,
    pendingStep,
    jumpsetPartner,
    completeJumpsetSet,
    advanceToNextExercise,
    enterActivePhase,
    beepStart,
    beepEnd,
    speak,
    vibrateShort,
    vibrateMedium,
  ])

  // A timer that runs out was never skipped
  const handleTimerEnd = useCallback(() => handleTimerComplete(false), [handleTimerComplete])
  const timer = useTimer(handleTimerEnd)
  const { start: timerStart } = timer

  useEffect(() => {
    if (!exercise) return

    // Skip timer.start() when resuming from pause — timer.resume() handles it.
    if (resumingRef.current) {
      resumingRef.current = false
      return
    }

    if (phase === 'countdown') {
      timerStart(countdownDuration)
      lastCountdownRef.current = 0
    } else if (phase === 'hanging' && !isRepsExercise) {
      timerStart(exercise.hangTime)
      lastCountdownRef.current = 0
    } else if (phase === 'resting') {
      timerStart(exercise.restBetweenReps)
      lastCountdownRef.current = 0
    } else if (phase === 'set_rest') {
      timerStart(exercise.restBetweenSets)
      lastCountdownRef.current = 0
    }
  }, [
    phase,
    exercise,
    exerciseIndex,
    currentSet,
    currentRep,
    isRepsExercise,
    countdownDuration,
    timerStart,
  ])

  useEffect(() => {
    if (
      phase !== 'countdown' &&
      phase !== 'hanging' &&
      phase !== 'resting' &&
      phase !== 'set_rest'
    )
      return
    const remaining = Math.ceil(timer.timeRemaining)
    if (
      remaining <= 3 &&
      remaining > 0 &&
      remaining !== lastCountdownRef.current
    ) {
      lastCountdownRef.current = remaining
      beepCountdown()
    }
  }, [timer.timeRemaining, phase, beepCountdown])

  useEffect(() => {
    if (phase === 'exercise_complete') {
      fireConfetti({ x: 0.5, y: 0.45 })
    }
  }, [phase])

  // ── Public actions ──────────────────────────────────────────────────────

  const startExercise = useCallback(
    (params: ExerciseOverride) => {
      setOverrides((prev) => ({ ...prev, [exerciseIndex]: params }))
      setPendingAutoStartSeconds(null)
      wakeLockRequest()
      enterActivePhase(getGoCue(exercise ?? {}, currentSet, 1))
    },
    [exercise, exerciseIndex, currentSet, wakeLockRequest, enterActivePhase],
  )

  const skipExercise = useCallback(() => {
    if (!exercise) return
    setSkippedExercises((s) => [...s, exercise.id])
    setPendingAutoStartSeconds(null)

    if (jumpsetPartner != null) {
      // The partner goes on alone with the sets it has left
      const done = { ...jumpsetDone, [exerciseIndex]: setsOf(exerciseIndex) }
      setJumpsetDone(done)
      setPendingStep(null)
      const partnerDone = done[jumpsetPartner] ?? 0
      if (partnerDone < setsOf(jumpsetPartner)) {
        setExerciseIndex(jumpsetPartner)
        setCurrentSet(partnerDone + 1)
        setCurrentRep(1)
        setPhase('preview')
        return
      }
    }

    const nextIndex = getIndexAfter(exercises, exerciseIndex)
    if (nextIndex < exercises.length) {
      setExerciseIndex(nextIndex)
      setCurrentSet(1)
      setCurrentRep(1)
      setPhase('preview')
    } else {
      setFinalDuration(
        Math.floor((performance.now() - startTimeRef.current) / 1000),
      )
      setPhase('workout_complete')
      wakeLockRelease()
    }
  }, [exercise, exercises, exerciseIndex, jumpsetPartner, jumpsetDone, setsOf, wakeLockRelease])

  const { stop: timerStop, pause: timerPause, resume: timerResume, addTime: timerAddTime } = timer

  /**
   * Lengthens the rest under way (between reps or sets, paused or not) by
   * 30 seconds. The end of the rest stays a normal end: the last-seconds
   * beeps and the "Vai!" fire when the longer rest runs out.
   */
  const extendRest = useCallback(() => {
    if (effectivePhase !== 'resting' && effectivePhase !== 'set_rest') return
    timerAddTime(REST_EXTENSION_SECONDS)
    // The countdown beeps start over for the new last three seconds
    lastCountdownRef.current = 0
    speak('Più trenta secondi')
  }, [effectivePhase, timerAddTime, speak])

  const skipTimer = useCallback(() => {
    timerStop()
    handleTimerComplete(true)
  }, [timerStop, handleTimerComplete])

  const pauseTimer = useCallback(() => {
    timerPause()
    setWasPausedPhase(phase)
    setPhase('paused')
  }, [timerPause, phase])

  /**
   * Resume from pause. When the user paused mid-hang on a timed exercise,
   * re-enter through a fresh `countdown` preparation phase (so the hang
   * restarts clean after a "Preparati!"). Otherwise restore the exact
   * previous phase and resume the running timer from where it left off.
   */
  const resumeTimer = useCallback(() => {
    if (!wasPausedPhase) return

    const shouldReenterWithCountdown =
      wasPausedPhase === 'hanging' && !isRepsExercise && countdownDuration > 0

    setWasPausedPhase(null)

    if (shouldReenterWithCountdown) {
      // Abandon the paused timer; enterActivePhase will trigger a fresh
      // countdown via the phase-change effect.
      timerStop()
      enterActivePhase()
      return
    }

    resumingRef.current = true
    setPhase(wasPausedPhase)
    timerResume()
  }, [
    wasPausedPhase,
    isRepsExercise,
    countdownDuration,
    timerStop,
    enterActivePhase,
    timerResume,
  ])

  /** End the current exercise as completed, dropping the sets still to do. */
  const finishExerciseEarly = useCallback(() => {
    if (!exercise) return
    timerStop()
    setWasPausedPhase(null)
    setCompletedExercises((c) => c + 1)
    if (jumpsetPartner != null) {
      completeJumpsetSet(setsOf(exerciseIndex))
      return
    }
    speak('Esercizio completato!')
    vibrateMedium()
    advanceToNextExercise()
  }, [
    exercise,
    exerciseIndex,
    jumpsetPartner,
    setsOf,
    completeJumpsetSet,
    timerStop,
    speak,
    vibrateMedium,
    advanceToNextExercise,
  ])

  /** Mark the current set as done for a reps-counted exercise. */
  const repsSetDone = useCallback(() => {
    if (!exercise) return

    const isLastSet = currentSet >= exercise.sets
    if (jumpsetPartner != null) {
      if (isLastSet) setCompletedExercises((c) => c + 1)
      completeJumpsetSet(currentSet)
      return
    }
    if (isLastSet) {
      setCompletedExercises((c) => c + 1)
      speak('Esercizio completato!')
      vibrateMedium()
      advanceToNextExercise()
    } else {
      speak('Riposo tra le serie')
      setPhase('set_rest')
    }
  }, [exercise, currentSet, jumpsetPartner, completeJumpsetSet, speak, vibrateMedium, advanceToNextExercise])

  /** Swaps the exercise in the preview with its "oppure" (and back) */
  const toggleAlternative = useCallback(() => {
    if (!planned[exerciseIndex]?.alternative) return
    setOverrides((prev) => {
      const next = { ...prev }
      delete next[exerciseIndex]
      return next
    })
    setAlternatives((prev) =>
      prev.includes(exerciseIndex)
        ? prev.filter((i) => i !== exerciseIndex)
        : [...prev, exerciseIndex],
    )
  }, [planned, exerciseIndex])

  /**
   * Called when the info modal opens: pauses the timer if it's currently
   * running. We remember whether we were the ones pausing it so the caller
   * can decide whether to auto-resume on close.
   */
  const pauseForInfo = useCallback(() => {
    if (
      phase === 'countdown' ||
      phase === 'hanging' ||
      phase === 'resting' ||
      phase === 'set_rest'
    ) {
      pausedForInfoRef.current = true
      pauseTimer()
    }
  }, [phase, pauseTimer])

  /** Resume from a pause triggered by `pauseForInfo`. No-op otherwise. */
  const resumeFromInfo = useCallback(() => {
    if (pausedForInfoRef.current) {
      pausedForInfoRef.current = false
      resumeTimer()
    }
  }, [resumeTimer])

  return {
    // state
    phase,
    exercise,
    exerciseIndex,
    currentSet,
    currentRep,
    wasPausedPhase,
    pendingAutoStartSeconds,
    timer,
    countdownDuration,
    resumePoint,
    overrides,
    exercises,
    jumpsetDone,
    jumpsetPartner,
    pendingStep,
    alternatives,
    usingAlternative: alternatives.includes(exerciseIndex),
    // actions
    startExercise,
    skipExercise,
    finishExerciseEarly,
    skipTimer,
    extendRest,
    pauseTimer,
    resumeTimer,
    repsSetDone,
    pauseForInfo,
    resumeFromInfo,
    skipExerciseCompleteWait,
    toggleAlternative,
    // workout summary helpers
    getElapsedSeconds,
    completedExercises,
    finalDuration,
    skippedExercises,
  }
}
