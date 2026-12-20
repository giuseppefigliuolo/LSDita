import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CompletedExercise, Exercise, WorkoutPhase } from '../../types'
import { useTimer } from '../../hooks/useTimer'
import { useAudio } from '../../hooks/useAudio'
import { useSpeech } from '../../hooks/useSpeech'
import { useVibration } from '../../hooks/useVibration'
import { useWakeLock } from '../../hooks/useWakeLock'
import { useSettingsStore } from '../../store/useSettingsStore'
import { fireConfetti } from '../../utils/confetti'
import { getGoCue, getRepRestCue, getSetStartCue } from '../../utils/sides'
import { describeNextExercise, describeSetRest, describeWorkoutComplete } from '../../utils/voiceCues'
import { recordExercise } from '../../utils/lastTime'
import { COMPLETE_SECONDS } from '../../utils/sessionDuration'
import { canAdjustLoad, MAX_HANG_ADJUST, roundAdjust, withLoadAdjust } from '../../utils/hangLoad'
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
  /** Seconds hung so far; missing on sessions saved before version 1.19.0 */
  hangSeconds?: number
  /** Exercises done so far; missing on sessions saved before version 1.22.0 */
  exercises?: CompletedExercise[]
  /** Kilos the hangboard load was moved from the card's, per exercise index */
  loadAdjust?: Record<number, number>
  /** Sets skipped one at a time ("Solo questa serie"), per exercise index */
  setsSkipped?: Record<number, number>
}

/** The set the session would restart from if it were interrupted now. */
export interface WorkoutResumePoint {
  exerciseIndex: number
  currentSet: number
}

interface UseWorkoutFlowArgs {
  exercises: Exercise[]
  initialState?: WorkoutResumeState
  /**
   * The rest between two sets is over (it ran out or was skipped), just
   * before the next set starts: what was being changed during it is saved now
   */
  onSetRestEnd?: () => void
}

/**
 * Central state machine for a workout session: owns phases, current exercise,
 * timer integration, audio/speech/vibration side effects, and wake lock.
 *
 * The exposed handlers are the only "actions" the UI should call; all state
 * derivations (labels, totals, etc.) belong to the view components.
 */
