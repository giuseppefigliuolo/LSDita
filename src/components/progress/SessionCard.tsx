import PosterPill from '../ui/PosterPill'
import type { CompletedWorkout, WorkoutNote } from '../../types'
import { formatSeconds } from '../../utils/dateUtils'
import { getDayTypeLabel } from '../../utils/programUtils'
import { feelingOf, getWorkoutFeeling } from '../../utils/feelings'
import { sessionPastel } from '../../styles/sessionColors'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'

interface Props {
  workout: CompletedWorkout
  note?: WorkoutNote
  /** After the session type in the small line on top: "Settimana 9", or the day in the Storico */
  kicker: string
  testId?: string
}

/**
 * One saved session, Poster style: a strip of its type colour (hatched when
 * interrupted), type and title, feeling, then duration, exercises and note.
 * Shared by the calendar day sheet and the Storico.
 */
export default function SessionCard({ workout, note, kicker, testId = 'day-session' }: Props) {
  const pastel = sessionPastel(workout.dayType)
  const feeling = feelingOf(getWorkoutFeeling(workout, note))
  const markedOnly = workout.exercisesTotal === 0
  const skipped = workout.skippedExercises?.length ?? 0
  return (
    <li
      data-testid={testId}
      className="flex overflow-hidden border-[2.5px] border-line bg-surface"
      style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
    >
      <span
        aria-hidden="true"
        className={`w-3.5 shrink-0 border-r-2 border-line ${workout.partial ? 'border-dashed' : ''}`}
        style={{
          background: workout.partial
            ? `repeating-linear-gradient(135deg, ${pastel} 0 4px, ${COLOR.surface} 4px 8px)`
            : pastel,
        }}
      />
      <div className="min-w-0 flex-1 px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-ink-muted">
              {getDayTypeLabel(workout.dayType)} · {kicker}
            </p>
            <p className="text-[15px] font-extrabold leading-snug text-ink">{workout.dayTitle}</p>
          </div>
          {feeling && (
            <span className="flex shrink-0 flex-col items-center" title={feeling.label}>
              <span aria-hidden="true" className="text-[26px] leading-none">{feeling.emoji}</span>
              <span className="mt-0.5 text-[10px] font-bold text-ink-muted">{feeling.label}</span>
            </span>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {workout.partial && (
            <PosterPill variant="ink">Interrotta</PosterPill>
          )}
          {markedOnly ? (
            <PosterPill>Segnata come completata</PosterPill>
          ) : (
            <>
              <PosterPill>⏱ {formatSeconds(workout.durationSeconds)}</PosterPill>
              <PosterPill>
                {workout.exercisesCompleted}/{workout.exercisesTotal} esercizi
              </PosterPill>
            </>
          )}
          {skipped > 0 && <PosterPill>{skipped} saltati</PosterPill>}
        </div>
        {note?.text && (
          <p className="mt-2 border-l-[3px] border-sand pl-2.5 text-[13px] italic leading-snug text-brown">
            “{note.text}”
          </p>
        )}
      </div>
    </li>
  )
}
