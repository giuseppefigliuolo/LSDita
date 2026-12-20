import { Fragment, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import IconButton from '../components/ui/IconButton'
import Button from '../components/ui/Button'
import GuideSectionCard from '../components/ui/GuideSectionCard'
import LinkCard from '../components/ui/LinkCard'
import LoadCard from '../components/LoadCard'
import EditDayModal from '../components/edit-day/EditDayModal'
import HeroCard from '../components/workout-day/HeroCard'
import ExerciseRow from '../components/workout-day/ExerciseRow'
import ExerciseDetailSheet from '../components/workout-day/ExerciseDetailSheet'
import SessionActionBar from '../components/workout-day/SessionActionBar'
import FallLadderCard from '../components/falls/FallLadderCard'
import type { Exercise, GuideSection } from '../types'
import { dayOverrideKey, useSettingsStore } from '../store/useSettingsStore'
import {
  resumableSession,
  useSessionProgressStore,
} from '../store/useSessionProgressStore'
import { useProgramStartDate, useWorkoutStore } from '../store/useWorkoutStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { useElementHeight } from '../hooks/useElementHeight'
import { getProgram } from '../utils/getProgram'
import { getDistinctLoads } from '../utils/benchmarks'
import {
  findProgramWeek,
  getWorkoutForDay,
  getDayTypeLabel,
  getSessionLabel
} from '../utils/programUtils'
import { toLocalISODate } from '../utils/dateUtils'
import { useToday } from '../hooks/useToday'
import { getDayStatus, lastFullRun } from '../utils/dayStatus'
import { getJumpsetPartner, jumpsetDayNote } from '../utils/jumpset'
import { estimateSessionSeconds, formatDurationEstimate, formatTimeTaken } from '../utils/sessionDuration'
import { useLiftsAsDone } from '../hooks/useLiftsAsDone'
import { formatSets, getTrackHistory } from '../utils/setLog'
import { useSetLogStore } from '../store/useSetLogStore'
import { defaultLogDate, plannedDate, runToEdit, weekStartDate } from '../utils/manualLog'

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.03 } }
}
const fadeUp = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2 } }
}

/** Room between the last of the page and the fixed bar, scrolled to the end */
const DAY_END_ROOM = 32

