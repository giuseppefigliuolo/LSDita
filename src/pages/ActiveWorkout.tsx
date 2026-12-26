import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import WorkoutRunner, {
  type WorkoutCheckpoint,
  type WorkoutProgress,
} from '../components/timer/WorkoutRunner'
import { useProgramStartDate, useWorkoutStore } from '../store/useWorkoutStore'
import { dayOverrideKey, useSettingsStore } from '../store/useSettingsStore'
import {
  resumableSession,
  useSessionProgressStore,
} from '../store/useSessionProgressStore'
import { getProgram } from '../utils/getProgram'
import { useSetLogStore } from '../store/useSetLogStore'
import type { CompletedWorkout } from '../types'
import type { Feeling } from '../utils/feelings'
import { finishWorkoutRecords } from '../utils/workoutRecords'
import { findProgramWeek, getWorkoutForDay, plannedKgFor } from '../utils/programUtils'
import { toLocalISODate } from '../utils/dateUtils'
import MuteButton from '../components/ui/MuteButton'
import ShareWeekButton from '../components/pt/ShareWeekButton'
import { getDayStatus } from '../utils/dayStatus'
import { isWeekDone } from '../utils/ptWeek'
import { bestHangTotals } from '../utils/hangLoad'
import { reachedMilestone } from '../utils/milestones'
import MilestoneCelebration from '../components/MilestoneCelebration'
import SkipConfirmDialog from '../components/timer/SkipConfirmDialog'

/** The milestone stamp comes after the check stamp and the closing line */
const MILESTONE_DELAY_MS = 1500