export function useWorkoutFlow({ exercises: planned, initialState, onSetRestEnd }: UseWorkoutFlowArgs) {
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
  const [exerciseLog, setExerciseLog] = useState<CompletedExercise[]>(
    initialState?.exercises ?? [],
  )
  const [finalDuration, setFinalDuration] = useState(0)
  const [finalHangSeconds, setFinalHangSeconds] = useState(0)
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
  // Hangboard: kilos hung over (or under) the card's load, per exercise index
  const [loadAdjust, setLoadAdjust] = useState<Record<number, number>>(
    initialState?.loadAdjust ?? {},
  )
  // Sets skipped one by one: they don't count among the sets done
  const [setsSkipped, setSetsSkipped] = useState<Record<number, number>>(
    initialState?.setsSkipped ?? {},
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
  /** The set the other lift of an "oppure" was left at, to come back to it */
  const setOfOtherRef = useRef<{ index: number; set: number } | null>(null)
  const completeWaitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  )

  const countdownDuration = useSettingsStore((s) => s.countdownDuration)

  const onSetRestEndRef = useRef(onSetRestEnd)
  useEffect(() => {
    onSetRestEndRef.current = onSetRestEnd
  }, [onSetRestEnd])

  const { beepStart, beepEnd, beepCountdown, beepComplete } = useAudio()
  const { speak } = useSpeech()
  const { vibrateShort, vibrateMedium, vibrateLong } = useVibration()
  const { request: wakeLockRequest, release: wakeLockRelease } = useWakeLock()

  const initialElapsedRef = useRef(initialState?.elapsedSeconds ?? 0)

  // Time under tension ("Appeso" on the final screen): what the hang timers
  // actually ran. Each hang counts once, when it ends: in full when it runs
  // out, up to the moment it was cut short when skipped or abandoned. The
  // "Preparati!" countdown, rests, pauses and reps-counted sets never count.
  const hangSecondsRef = useRef(initialState?.hangSeconds ?? 0)
  /** A hang timer has started and isn't counted yet */
  const hangOpenRef = useRef(false)
  const closeHang = useCallback((seconds: number) => {
    if (!hangOpenRef.current) return
    hangOpenRef.current = false
    hangSecondsRef.current += seconds
  }, [])
  const getHangSeconds = useCallback(() => Math.round(hangSecondsRef.current), [])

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
  const exerciseLoadAdjust = loadAdjust[exerciseIndex]
  const exercise = useMemo(() => {
    if (!baseExercise) return baseExercise
    const adjusted = withLoadAdjust(baseExercise, exerciseLoadAdjust)
    if (!exerciseOverride) return adjusted
    const merged: Exercise = { ...adjusted, ...exerciseOverride }
    // Reps changed in the preview replace the coach's "8–10" / "8 · 8 · 6"
    if (exerciseOverride.repsPerSet !== baseExercise.repsPerSet) delete merged.repsTarget
    return merged
  }, [baseExercise, exerciseOverride, exerciseLoadAdjust])

  /** Moves the current exercise's hangboard load by `delta` kilos (the card's stays the reference) */
  const changeLoad = useCallback(
    (delta: number) => {
      if (!baseExercise || !canAdjustLoad(baseExercise)) return
      setLoadAdjust((all) => {
        const next = roundAdjust(Math.max(-MAX_HANG_ADJUST, Math.min(MAX_HANG_ADJUST, (all[exerciseIndex] ?? 0) + delta)))
        // Never below nothing hanging: the total stays above zero
        if (baseExercise.resolvedLoad!.total! + next <= 0) return all
        const out = { ...all }
        if (next === 0) delete out[exerciseIndex]
        else out[exerciseIndex] = next
        return out
      })
    },
    [baseExercise, exerciseIndex],
  )

  const isRepsExercise = exercise?.type === 'reps'

  /** The current exercise is done: counted, and kept with its sets and load for "L'ultima volta" */
  const completeExercise = useCallback(
    (setsDone: number) => {
      if (!exercise) return
      setCompletedExercises((c) => c + 1)
      setExerciseLog((log) => [...log, recordExercise(exercise, setsDone, baseExercise.sets)])
    },
    [exercise, baseExercise],
  )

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
    setFinalHangSeconds(getHangSeconds())
    setPhase('workout_complete')
    beepComplete()
    vibrateLong()
    speak(describeWorkoutComplete())
    wakeLockRelease()
  }, [getHangSeconds, beepComplete, vibrateLong, speak, wakeLockRelease])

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

  /**
   * The exercise after the current one (after the whole jumpset), with the
   * sets/reps/time edited for it on a resumed session
   */
  const getNext = useCallback(() => {
    const index = getIndexAfter(exercises, exerciseIndex)
    const next = exercises[index]
    if (!next) return null
    const nextOverride = overrides[index]
    return { index, exercise: nextOverride ? { ...next, ...nextOverride } : next }
  }, [exercises, exerciseIndex, overrides])

  /**
   * The current exercise (or the whole jumpset) is done. Says it and, in the
   * same breath, what comes next ("Esercizio completato! Prossimo: …"), so
   * the two never talk over each other; on the last exercise the workout
   * ends instead.
   */
  const advanceToNextExercise = useCallback((doneCue = 'Esercizio completato!') => {
    const next = getNext()
    if (next) {
      speak(`${doneCue} ${describeNextExercise(next.exercise)}`)
      const nextIndex = next.index
      const nextRest = next.exercise.restBetweenSets ?? 0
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
      }, COMPLETE_SECONDS * 1000)
    } else {
      finishWorkout()
    }
  }, [getNext, speak, finishWorkout])

  /**
   * Starts a set of a jumpset exercise. `countdown`: whether a timed exercise
   * goes through "Preparati!" first (a rest skipped by hand, or straight from
   * the partner with no rest at all).
   */
  const startJumpsetStep = useCallback(
    (step: JumpsetStep, intro: string, countdown: boolean) => {
      const target = exercises[step.index]
      setExerciseIndex(step.index)
      setCurrentSet(step.set)
      setCurrentRep(1)
      setPendingStep(null)
      if (target.type !== 'reps' && countdownDuration > 0 && countdown) {
        setPhase('countdown')
        speak(`${intro} Preparati!`)
      } else {
        setPhase('hanging')
        speak(`${intro} ${getGoCue(target, step.set, 1)}`)
        beepStart()
        vibrateShort()
      }
    },
    [exercises, countdownDuration, speak, beepStart, vibrateShort],
  )

  /**
   * A set of a jumpset exercise is done (or the exercise is over: skipped
   * sets count as done). It rests (a minute from the first exercise of the
   * pair to the second, the set rest otherwise; "Salta" cuts it), then goes
   * to the partner's next set, this exercise's next set, or past the pair.
   */
  const completeJumpsetSet = useCallback(
    (setsDone: number) => {
      if (!exercise) return
      const done = { ...jumpsetDone, [exerciseIndex]: setsDone }
      setJumpsetDone(done)
      const next = getNextJumpsetStep(exercises, exerciseIndex, setsOf, done)
      if (next && !next.rest) {
        vibrateMedium()
        startJumpsetStep(next, `Subito ${exercises[next.index].name}, serie ${next.set}.`, true)
      } else if (next) {
        setPendingStep(next)
        const rest = describeSetRest(next.restSeconds ?? exercise.restBetweenSets)
        speak(next.index === exerciseIndex ? rest : `${rest}. Poi ${exercises[next.index].name}`)
        setPhase('set_rest')
      } else {
        vibrateMedium()
        advanceToNextExercise('Jumpset completato!')
      }
    },
    [exercise, exercises, exerciseIndex, jumpsetDone, setsOf, speak, vibrateMedium, advanceToNextExercise, startJumpsetStep],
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
      // Ran out: the whole hang counts (a skipped one was counted by skipTimer)
      closeHang(exercise.hangTime)
      beepEnd()
      vibrateShort()

      const isLastRep = currentRep >= exercise.repsPerSet
      const isLastSet = currentSet >= exercise.sets

      if (isLastRep && jumpsetPartner != null) {
        if (isLastSet) completeExercise(exercise.sets)
        completeJumpsetSet(currentSet)
      } else if (isLastRep && isLastSet) {
        completeExercise(exercise.sets)
        vibrateMedium()
        advanceToNextExercise()
      } else if (isLastRep) {
        speak(describeSetRest(exercise.restBetweenSets))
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

    if (phase === 'set_rest') onSetRestEndRef.current?.()

    if (phase === 'set_rest' && pendingStep) {
      // Jumpset: the rest leads to the partner's set (or this one's next)
      const intro =
        pendingStep.index === exerciseIndex
          ? `Serie ${pendingStep.set}.`
          : `${exercises[pendingStep.index].name}, serie ${pendingStep.set}.`
      startJumpsetStep(pendingStep, intro, skipped)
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
        speak(phase === 'set_rest' ? getSetStartCue(exercise, currentSet + 1) : goCue)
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
    pendingStep,
    jumpsetPartner,
    completeJumpsetSet,
    startJumpsetStep,
    advanceToNextExercise,
    completeExercise,
    enterActivePhase,
    closeHang,
    beepStart,
    beepEnd,
    speak,
    vibrateShort,
    vibrateMedium,
  ])

  // A timer that runs out was never skipped
  const handleTimerEnd = useCallback(() => handleTimerComplete(false), [handleTimerComplete])
  const timer = useTimer(handleTimerEnd)
  const { start: timerStart, elapsed: timerElapsed, stop: timerStop } = timer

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
      hangOpenRef.current = true
      lastCountdownRef.current = 0
    } else if (phase === 'resting') {
      timerStart(exercise.restBetweenReps)
      lastCountdownRef.current = 0
    } else if (phase === 'set_rest') {
      // A jumpset's rest from A to B is shorter than the set rest
      timerStart(pendingStep?.restSeconds ?? exercise.restBetweenSets)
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
    pendingStep,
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
      // The cue counts the sets just chosen in the preview, not the planned ones
      enterActivePhase(getGoCue({ ...exercise, ...params }, currentSet, 1))
    },
    [exercise, exerciseIndex, currentSet, wakeLockRequest, enterActivePhase],
  )

  const skipExercise = useCallback(() => {
    if (!exercise) return
    // Skipped mid-hang: the seconds already hung still count
    closeHang(timerElapsed())
    // Whatever was running goes: a rest left on would say "Vai!" in the
    // middle of the next exercise (a reps set starts no timer to replace it)
    timerStop()
    setSkippedExercises((s) => [...s, exercise.id])
    setPendingAutoStartSeconds(null)

    if (jumpsetPartner != null) {
      // The partner goes on alone with the sets it has left
      const done = { ...jumpsetDone, [exerciseIndex]: setsOf(exerciseIndex) }
      setJumpsetDone(done)
      setPendingStep(null)
      const partnerDone = done[jumpsetPartner] ?? 0
      if (partnerDone < setsOf(jumpsetPartner)) {
        speak(`Poi ${exercises[jumpsetPartner].name}, serie ${partnerDone + 1}`)
        setExerciseIndex(jumpsetPartner)
        setCurrentSet(partnerDone + 1)
        setCurrentRep(1)
        setPhase('preview')
        return
      }
    }

    const next = getNext()
    if (next) {
      speak(describeNextExercise(next.exercise))
      setExerciseIndex(next.index)
      setCurrentSet(1)
      setCurrentRep(1)
      setPhase('preview')
    } else {
      setFinalDuration(
        Math.floor((performance.now() - startTimeRef.current) / 1000),
      )
      setFinalHangSeconds(getHangSeconds())
      setPhase('workout_complete')
      wakeLockRelease()
    }
  }, [
    exercise,
    exercises,
    exerciseIndex,
    jumpsetPartner,
    jumpsetDone,
    setsOf,
    closeHang,
    timerElapsed,
    timerStop,
    getNext,
    getHangSeconds,
    speak,
    wakeLockRelease,
  ])

  const { pause: timerPause, resume: timerResume, addTime: timerAddTime } = timer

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
    // A hang cut short counts the seconds actually hung. Skipping while
    // paused doesn't end the phase, so the hang stays open.
    if (phase === 'hanging') closeHang(timerElapsed())
    timerStop()
    handleTimerComplete(true)
  }, [phase, closeHang, timerElapsed, timerStop, handleTimerComplete])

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
      // countdown via the phase-change effect. The seconds hung before the
      // pause count; the hang that follows is a new one.
      closeHang(timerElapsed())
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
    closeHang,
    timerElapsed,
    timerStop,
    enterActivePhase,
    timerResume,
  ])

  /** End the current exercise as completed, dropping the sets still to do. */
  const finishExerciseEarly = useCallback(() => {
    if (!exercise) return
    closeHang(timerElapsed())
    timerStop()
    setWasPausedPhase(null)
    // Offered between sets only: the set under way isn't done until its rest
    completeExercise(
      (effectivePhase === 'set_rest' ? currentSet : currentSet - 1) - (setsSkipped[exerciseIndex] ?? 0),
    )
    if (jumpsetPartner != null) {
      completeJumpsetSet(setsOf(exerciseIndex))
      return
    }
    vibrateMedium()
    advanceToNextExercise()
  }, [
    exercise,
    exerciseIndex,
    effectivePhase,
    currentSet,
    setsSkipped,
    jumpsetPartner,
    setsOf,
    completeJumpsetSet,
    closeHang,
    timerElapsed,
    timerStop,
    completeExercise,
    vibrateMedium,
    advanceToNextExercise,
  ])

  /** Mark the current set as done for a reps-counted exercise. */
  const repsSetDone = useCallback(() => {
    if (!exercise) return

    const isLastSet = currentSet >= exercise.sets
    const setsDone = exercise.sets - (setsSkipped[exerciseIndex] ?? 0)
    if (jumpsetPartner != null) {
      if (isLastSet) completeExercise(setsDone)
      completeJumpsetSet(currentSet)
      return
    }
    if (isLastSet) {
      completeExercise(setsDone)
      vibrateMedium()
      advanceToNextExercise()
    } else {
      speak(describeSetRest(exercise.restBetweenSets))
      setPhase('set_rest')
    }
  }, [exercise, exerciseIndex, currentSet, setsSkipped, jumpsetPartner, completeJumpsetSet, speak, completeExercise, vibrateMedium, advanceToNextExercise])

  /**
   * Skips the current set of a reps exercise ("Solo questa serie"): the
   * session goes on as after "Fatto", but the set isn't counted among the
   * sets done (and nothing is logged for it). Every set skipped → the
   * exercise counts as skipped.
   */
  const skipSet = useCallback(() => {
    if (!exercise) return
    const skipped = (setsSkipped[exerciseIndex] ?? 0) + 1
    setSetsSkipped((all) => ({ ...all, [exerciseIndex]: skipped }))
    const isLastSet = currentSet >= exercise.sets
    const setsDone = exercise.sets - skipped
    if (isLastSet && setsDone <= 0) {
      skipExercise()
      return
    }
    if (jumpsetPartner != null) {
      if (isLastSet) completeExercise(setsDone)
      completeJumpsetSet(currentSet)
      return
    }
    if (isLastSet) {
      completeExercise(setsDone)
      vibrateMedium()
      advanceToNextExercise()
    } else {
      speak(`Serie saltata. ${describeSetRest(exercise.restBetweenSets)}`)
      setPhase('set_rest')
    }
  }, [exercise, exerciseIndex, currentSet, setsSkipped, jumpsetPartner, skipExercise, completeExercise, completeJumpsetSet, vibrateMedium, advanceToNextExercise, speak])

  /**
   * Swaps the exercise in the preview with its "oppure" (and back). Picking
   * is a choice made by hand: the preview of the other exercise opens without
   * the auto-start, as a tap anywhere else in the preview stops it.
   */
  const toggleAlternative = useCallback(() => {
    if (!planned[exerciseIndex]?.alternative) return
    setPendingAutoStartSeconds(null)
    // The other lift starts from its own set: 1, or where it was left when
    // swapped back (a resumed deadlift at set 2 → hyperextension from set 1).
    // A jumpset's sets go by the pair, not by the lift.
    if (jumpsetPartner == null) {
      const left = setOfOtherRef.current
      setOfOtherRef.current = { index: exerciseIndex, set: currentSet }
      setCurrentSet(left?.index === exerciseIndex ? left.set : 1)
      setCurrentRep(1)
    }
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
  }, [planned, exerciseIndex, jumpsetPartner, currentSet])

  /**
   * Called when the info modal opens: pauses the timer if it's currently
   * running. We remember whether we were the ones pausing it so the caller
   * can decide whether to auto-resume on close.
   */
  const pauseForInfo = useCallback(() => {
    if (
      phase === 'countdown' ||
      // A reps set runs no timer: pausing it would close the set screen and
      // lose the kilos and reps typed in, and resuming count a rep
      (phase === 'hanging' && !isRepsExercise) ||
      phase === 'resting' ||
      phase === 'set_rest'
    ) {
      pausedForInfoRef.current = true
      pauseTimer()
    }
  }, [phase, isRepsExercise, pauseTimer])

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
    loadAdjust,
    setsSkipped,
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
    skipSet,
    pauseForInfo,
    resumeFromInfo,
    skipExerciseCompleteWait,
    toggleAlternative,
    changeLoad,
    // workout summary helpers
    getElapsedSeconds,
    getHangSeconds,
    completedExercises,
    exerciseLog,
    finalDuration,
    finalHangSeconds,
    skippedExercises,
  }
}