export default function WorkoutDay() {
  const { weekNumber, dayOfWeek } = useParams<{
    weekNumber: string
    dayOfWeek: string
  }>()
  const navigate = useNavigate()
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(
    null
  )
  const [editing, setEditing] = useState(false)
  // The fixed CTA bar must never cover the last of the page ("Fatta senza
  // telefono?", "Segna come completata"): pad the page by its height, plus
  // room so the last card doesn't sit right on the bar's border.
  const [barRef, barHeight] = useElementHeight<HTMLDivElement>(104)
  const { selectedProgram } = useSettingsStore()
  const { completedWorkouts, markComplete } = useWorkoutStore()
  const sessionKey = dayOverrideKey(selectedProgram, Number(weekNumber), dayOfWeek ?? '')
  const savedSession = useSessionProgressStore((s) => s.sessions[sessionKey])
  const clearSession = useSessionProgressStore((s) => s.clearSession)
  // Exercise loads are resolved from the benchmark results: re-render when they change
  useBenchmarkStore((s) => s.results)
  useBenchmarkStore((s) => s.bodyweightKg)
  const logEntries = useSetLogStore((s) => s.entries)
  const lifts = useLiftsAsDone()
  const program = getProgram(selectedProgram)
  const today = useToday()

  const week = Number(weekNumber)
  const day = getWorkoutForDay(program, week, dayOfWeek ?? '')
  const programStart = useProgramStartDate(selectedProgram)
  // The session's own day: in a week gone by, its planned day (or the week's last), else today
  const weekStart = weekStartDate(program, programStart, week)
  const sessionDate = defaultLogDate({ planned: plannedDate(weekStart, dayOfWeek ?? ''), weekStart, today })

  if (!day) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-brown">Workout non trovato</p>
      </div>
    )
  }

  const weekData = findProgramWeek(program, week)
  const sessionLabel = weekData
    ? getSessionLabel(weekData.days, day.dayOfWeek)
    : ''
  const exercisesDuration = formatDurationEstimate(estimateSessionSeconds(day.exercises, lifts))
  // Beside the estimate, the time it really took: not for a session whose duration is written on it
  const lastRun = day.durationLabel ? undefined : lastFullRun(completedWorkouts, day, selectedProgram)
  const jumpsetNote = jumpsetDayNote(day.exercises)
  const guideBefore = day.guide?.filter((s) => !s.afterExercises) ?? []
  const guideAfter = day.guide?.filter((s) => s.afterExercises) ?? []
  const hasGuide = guideBefore.length + guideAfter.length > 0
  const hasExercises = day.exercises.length > 0
  const loads = program.benchmarks ? getDistinctLoads(day.exercises) : []
  const resumable = resumableSession(
    savedSession,
    day.exercises.map((e) => e.id)
  )
  const activePath = `/workout/${weekNumber}/${dayOfWeek}/active`
  const isDone = getDayStatus(completedWorkouts, week, day, today) === 'done'
  // "Registra a mano" corrects the day's run when there is one
  const runToFix = runToEdit(completedWorkouts, week, day)
  const manualLink = !runToFix
    ? { title: 'Fatta senza telefono?', subtitle: 'Registrala a mano: giorno, chili e ripetizioni' }
    : runToFix.partial
      ? { title: 'Finita senza telefono?', subtitle: 'Completala a mano con quello che manca' }
      : { title: 'Modifica la sessione', subtitle: 'Correggi giorno, chili, ripetizioni e serie' }

  /** A guide section; the one about the falls brings the "Scala del volo" card under it */
  function renderGuide(section: GuideSection) {
    return (
      <Fragment key={section.title}>
        <motion.div variants={fadeUp}>
          <GuideSectionCard section={section} />
        </motion.div>
        {section.fallLadder && (
          <motion.div variants={fadeUp}>
            <FallLadderCard programId={selectedProgram} benchmarks={program.benchmarks} weekNumber={week} date={sessionDate} />
          </motion.div>
        )}
      </Fragment>
    )
  }

  function handleMarkDone() {
    if (!day || isDone) return
    const now = new Date()
    const dateStr = toLocalISODate(now)
    markComplete({
      id: `${week}-${day.dayOfWeek}-${dateStr}`,
      date: dateStr,
      weekNumber: week,
      programId: selectedProgram,
      dayType: day.type,
      dayTitle: day.title,
      completedAt: now.toISOString(),
      durationSeconds: 0,
      exercisesCompleted: 0,
      exercisesTotal: 0,
      skippedExercises: []
    })
  }

  return (
    <div className="min-h-dvh bg-page text-ink">
      <header className="px-5 pt-4 pb-4 ios-app:pt-8">
        <div className="flex items-center gap-3">
          <IconButton onClick={() => navigate(-1)} aria-label="Indietro">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </IconButton>
          <h1 className="min-w-0 flex-1 text-center font-poster text-[22px] leading-[1.1]">{sessionLabel}</h1>
          <IconButton onClick={() => setEditing(true)} aria-label="Modifica sessione">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
            </svg>
          </IconButton>
        </div>
        {/*
          A row of its own, the whole width, so "Settimana 11 · Blocco 3 · Taper
          e test finale" reads in full. When it doesn't fit, the block goes to
          the next line whole: "Settimana 10 ·" over "Blocco 3 · Resistenza, dita protette"
        */}
        <p className="mt-1 text-center text-[13px] font-semibold leading-snug text-ink-muted">
          Settimana {week}
          {weekData && (
            <>
              {' · '}
              <span className="inline-block">{weekData.theme}</span>
            </>
          )}
        </p>
      </header>

      <motion.div
        className="px-5 pt-2 max-w-lg mx-auto"
        style={{ paddingBottom: barHeight + DAY_END_ROOM }}
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={fadeUp}>
          <HeroCard
            typeLabel={getDayTypeLabel(day.type)}
            title={day.title}
            description={day.description}
            exerciseCount={hasGuide ? null : day.exercises.length}
            durationLabel={day.durationLabel ?? exercisesDuration}
            lastDuration={lastRun && formatTimeTaken(lastRun.durationSeconds)}
            intensity={day.intensity}
          />
        </motion.div>

        {(program.warmup && day.warmupNote) || (program.benchmarks && day.recordsTests) ? (
          <div className="space-y-3 mt-4">
            {program.warmup && day.warmupNote && (
              <motion.div variants={fadeUp}>
                <LinkCard
                  variant="primary"
                  eyebrow="Prima"
                  title={program.warmup.title}
                  subtitle={day.warmupNote}
                  onClick={() => navigate('/warmup')}
                />
              </motion.div>
            )}
            {program.benchmarks && day.recordsTests && (
              <motion.div variants={fadeUp}>
                <LinkCard
                  variant="secondary"
                  eyebrow="Test"
                  title="Registra i risultati"
                  subtitle={program.benchmarks.summary}
                  onClick={() => navigate('/tests')}
                />
              </motion.div>
            )}
          </div>
        ) : null}

        {guideBefore.length > 0 && (
          <div className="space-y-3 mt-6">
            {guideBefore.map(renderGuide)}
          </div>
        )}

        {hasExercises && (
          <>
            <motion.div variants={fadeUp} className="mt-8 mb-3">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-poster text-[22px] leading-tight">
                  {day.exercisesTitle ?? 'Esercizi'}
                </h2>
                <span className="shrink-0 font-mono text-[11px] uppercase text-brown">
                  set × rep
                </span>
              </div>
              {(jumpsetNote || day.exercisesNote) && (
                <p className="mt-1 text-xs leading-relaxed text-ink-soft" data-testid="exercises-note">
                  {[jumpsetNote, day.exercisesNote].filter(Boolean).join(' ')}
                </p>
              )}
            </motion.div>

            {program.benchmarks && loads.length > 0 && (
              <motion.div variants={fadeUp} className="mb-3">
                <LoadCard
                  programId={selectedProgram}
                  config={program.benchmarks}
                  loads={loads}
                />
              </motion.div>
            )}

            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute bottom-[30px] top-[30px] left-[22px] border-l-2 border-dashed border-line"
              />
              <ul className="relative">
                {day.exercises.map((exercise, index) => (
                  <motion.li key={exercise.id} variants={fadeUp}>
                    <ExerciseRow
                      exercise={exercise}
                      index={index}
                      jumpsetWith={(() => {
                        const p = getJumpsetPartner(day.exercises, index)
                        return p == null ? undefined : day.exercises[p].name
                      })()}
                      lastTime={(() => {
                        const last = exercise.track
                          ? getTrackHistory(logEntries, exercise.track)[0]
                          : undefined
                        return last ? formatSets(last.sets, exercise) : undefined
                      })()}
                      onTap={() => setSelectedExercise(exercise)}
                    />
                  </motion.li>
                ))}
              </ul>
            </div>
          </>
        )}

        {guideAfter.length > 0 && (
          <div className="space-y-3 mt-6">
            {guideAfter.map(renderGuide)}
          </div>
        )}

        {hasExercises && (
          <motion.div variants={fadeUp} className="mt-8">
            <button
              type="button"
              data-testid="manual-log-link"
              onClick={() => navigate(`/workout/${weekNumber}/${dayOfWeek}/log`)}
              className="flex w-full min-h-11 cursor-pointer items-center gap-3 rounded-[20px] border-2 border-dashed border-line px-3.5 py-3 text-left text-ink transition-colors active:bg-surface focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet"
            >
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-line bg-pastel-butter"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-extrabold leading-tight">{manualLink.title}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">{manualLink.subtitle}</span>
              </span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </motion.div>
        )}

        {hasGuide && hasExercises && (
          <motion.div variants={fadeUp} className="mt-6">
            <Button
              variant="ghost"
              fullWidth
              disabled={isDone}
              onClick={handleMarkDone}
            >
              {isDone ? '✓ Sessione completata' : '✓ Segna la sessione come completata'}
            </Button>
          </motion.div>
        )}

      </motion.div>

      {/* Fixed bottom bar; the list above is padded by its measured height */}
      <SessionActionBar
        ref={barRef}
        hasExercises={hasExercises}
        hasGuide={hasGuide}
        duration={exercisesDuration}
        exerciseCount={day.exercises.length}
        resumeIndex={resumable?.exerciseIndex ?? null}
        isDone={isDone}
        onStart={() => navigate(activePath)}
        onRestart={() => {
          clearSession(sessionKey)
          navigate(activePath)
        }}
        onResume={() => navigate(activePath, { state: { resume: true } })}
        onMarkDone={handleMarkDone}
      />

      <AnimatePresence>
        {selectedExercise && (
          <ExerciseDetailSheet
            exercise={selectedExercise}
            sessionTitle={day.title}
            onClose={() => setSelectedExercise(null)}
          />
        )}
        {editing && (
          <EditDayModal
            day={day}
            weekNumber={week}
            programId={selectedProgram}
            onClose={() => setEditing(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
