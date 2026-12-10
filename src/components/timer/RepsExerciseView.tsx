import type { ReactNode } from 'react'
import type { Exercise } from '../../types'
import ExerciseNotesButton from './ExerciseNotesButton'
import ActiveExerciseScreen, { PrimaryBarButton, SkipExerciseButton } from './ActiveExerciseScreen'
import { getLimb, getSideAt } from '../../utils/sides'
import { getLoadTag } from '../../utils/loadTag'
import { hasRepsPerSet, repsGoal } from '../../utils/setLog'

interface RepsExerciseViewProps {
  exercise: Exercise
  exerciseIndex: number
  weekNumber?: number
  currentSet: number
  onSetDone: () => void
  onSkipExercise: () => void
  onOpenInfo: () => void
  onOpenNotes: () => void
  onClose: () => void
  actionsHidden?: boolean
  /** Set log (kg × reps) shown under the reps, saved by the main button */
  logger?: ReactNode
  /** Main button label (default "Allez") */
  doneLabel?: string
  /** Added to the caption with the set log, e.g. "poi dropset" */
  captionExtra?: string
  /** What follows with no rest (a jumpset), on its own line under the caption */
  thenUp?: string
}

/** View for `reps`-type exercises (no timer, just a tap-to-complete button). */
export default function RepsExerciseView({
  exercise,
  exerciseIndex,
  weekNumber,
  currentSet,
  onSetDone,
  onSkipExercise,
  onOpenInfo,
  onOpenNotes,
  onClose,
  actionsHidden,
  logger,
  doneLabel = 'Allez',
  captionExtra,
  thenUp,
}: RepsExerciseViewProps) {
  return (
    <ActiveExerciseScreen
      title={exercise.name}
      exerciseIndex={exerciseIndex}
      weekNumber={weekNumber}
      onClose={onClose}
      onOpenInfo={onOpenInfo}
      actionsHidden={actionsHidden}
      progress={{ total: exercise.sets, current: currentSet, state: 'active' }}
      side={getSideAt(exercise, currentSet, 1)}
      limb={getLimb(exercise)}
      contentKey={`${exerciseIndex}-reps-${currentSet}`}
      // A range shows as the coach writes it ("10–12"), not one of its ends
      value={repsGoal(exercise, currentSet)}
      label="Ripetizioni"
      // With the set log the kilos are in it: the plan goes in the caption, not in a load tag.
      // The big number already says the reps; the caption repeats only a list of them ("8 · 8 · 6")
      caption={
        logger ? (
          <>
            {[hasRepsPerSet(exercise) && `Obiettivo ${exercise.repsTarget}`, exercise.weight, captionExtra]
              .filter(Boolean)
              .join(' · ')}
            {thenUp && (
              // One line: two would push the set logger onto the caption at 320
              <span className="mt-1.5 block max-w-full truncate text-poster-red-ink" data-testid="then-up">
                ⇄ {thenUp}
              </span>
            )}
          </>
        ) : hasRepsPerSet(exercise)
            ? `Obiettivo ${exercise.repsTarget}`
            : undefined
      }
      loadTag={logger ? null : getLoadTag(exercise)}
      compact={Boolean(logger)}
      footer={logger}
      actions={
        <>
          <SkipExerciseButton onClick={onSkipExercise} />
          <PrimaryBarButton onClick={onSetDone} aria-label="Serie fatta" settle>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {doneLabel}
          </PrimaryBarButton>
          <ExerciseNotesButton size="lg" exerciseId={exercise.id} onClick={onOpenNotes} />
        </>
      }
    />
  )
}
