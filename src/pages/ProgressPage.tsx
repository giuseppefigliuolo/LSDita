import { motion } from 'framer-motion'
import { useWorkoutStore } from '../store/useWorkoutStore'
import Card from '../components/ui/Card'
import TrainingCalendar from '../components/progress/TrainingCalendar'
import { formatSeconds } from '../utils/dateUtils'
import { feelingOf, getWorkoutFeeling } from '../utils/feelings'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../styles/tokens'

export default function ProgressPage() {
  const { completedWorkouts, notes, getCompletedCount, getStreak } = useWorkoutStore()

  const totalDuration = completedWorkouts.reduce((sum, w) => sum + w.durationSeconds, 0)
  const totalExercises = completedWorkouts.reduce((sum, w) => sum + w.exercisesCompleted, 0)

  const sortedWorkouts = [...completedWorkouts].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  )

  return (
    <motion.div
      className="px-4 pt-6 pb-6 max-w-lg mx-auto"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <h1 className="text-3xl mb-1" style={{ fontFamily: 'var(--font-display)' }}>Progressi</h1>
      <p className="text-brown text-sm mb-6">Il tuo percorso di allenamento</p>

      <div className="grid grid-cols-2 gap-3 mb-6">
        <StatBlock label="Allenamenti" value={String(getCompletedCount())} color="text-poster-red" />
        <StatBlock label="Streak" value={`${getStreak()} giorni`} color="text-mustard" outlined />
        <StatBlock label="Tempo totale" value={formatSeconds(totalDuration)} color="text-teal-ink" />
        <StatBlock label="Esercizi" value={String(totalExercises)} color="text-violet" />
      </div>

      <div className="mb-8">
        <TrainingCalendar />
      </div>

      {sortedWorkouts.length > 0 && (
        <>
          <h2 className="text-xs font-semibold uppercase tracking-widest text-plum-muted mb-3">
            Storico
          </h2>
          <div className="space-y-2">
            {sortedWorkouts.map((workout) => {
              const note = notes.find((n) => n.workoutId === workout.id)
              const feeling = feelingOf(getWorkoutFeeling(workout, note))
              return (
                <Card key={workout.id}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold text-plum">{workout.dayTitle}</p>
                      <p className="text-xs text-brown">
                        Settimana {workout.weekNumber} — {new Date(workout.completedAt).toLocaleDateString('it-IT')}
                      </p>
                      <div className="flex items-center gap-3 mt-1 text-[11px] text-plum-muted">
                        {workout.exercisesTotal === 0 ? (
                          <span>Segnata come completata</span>
                        ) : (
                          <>
                            <span>{workout.exercisesCompleted}/{workout.exercisesTotal} esercizi</span>
                            <span>{formatSeconds(workout.durationSeconds)}</span>
                          </>
                        )}
                        {workout.partial && (
                          <span className="text-poster-red-ink font-semibold">Interrotta</span>
                        )}
                        {workout.skippedExercises.length > 0 && (
                          <span className="text-danger">{workout.skippedExercises.length} saltati</span>
                        )}
                      </div>
                      {note && (
                        <p className="text-xs text-brown mt-2 italic">"{note.text}"</p>
                      )}
                    </div>
                    {feeling && (
                      <span className="text-xl" title={feeling.label}>{feeling.emoji}</span>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}

      {sortedWorkouts.length === 0 && (
        <div className="text-center py-12">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={COLOR.plumMuted} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-2">
            <circle cx="12" cy="5" r="2" />
            <path d="M7 21l3-9 2 3 2-3 3 9" />
            <path d="M9 12l-2-4h10l-2 4" />
          </svg>
          <p className="text-brown">Completa il tuo primo allenamento!</p>
          <p className="text-xs text-plum-muted mt-1">Le statistiche appariranno qui</p>
        </div>
      )}
    </motion.div>
  )
}

function StatBlock({
  label,
  value,
  color,
  outlined = false,
}: {
  label: string
  value: string
  color: string
  /** Poster outline for a light colour (gold) that can't reach 3:1 on paper by itself */
  outlined?: boolean
}) {
  return (
    <div className="bg-paper border-[2.5px] border-plum p-4" style={{ borderRadius: RADIUS.stat, boxShadow: SHADOW.sm }}>
      <p
        className={`text-xl font-bold font-timer ${color}`}
        style={outlined ? { textShadow: posterOutline(1, 2) } : undefined}
      >
        {value}
      </p>
      <p className="text-[11px] uppercase tracking-wider text-plum-muted mt-1">{label}</p>
    </div>
  )
}
