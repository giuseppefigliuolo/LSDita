import { useState } from 'react'
import type { Exercise, WorkoutPhase } from '../../types'
import ExerciseNotesButton from './ExerciseNotesButton'
import Button from '../ui/Button'
import IconButton from '../ui/IconButton'
import ActiveExerciseScreen, { PrimaryBarButton, SkipExerciseButton } from './ActiveExerciseScreen'
import { getLimb, getRunnerSide } from '../../utils/sides'
import { getLoadTag } from '../../utils/loadTag'
import { canAdjustLoad } from '../../utils/hangLoad'
import HangLoadSheet from './HangLoadSheet'
import RestScreen, { type SavedSet } from './RestScreen'
import type { NextUp } from '../../utils/nextUp'

interface TimedExerciseViewProps {
  exercise: Exercise
  exerciseIndex: number
  weekNumber?: number
  phase: WorkoutPhase
  wasPausedPhase: WorkoutPhase | null
  currentSet: number
  currentRep: number
  timeRemaining: number
  /** Length of the running timer, in seconds */
  timerDuration: number
  onPause: () => void
  onResume: () => void
  onSkipTimer: () => void
  /** Adds 30 seconds to the rest under way */
  onExtendRest: () => void
  onSkipExercise: () => void
  /** Ends the exercise as completed; offered only when `exercise.canFinishEarly` */
  onFinishExercise: () => void
  onOpenInfo: () => void
  onOpenNotes: () => void
  onClose: () => void
  actionsHidden?: boolean
  /** During the rest between sets: what comes next ("Poi: Spinte · serie 2") */
  nextUp?: string
  /** Between sets of a lift: the set just logged (Trazioni, "serie 2 · 80 kg × 8"), with a pencil to correct it */
  lastSet?: SavedSet
  /**
   * Between sets of a `reps` exercise: what comes next, for the "Dopo" card
   * of the rest screen (null: the session is over). The rest of a timed
   * exercise keeps the hourglass and `nextUp`.
   */
  nextCard?: NextUp | null
  /** Hangboard: kilos hung over the card's load (negative = under) */
  loadAdjust?: number
  /** Given, tapping a CR load opens "−1 / +1 kg" (while you get ready and between sets) */
  onChangeLoad?: (delta: number) => void
}

/**
 * View for timer-based exercises (`timed_hang`, `timed_hold`, `repeaters`,
 * `timed_stretch`), also used for the rest between sets of `reps` exercises.
 * Displays the seconds left as an hourglass plus pause/skip controls.
 */
