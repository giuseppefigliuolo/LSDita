import BottomSheet from '../ui/BottomSheet'
import PosterPill from '../ui/PosterPill'
import GradeChip from './GradeChip'
import type { Climb, CompletedWorkout, WorkoutNote } from '../../types'
import type { CalendarDay } from '../../utils/trainingCalendar'
import { formatSeconds, formatWeekdayDateIT, parseLocalDate } from '../../utils/dateUtils'
import { getDayTypeLabel } from '../../utils/programUtils'
import { ASCENT_TONES, STYLE_LABELS, formatAscent, frenchGrade, gradeTone } from '../../utils/climbGrades'
import { feelingOf, getWorkoutFeeling } from '../../utils/feelings'
import { sessionPastel } from '../../styles/sessionColors'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../../styles/tokens'

interface Props {
  day: CalendarDay
  notes: WorkoutNote[]
  onClose: () => void
}

const SECTION_TITLE = 'mb-2.5 font-poster text-[20px] leading-tight text-plum'

function SessionCard({ workout, note }: { workout: CompletedWorkout; note?: WorkoutNote }) {
  const pastel = sessionPastel(workout.dayType)
  const feeling = feelingOf(getWorkoutFeeling(workout, note))
  const markedOnly = workout.exercisesTotal === 0
  const skipped = workout.skippedExercises?.length ?? 0
  return (
    <li
      data-testid="day-session"
      className="flex overflow-hidden border-[2.5px] border-plum bg-paper"
      style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
    >
      <span
        aria-hidden="true"
        className={`w-3.5 shrink-0 border-r-2 border-plum ${workout.partial ? 'border-dashed' : ''}`}
        style={{
          background: workout.partial
            ? `repeating-linear-gradient(135deg, ${pastel} 0 4px, ${COLOR.paper} 4px 8px)`
            : pastel,
        }}
      />
      <div className="min-w-0 flex-1 px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-plum-muted">
              {getDayTypeLabel(workout.dayType)} · Settimana {workout.weekNumber}
            </p>
            <p className="text-[15px] font-extrabold leading-snug text-plum">{workout.dayTitle}</p>
          </div>
          {feeling && (
            <span className="flex shrink-0 flex-col items-center" title={feeling.label}>
              <span aria-hidden="true" className="text-[26px] leading-none">{feeling.emoji}</span>
              <span className="mt-0.5 text-[10px] font-bold text-plum-muted">{feeling.label}</span>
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

function ClimbRow({ climb }: { climb: Climb }) {
  const g = gradeTone(climb.grade)
  const a = ASCENT_TONES[climb.ascentType] ?? ASCENT_TONES.redpoint
  return (
    <li
      data-testid="day-climb"
      className="flex items-stretch overflow-hidden border-[2.5px] border-plum bg-paper"
      style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
    >
      <span
        className="flex w-14 shrink-0 items-center justify-center border-r-2 border-plum font-timer text-base"
        style={{ backgroundColor: g.bg, color: g.text, textShadow: posterOutline(1, 2) }}
      >
        {frenchGrade(climb.grade)}
      </span>
      <div className="min-w-0 flex-1 px-3 py-2.5">
        <p className="truncate text-sm font-extrabold text-plum">{climb.name}</p>
        <p className="flex items-center gap-1 truncate text-xs text-brown">
          <span className="font-bold">{STYLE_LABELS[climb.style] ?? climb.style}</span>
          {climb.location && (
            <>
              <span aria-hidden="true">·</span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
                <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
                <circle cx="12" cy="9.5" r="2.5" />
              </svg>
              <span className="truncate">{climb.location}</span>
            </>
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-center pr-3">
        <span
          className="border-2 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
          style={{ backgroundColor: a.bg, color: a.text, borderColor: a.border, borderRadius: RADIUS.pill }}
        >
          {formatAscent(climb.ascentType, climb.attempts)}
        </span>
      </div>
    </li>
  )
}

function EmptyDay({ day }: { day: CalendarDay }) {
  const copy = day.isFuture
    ? { title: 'Ancora da scrivere', body: 'Questo giorno deve ancora arrivare: torna a raccontarlo.' }
    : day.isToday
      ? { title: 'Oggi è ancora libero', body: 'Un allenamento, una scalata o un buon riposo: decidi tu.' }
      : { title: 'Giorno di riposo', body: 'Anche il recupero fa parte dell’allenamento. Le dita ringraziano.' }
  return (
    <div data-testid="day-empty" className="flex flex-col items-center px-4 py-6 text-center">
      <span
        aria-hidden="true"
        className="mb-3 flex size-16 items-center justify-center rounded-full border-2 border-plum bg-pastel-lavender shadow-[3px_3px_0_var(--color-plum)]"
      >
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={COLOR.plum} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
        </svg>
      </span>
      <p className="font-poster text-[22px] leading-tight text-plum">{copy.title}</p>
      <p className="mt-1 max-w-[260px] text-sm text-brown">{copy.body}</p>
    </div>
  )
}

/** Everything done on one calendar day: sessions first, then climbs */
export default function CalendarDaySheet({ day, notes, onClose }: Props) {
  const date = parseLocalDate(day.iso)
  const [weekday, ...rest] = formatWeekdayDateIT(date).split(' ')
  const empty = day.workouts.length === 0 && day.climbs.length === 0

  return (
    <BottomSheet onClose={onClose} dragFrom="sheet" showCloseButton>
      {() => (
        <div data-testid="calendar-day-sheet" className="px-5 pb-[calc(28px+env(safe-area-inset-bottom,0px))]">
          <header className="mb-4 pr-12">
            <p className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-plum-muted">
              {weekday}
              {day.isToday && <PosterPill variant="ink">Oggi</PosterPill>}
            </p>
            <h2 className="font-poster text-[28px] leading-[1.1] text-plum">{rest.join(' ')}</h2>
          </header>

          {empty && <EmptyDay day={day} />}

          {day.workouts.length > 0 && (
            <section className="mb-5">
              <h3 className={SECTION_TITLE}>
                {day.workouts.length === 1 ? 'Allenamento' : `Allenamenti · ${day.workouts.length}`}
              </h3>
              <ul className="space-y-3">
                {day.workouts.map((w) => (
                  <SessionCard key={w.id} workout={w} note={notes.find((n) => n.workoutId === w.id)} />
                ))}
              </ul>
            </section>
          )}

          {day.climbs.length > 0 && (
            <section className="mb-2">
              <h3 className={`${SECTION_TITLE} flex items-center gap-2`}>
                Arrampicata
                {day.topGrade && <GradeChip grade={day.topGrade} size="md" />}
              </h3>
              <ul className="space-y-3">
                {day.climbs.map((c) => (
                  <ClimbRow key={c.id} climb={c} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </BottomSheet>
  )
}
