import type { ReactNode } from 'react'
import type { Exercise, LoggedSet } from '../../types'
import ExerciseNotesButton from './ExerciseNotesButton'
import { PrimaryBarButton, SkipExerciseButton } from './ActiveExerciseScreen'
import SetStage, { ContextLine, PlatesPill } from './SetStage'
import RepsControl from './RepsControl'
import WeightControl from './WeightControl'
import LoadTag from '../ui/LoadTag'
import { getLimb, getSideAt } from '../../utils/sides'
import { getLoadTag } from '../../utils/loadTag'
import { hasRepsPerSet, parseRepsRange, repsGoal } from '../../utils/setLog'

/** The set log of a lift: kg × reps, changed in place and saved by "Fatto" */
export interface SetLog {
  value: LoggedSet
  onChange: (value: LoggedSet) => void
  /** Kilos per −/+ tap */
  kgStep: number
  /** Given, the step shows on the weight pill and a tap moves to the next one */
  onKgStepChange?: (step: number) => void
  /** The lift's step on the card, kept in the round of steps */
  ownKgStep?: number
  /** Barbell lifts: opens the plates for the kilos */
  onShowPlates?: () => void
}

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
  /** The set log: the big number and the weight pill become the kg × reps to save */
  log?: SetLog
  /** "Volta scorsa 24 kg × 10" (with the log) */
  lastTime?: string
  /** Main button label (default "Allez") */
  doneLabel?: string
  /** After the set without a rest, e.g. "poi 2 drop" */
  captionExtra?: string
  /** What follows in a jumpset: "poi Spinte con manubri" */
  thenUp?: string
  /** The label under the set bar (default "Serie 3 di 3"): "Drop 1 di 2" */
  setLabel?: string
  /** Re-keys the centre (default: the set) */
  contentKey?: string
  /** In place of "Fatto" and the ▶| (a drop's own) */
  actions?: ReactNode
}

/**
 * A set of a `reps` exercise, in the work set's orange: how many reps, with
 * what weight. With the set log the reps and the kilos are changed where
 * they are read (− and + beside them, typeable), "Fatto" saves them; without
 * it, the reps to do and the card's load.
 */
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
  log,
  lastTime,
  doneLabel = 'Allez',
  captionExtra,
  thenUp,
  setLabel,
  contentKey,
  actions,
}: RepsExerciseViewProps) {
  const loadTag = log ? null : getLoadTag(exercise)
  // The coach's range, said once: with the log the big number is the reps done
  const range = parseRepsRange(exercise.repsTarget)
  // A mini-set or a drop goes to failure: the set's range isn't its goal
  const goal = log && range && !setLabel ? `Obiettivo ${repsGoal(exercise, currentSet)}` : undefined
  const after = [goal, captionExtra].filter(Boolean).join(' · ')

  return (
    <SetStage
      tone="work"
      exerciseIndex={exerciseIndex}
      onClose={onClose}
      headerLabel={weekNumber != null ? `Settimana ${weekNumber}` : undefined}
      title={exercise.name}
      onOpenInfo={onOpenInfo}
      bar={{ total: exercise.sets, current: currentSet, label: setLabel ?? `Serie ${currentSet} di ${exercise.sets}` }}
      contentKey={contentKey ?? `${exerciseIndex}-reps-${currentSet}`}
      actionsHidden={actionsHidden}
      side={getSideAt(exercise, currentSet, 1)}
      limb={getLimb(exercise)}
      markerLift={log ? 120 : 60}
      actions={
        actions ?? (
          <>
            <ExerciseNotesButton size="lg" exerciseId={exercise.id} onClick={onOpenNotes} />
            <PrimaryBarButton onClick={onSetDone} aria-label="Serie fatta" settle>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {doneLabel}
            </PrimaryBarButton>
            <SkipExerciseButton onClick={onSkipExercise} />
          </>
        )
      }
    >
      {log ? (
        <>
          <RepsControl value={log.value.reps} onChange={(reps) => log.onChange({ ...log.value, reps })} />
          <div className="mt-7 flex w-full justify-center tiny:mt-4">
            <WeightControl
              tone="work"
              exercise={exercise}
              kg={log.value.kg}
              onChange={(kg) => log.onChange({ ...log.value, kg })}
              step={log.kgStep}
              onStepChange={log.onKgStepChange}
              ownStep={log.ownKgStep}
            />
          </div>
          <div className="mt-7 flex w-full flex-col items-center gap-1.5 tiny:mt-5">
            {lastTime && <LastTimeText text={lastTime} />}
            {after && <ContextLine>{after}</ContextLine>}
            {thenUp && (
              <ContextLine testId="then-up">
                <span aria-hidden="true">⇄ </span>
                {thenUp}
              </ContextLine>
            )}
            {log.onShowPlates && (
              <div className="mt-1.5">
                <PlatesPill onClick={log.onShowPlates} />
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* A range shows as the coach writes it ("10–12"), not one of its ends */}
          <RepsControl value={repsGoal(exercise, currentSet)} />
          {hasRepsPerSet(exercise) && (
            <div className="mt-5 w-full">
              <ContextLine>Obiettivo {exercise.repsTarget}</ContextLine>
            </div>
          )}
          {loadTag && (
            // Long weights wrap inside the screen margins instead of running to its edges
            <div className="mt-6 flex max-w-full justify-center px-5">
              <LoadTag tag={loadTag} size="sm" />
            </div>
          )}
        </>
      )}
    </SetStage>
  )
}

/** "Volta scorsa 24 kg × 10": the label muted, the set in ink */
function LastTimeText({ text }: { text: string }) {
  const m = text.match(/^(Volta scorsa)\s+(.*)$/)
  return (
    <ContextLine testId="last-time-line">
      {m ? (
        <>
          {m[1]} <span className="font-extrabold text-ink">{m[2]}</span>
        </>
      ) : (
        text
      )}
    </ContextLine>
  )
}
