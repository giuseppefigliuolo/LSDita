import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useProgramStartDate, useWorkoutStore } from '../store/useWorkoutStore'
import { useSettingsStore } from '../store/useSettingsStore'
import TrainingCalendar from '../components/progress/TrainingCalendar'
import HistoryList from '../components/progress/HistoryList'
import HangLoadsProgress from '../components/progress/HangLoadsProgress'
import FallLadderProgress from '../components/progress/FallLadderProgress'
import LiftsProgress from '../components/progress/LiftsProgress'
import BodyProgress from '../components/progress/BodyProgress'
import ShareWeekButton from '../components/pt/ShareWeekButton'
import { findProgramWeek, getActiveWeekNumber } from '../utils/programUtils'
import { formatSeconds } from '../utils/dateUtils'
import { getProgram } from '../utils/getProgram'
import { progressTotals } from '../utils/history'
import { useModeSetLog, useModeWorkouts } from '../hooks/useModeWorkouts'
import { useToday } from '../hooks/useToday'
import { computeStreak } from '../utils/streak'
import { formatVolume, listRecords, setLogTotals } from '../utils/setLog'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../styles/tokens'
import type { SetLogEntry } from '../types'

export default function ProgressPage() {
  const notes = useWorkoutStore((s) => s.notes)
  // In PT mode the gym's sessions only: no climbing in its totals and history
  const completedWorkouts = useModeWorkouts()
  const selectedProgram = useSettingsStore((s) => s.selectedProgram)
  const programStartDate = useProgramStartDate(selectedProgram)
  const ptMode = useSettingsStore((s) => s.ptMode)
  const overrideWeek = useSettingsStore((s) => s.currentWeek)
  const program = getProgram(selectedProgram)
  // The week to share follows the clock on a page left open
  useToday()
  const weekNumber = getActiveWeekNumber(program, programStartDate, overrideWeek)
  const weekDays = findProgramWeek(program, weekNumber)?.days ?? []
  const totals = progressTotals(completedWorkouts)
  const setLogEntries = useModeSetLog()

  return (
    <motion.div
      className="px-4 pt-6 pb-6 max-w-lg mx-auto ios-app:pt-8"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <h1 className="text-3xl mb-1" style={{ fontFamily: 'var(--font-display)' }}>Progressi</h1>
      <p className="text-brown text-sm mb-6">Il tuo percorso di allenamento</p>

      {ptMode ? (
        <GymTotals sessions={totals.sessions} entries={setLogEntries} />
      ) : (
        <div className="grid grid-cols-2 gap-3 mb-6">
          <StatBlock label="Allenamenti" value={String(totals.sessions)} color="text-poster-red" />
          <StatBlock label="Streak" value={`${computeStreak(completedWorkouts.map((w) => w.date))} giorni`} color="text-mustard" outlined />
          <StatBlock label="Tempo totale" value={formatSeconds(totals.seconds)} color="text-teal-ink" />
          <StatBlock label="Esercizi" value={String(totals.exercises)} color="text-violet" />
        </div>
      )}

      {!ptMode && (
        <Link
          to="/report"
          className="night-hero night-hero-sm mb-6 flex items-center gap-3 border-[2.5px] border-line bg-pastel-lavender px-4 py-3 text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
          style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
          data-testid="report-link"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-extrabold leading-tight">Bilancio del programma</span>
            <span className="block text-xs text-ink-soft">Test, carichi, trave e scalate dall&apos;inizio a oggi</span>
          </span>
          <span aria-hidden="true" className="font-mono text-lg font-bold">→</span>
        </Link>
      )}

      {ptMode && (
        <div className="mb-6">
          <ShareWeekButton
            week={{
              programId: selectedProgram,
              weekNumber,
              days: weekDays,
              // The days of the week follow the start only while it sets the week
              startDate: overrideWeek == null ? (program.startDate ?? programStartDate) : null,
            }}
          />
          <p className="mt-2 text-center text-xs text-brown">Un&apos;immagine della settimana da mandare al tuo PT</p>
        </div>
      )}

      <div className="mb-8">
        <TrainingCalendar showClimbs={!ptMode} />
      </div>

      <LiftsProgress program={program} />

      {!ptMode && <HangLoadsProgress workouts={completedWorkouts} />}

      {!ptMode && <FallLadderProgress program={program} programId={selectedProgram} />}

      {ptMode && <BodyProgress />}

      {completedWorkouts.length > 0 && (
        <HistoryList workouts={completedWorkouts} notes={notes} program={program} />
      )}

      {completedWorkouts.length === 0 && (
        <div className="text-center py-12">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={COLOR.inkMuted} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-2">
            <circle cx="12" cy="5" r="2" />
            <path d="M7 21l3-9 2 3 2-3 3 9" />
            <path d="M9 12l-2-4h10l-2 4" />
          </svg>
          <p className="text-brown">Completa il tuo primo allenamento!</p>
          <p className="text-xs text-ink-muted mt-1">Le statistiche appariranno qui</p>
        </div>
      )}
    </motion.div>
  )
}

/** The gym's totals: sessions, sets, volume lifted and records, all time */
function GymTotals({ sessions, entries }: { sessions: number; entries: SetLogEntry[] }) {
  const { sets, volumeKg } = setLogTotals(entries)
  return (
    <div className="mb-6" data-testid="gym-totals">
      <div className="grid grid-cols-2 gap-3">
        <StatBlock label="Sessioni" value={String(sessions)} color="text-poster-red" />
        <StatBlock label="Serie" value={String(sets)} color="text-mustard" outlined />
        <StatBlock label="Volume" value={formatVolume(volumeKg)} color="text-teal-ink" />
        <StatBlock label="Record" value={String(listRecords(entries).length)} color="text-violet" />
      </div>
      <p className="mt-2 text-xs text-brown">Volume: chili × ripetizioni di tutte le serie che hai segnato.</p>
    </div>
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
    <div className="bg-surface border-[2.5px] border-line p-4" style={{ borderRadius: RADIUS.stat, boxShadow: SHADOW.sm }}>
      <p
        className={`text-xl font-bold font-timer ${color}`}
        style={outlined ? { textShadow: posterOutline(1, 2) } : undefined}
      >
        {value}
      </p>
      <p className="text-[11px] uppercase tracking-wider text-ink-muted mt-1">{label}</p>
    </div>
  )
}
