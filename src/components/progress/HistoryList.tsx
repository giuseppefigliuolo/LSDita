import { useState } from 'react'
import PosterPill from '../ui/PosterPill'
import SessionCard from './SessionCard'
import type { CompletedWorkout, TrainingProgram, WorkoutNote } from '../../types'
import { groupHistoryByWeek, historyDayLabel, HISTORY_OPEN_WEEKS, type HistoryWeek } from '../../utils/history'
import { RADIUS, SHADOW } from '../../styles/tokens'

interface Props {
  workouts: CompletedWorkout[]
  notes: WorkoutNote[]
  /** The active program: names the weeks and says how many sessions they plan */
  program: TrainingProgram | null
}

function sessionsLabel(week: HistoryWeek): string {
  if (week.planned != null) return `${week.done}/${week.planned} sessioni`
  const n = week.workouts.length
  return n === 1 ? '1 sessione' : `${n} sessioni`
}

function WeekHeader({ week }: { week: HistoryWeek }) {
  const title = week.theme ?? `Settimana ${week.weekNumber}`
  const count = sessionsLabel(week)
  const complete = week.planned != null && week.planned > 0 && week.done >= week.planned
  return (
    <h3
      className="mb-3 flex items-center gap-3"
      aria-label={`Settimana ${week.weekNumber}${week.theme ? ` · ${week.theme}` : ''} · ${count}`}
    >
      <span
        aria-hidden="true"
        className="flex size-14 shrink-0 -rotate-3 flex-col items-center justify-center border-[2.5px] border-plum bg-sun text-plum"
        style={{ borderRadius: RADIUS.stat, boxShadow: SHADOW.sm }}
      >
        <span className="font-mono text-[9px] font-bold uppercase leading-none tracking-[0.14em]">Sett.</span>
        <span className="font-timer text-[26px] leading-none">{week.weekNumber}</span>
      </span>
      <span aria-hidden="true" className="min-w-0 flex-1">
        {week.dateRange && (
          <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-plum-muted">
            {week.dateRange}
          </span>
        )}
        <span className="block font-poster text-[19px] leading-[1.15] text-plum">{title}</span>
      </span>
      <PosterPill variant={complete ? 'ink' : 'paper'} className="shrink-0">
        <span aria-hidden="true">{count}</span>
      </PosterPill>
    </h3>
  )
}

/**
 * Progressi "Storico": saved sessions by plan week, the latest first. The
 * last weeks are open; older ones wait behind "Mostra tutto".
 */
export default function HistoryList({ workouts, notes, program }: Props) {
  const [showAll, setShowAll] = useState(false)
  const weeks = groupHistoryByWeek(workouts, program)
  const hidden = weeks.length - HISTORY_OPEN_WEEKS
  const shown = showAll ? weeks : weeks.slice(0, HISTORY_OPEN_WEEKS)

  return (
    <section aria-labelledby="history-title" data-testid="history">
      <h2 id="history-title" className="mb-3 font-poster text-[22px] leading-tight text-plum">
        Storico
      </h2>
      <div className="space-y-6">
        {shown.map((week) => (
          <section key={week.weekNumber} data-testid="history-week">
            <WeekHeader week={week} />
            <ul className="space-y-3">
              {week.workouts.map((w) => (
                <SessionCard
                  key={w.id}
                  workout={w}
                  note={notes.find((n) => n.workoutId === w.id)}
                  kicker={historyDayLabel(w)}
                  testId="history-session"
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {hidden > 0 && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            aria-expanded={showAll}
            className="flex h-11 cursor-pointer items-center gap-1.5 border-2 border-plum bg-pastel-butter px-4 font-mono text-xs font-bold uppercase tracking-[0.1em] text-plum focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            style={{ borderRadius: RADIUS.pill, boxShadow: SHADOW.sm }}
          >
            {showAll ? 'Mostra meno' : `Mostra tutto · ${hidden === 1 ? 'un’altra settimana' : `altre ${hidden} settimane`}`}
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={showAll ? 'rotate-180' : ''}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      )}
    </section>
  )
}