export default function ActiveWorkout() {
  const { weekNumber, dayOfWeek } = useParams<{ weekNumber: string; dayOfWeek: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { upsertWorkout, addNote, completedWorkouts } = useWorkoutStore()
  const { sessions, saveSession, clearSession } = useSessionProgressStore()
  const { selectedProgram, ptMode, currentWeek: overrideWeek } = useSettingsStore()
  const programStartDate = useProgramStartDate(selectedProgram)
  const logSet = useSetLogStore((s) => s.logSet)
  const logExtra = useSetLogStore((s) => s.logExtra)
  const program = getProgram(selectedProgram)

  const week = Number(weekNumber)
  const day = getWorkoutForDay(program, week, dayOfWeek ?? '')
  const sessionKey = dayOverrideKey(selectedProgram, week, dayOfWeek ?? '')

  // "Riprendi" asks for `{ resume: true }`; after a reload the entry also names
  // the run that was on screen (see the effect below).
  const navState = location.state as { resume?: boolean; startedAt?: number } | null

  // The exit confirmation (see requestExit); a finished run leaves without it
  const [askExit, setAskExit] = useState(false)
  const finishedRef = useRef(false)

  // Picked once on mount.
  const [resumed] = useState(() => {
    return navState?.resume && day
      ? resumableSession(
          sessions[sessionKey],
          day.exercises.map((e) => e.id),
          navState.startedAt,
        )
      : null
  })

  // A reload on the final screen: the run is already saved as finished and
  // has no resume point left. Back to the day, not a new run from the start.
  const [finishedRun] = useState(
    () =>
      !resumed &&
      navState?.resume === true &&
      navState.startedAt != null &&
      completedWorkouts.some(
        (w) => !w.partial && w.id.startsWith(`${week}-${dayOfWeek}-`) && w.id.endsWith(`-${navState.startedAt}`),
      ),
  )

  // One record per run: repeating the same session on the same day adds a new
  // entry instead of overwriting the previous one. A resumed run keeps its
  // original identity so it keeps updating the same record.
  const [run] = useState(() => {
    if (resumed) {
      return { startedAt: resumed.startedAt, dateStr: resumed.dateStr }
    }
    const startedAt = new Date()
    return {
      startedAt: startedAt.getTime(),
      dateStr: toLocalISODate(startedAt),
    }
  })
  const workoutId = `${week}-${dayOfWeek}-${run.dateStr}-${run.startedAt}`

  // The heaviest hang on each grip before this run (its own saves left out)
  const hangBest = useMemo(() => bestHangTotals(completedWorkouts, workoutId), [completedWorkouts, workoutId])

  const [milestone, setMilestone] = useState<number | null | undefined>(undefined)
  const [milestoneShown, setMilestoneShown] = useState(false)

  // If this screen is ever reloaded (iOS reloading the PWA, a crash, an update
  // applied anyway), pick the session up from its last checkpoint instead of
  // starting it over: mark this history entry as a resume of this very run.
  // Its startedAt keeps the reload from picking up an older interrupted run of
  // the same session while this one has no checkpoint yet.
  useEffect(() => {
    if (finishedRun) {
      navigate(`/workout/${week}/${dayOfWeek}`, { replace: true })
      return
    }
    navigate(location.pathname, {
      replace: true,
      state: { resume: true, startedAt: run.startedAt },
    })
    // Once, on entering the session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 50, 100, 200 sessions: decided once, when the final screen saves this run as finished
  const reached = reachedMilestone(completedWorkouts, workoutId)
  if (milestone === undefined && reached !== undefined) setMilestone(reached)

  useEffect(() => {
    if (milestone == null) return
    const show = setTimeout(() => setMilestoneShown(true), MILESTONE_DELAY_MS)
    return () => clearTimeout(show)
  }, [milestone])

  if (finishedRun) return null

  if (!day) {
    return (
      <div className="flex items-center justify-center min-h-dvh bg-page">
        <p className="text-brown">Workout non trovato</p>
      </div>
    )
  }

  // PT mode: this run closed the week (every session of it done but the optional ones, this one
  // included: the final screen has already saved it as finished)
  const weekDays = findProgramWeek(program, week)?.days ?? []
  const today = toLocalISODate()
  const weekComplete = ptMode && isWeekDone(weekDays, (d) => getDayStatus(completedWorkouts, week, d, today))

  function buildRecord(data: WorkoutProgress, finished: boolean): CompletedWorkout {
    const now = new Date()

    return {
      id: workoutId,
      date: run.dateStr,
      weekNumber: week,
      programId: selectedProgram,
      dayType: day!.type,
      dayTitle: day!.title,
      completedAt: now.toISOString(),
      durationSeconds: data.duration,
      hangSeconds: data.hangSeconds,
      exercisesCompleted: data.exercisesCompleted,
      exercisesTotal: data.exercisesTotal,
      skippedExercises: data.skippedExercises,
      exercises: data.exercises,
      partial: !finished,
    }
  }

  function saveProgress(data: WorkoutProgress, finished: boolean) {
    finishedRef.current = finished
    upsertWorkout(buildRecord(data, finished))
  }

  function saveCheckpoint(checkpoint: WorkoutCheckpoint) {
    if (!checkpoint) {
      clearSession(sessionKey)
      return
    }
    saveSession(sessionKey, {
      ...checkpoint,
      exerciseIds: day!.exercises.map((e) => e.id),
      startedAt: run.startedAt,
      dateStr: run.dateStr,
      updatedAt: new Date().toISOString(),
    })
  }

  function handleComplete(data: WorkoutProgress & { note: string; feeling: Feeling }) {
    // The feeling goes with the session, note or not
    const { workout, note } = finishWorkoutRecords(buildRecord(data, true), data.note, data.feeling)
    upsertWorkout(workout)
    if (note) addNote(note)
    navigate('/')
  }

  /** Which entry of the set log a lift of this run fills */
  function setLogMeta(track: string, exerciseName: string) {
    return {
      track,
      exerciseName,
      programId: selectedProgram,
      weekNumber: week,
      date: run.dateStr,
      runId: String(run.startedAt),
    }
  }

  function handleExit() {
    navigate(-1)
  }

  // The × at the top leaves the run: asked first, unless it's already over
  function requestExit() {
    if (finishedRef.current) handleExit()
    else setAskExit(true)
  }

  return (
    // Pinned to the layout viewport like the bottom nav, not sized with dvh:
    // in the iOS standalone PWA dvh can stay short after the keyboard closes
    // (exercise notes, workout note) or after returning from the background,
    // which lifts the action bar and shows the page background under it.
    <motion.div
      data-testid="workout-screen"
      className="fixed inset-x-0 bottom-0 top-[env(safe-area-inset-top,0px)] overflow-hidden overscroll-none bg-page flex flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <WorkoutRunner
        exercises={day.exercises}
        dayTitle={day.title}
        weekNumber={week}
        header={
          <header className="flex items-center justify-between px-4 h-12">
            <button
              onClick={requestExit}
              className="flex items-center justify-center w-9 h-9 rounded-full bg-surface/80 text-brown active:scale-95 transition-transform"
              aria-label="Chiudi"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
              </svg>
            </button>
            <p className="text-xs text-ink-muted font-medium uppercase tracking-wider">
              Settimana {week}
            </p>
            <MuteButton />
          </header>
        }
        initialState={resumed ?? undefined}
        onProgress={saveProgress}
        onCheckpoint={saveCheckpoint}
        onComplete={handleComplete}
        onExit={requestExit}
        hangBest={hangBest}
        milestone={
          milestone != null && milestoneShown ? (
            <MilestoneCelebration count={milestone} onClose={() => setMilestone(null)} />
          ) : undefined
        }
        completeExtra={
          weekComplete ? (
            <div
              className="night-card rounded-[22px] border-2 border-line bg-pastel-butter px-4 py-3.5 text-center shadow-[3px_3px_0_var(--color-shadow)]"
              data-testid="week-complete"
            >
              <p className="font-poster text-[20px] leading-tight">
                {week !== program.durationWeeks || program.steady
                  ? 'Settimana completata!'
                  : program.openEnded
                    ? 'Progressione completata!'
                    : 'Scheda finita!'}
              </p>
              <p className="mb-3 text-sm text-ink-soft">Manda il riepilogo al tuo PT</p>
              <ShareWeekButton
                week={{
                  programId: selectedProgram,
                  weekNumber: week,
                  days: weekDays,
                  startDate: overrideWeek == null ? (program.startDate ?? programStartDate) : null,
                }}
                variant="primary"
              />
            </div>
          ) : undefined
        }
        setLog={{
          runId: String(run.startedAt),
          date: run.dateStr,
          onLogSet: (exercise, setNumber, set) => {
            if (exercise.track) logSet(setLogMeta(exercise.track, exercise.name), setNumber, set)
          },
          onLogExtra: (exercise, setNumber, index, set) => {
            if (exercise.track) logExtra(setLogMeta(exercise.track, exercise.name), setNumber, index, set)
          },
          plannedKg: (entry) =>
            entry.programId === selectedProgram ? plannedKgFor(program, entry.track, entry.weekNumber) : undefined,
          stallAdvice: !/scarico/i.test(findProgramWeek(program, week)?.theme ?? ''),
        }}
      />
      <SkipConfirmDialog
        open={askExit}
        title="Uscire dall'allenamento?"
        message="Le serie fatte restano salvate: dalla sessione puoi riprendere con «Riprendi»."
        confirmLabel="Esci"
        onConfirm={() => {
          setAskExit(false)
          handleExit()
        }}
        onCancel={() => setAskExit(false)}
      />
    </motion.div>
  )
}