export default function TimedExerciseView({
  exercise,
  exerciseIndex,
  weekNumber,
  phase,
  wasPausedPhase,
  currentSet,
  currentRep,
  timeRemaining,
  timerDuration,
  onPause,
  onResume,
  onSkipTimer,
  onExtendRest,
  onSkipExercise,
  onFinishExercise,
  onOpenInfo,
  onOpenNotes,
  onClose,
  actionsHidden,
  nextUp,
  lastSet,
  nextCard,
  loadAdjust = 0,
  onChangeLoad,
}: TimedExerciseViewProps) {
  const activePhase = phase === 'paused' ? (wasPausedPhase ?? 'hanging') : phase
  const isRest = activePhase === 'resting' || activePhase === 'set_rest'
  const hasReps = exercise.repsPerSet > 1

  // Offered between sets once at least one is done, never mid-hang
  const setsDone = activePhase === 'set_rest' ? currentSet : currentSet - 1
  const showFinish =
    exercise.canFinishEarly === true &&
    setsDone >= 1 &&
    activePhase !== 'hanging' &&
    activePhase !== 'exercise_complete'

  // The load is moved while you set it up (countdown) or between sets, never mid-hang
  const canEditLoad = onChangeLoad != null && canAdjustLoad(exercise) && activePhase !== 'hanging'
  // The timer waits while the load is changed (a countdown would run out under the sheet)
  const [editingLoad, setEditingLoad] = useState<{ pausedHere: boolean } | null>(null)
  const openLoad = () => {
    const pausedHere = phase !== 'paused'
    if (pausedHere) onPause()
    setEditingLoad({ pausedHere })
  }
  const closeLoad = () => {
    if (editingLoad?.pausedHere) onResume()
    setEditingLoad(null)
  }

  const finishButton = (
    <Button variant="ghost" size="md" onClick={onFinishExercise}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
      Ho finito
    </Button>
  )

  // The circles count sets; a rest between reps still belongs to the set under way
  const progressState: 'active' | 'complete' =
    activePhase === 'set_rest' || activePhase === 'exercise_complete' ? 'complete' : 'active'

  const isCountdownPhase =
    phase === 'countdown' ||
    (phase === 'paused' && wasPausedPhase === 'countdown')

  // During the rest between reps, the rep coming next
  const shownRep = activePhase === 'resting' ? currentRep + 1 : currentRep
  const caption = phase === 'paused'
    ? 'In pausa'
    : isCountdownPhase
      ? 'Posizionati!'
      : hasReps && (activePhase === 'hanging' || activePhase === 'resting')
        ? `Rep ${shownRep} di ${exercise.repsPerSet}`
        : activePhase === 'set_rest'
          ? nextUp
          : undefined

  const actions = (
    <>
      <ExerciseNotesButton size="lg" exerciseId={exercise.id} onClick={onOpenNotes} />
      {phase === 'paused' ? (
        <PrimaryBarButton onClick={onResume} aria-label="Riprendi">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <polygon points="5 3 19 12 5 21" />
          </svg>
        </PrimaryBarButton>
      ) : (
        <PrimaryBarButton onClick={onPause} aria-label="Pausa">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        </PrimaryBarButton>
      )}
      <IconButton size="lg" tone="cream" onClick={onSkipTimer} aria-label="Salta timer">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {/* Fast forward: ends the timer; the ▶| next to it skips the set */}
          <polygon points="3 5 11 12 3 19 3 5" />
          <polygon points="12 5 20 12 12 19 12 5" />
        </svg>
      </IconButton>
      <SkipExerciseButton onClick={onSkipExercise} />
    </>
  )

  // The rest between sets of a lift: its own screen, the time and what comes next
  if (exercise.type === 'reps' && activePhase === 'set_rest' && nextCard !== undefined) {
    return (
      <RestScreen
        exerciseIndex={exerciseIndex}
        onClose={onClose}
        actionsHidden={actionsHidden}
        saved={lastSet}
        remaining={timeRemaining}
        total={timerDuration}
        paused={phase === 'paused'}
        onExtend={onExtendRest}
        extra={showFinish ? finishButton : undefined}
        next={nextCard}
        contentKey={`${exerciseIndex}-rest-${currentSet}`}
        side={getRunnerSide(exercise, activePhase, currentSet, currentRep)}
        limb={getLimb(exercise)}
        actions={actions}
      />
    )
  }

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
          state: progressState,
        }}
        side={getRunnerSide(exercise, activePhase, currentSet, currentRep)}
        limb={getLimb(exercise)}
        // A paused timer keeps its phase's key, so the hourglass freezes instead of re-mounting
        contentKey={`${exerciseIndex}-${activePhase}`}
        timer={
          phase === 'exercise_complete'
            ? undefined
            : {
                kind: isRest ? 'rest' : activePhase === 'countdown' ? 'prep' : 'work',
                remaining: timeRemaining,
                total: timerDuration,
                running: phase !== 'paused',
                onExtend: isRest ? onExtendRest : undefined,
              }
        }
        value={null}
        label="Completato"
        caption={caption}
        loadTag={phase === 'exercise_complete' ? null : getLoadTag(exercise)}
        onEditLoad={canEditLoad ? openLoad : undefined}
        footer={
          showFinish ? finishButton : lastSet && isRest ? (
            <button
              type="button"
              onClick={lastSet.onEdit}
              className="cursor-pointer rounded-full border-2 border-line bg-surface px-3 py-1 font-mono text-[13px] font-bold text-ink"
              data-testid="last-set"
            >
              {lastSet.name} {lastSet.text} ✎
            </button>
          ) : undefined
        }
        actions={actions}
      />
      {editingLoad && onChangeLoad && (
        <HangLoadSheet exercise={exercise} adjust={loadAdjust} onChange={onChangeLoad} onClose={closeLoad} />
      )}
    </>
  )
}
