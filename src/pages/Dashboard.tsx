import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import DoneStamp from '../components/ui/DoneStamp'
import Button from '../components/ui/Button'
import { useProgramStartDate, useWorkoutStore } from '../store/useWorkoutStore'
import { isPtProgram, useSettingsStore } from '../store/useSettingsStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { getProgram } from '../utils/getProgram'
import { getDayRuns, getDayStatus, type DayStatus } from '../utils/dayStatus'
import type { TrainingDay } from '../types'
import {
  findProgramWeek,
  getActiveWeekNumber,
  getDayDurationLabel,
  getWeekDateRange,
  isPastEnd,
  repairedStartDate,
  startDateForWeek
} from '../utils/programUtils'
import { formatKg, getLatestResult } from '../utils/benchmarks'
import { daysSince, formatDayMonthIT, formatWeekRange, getDayNameIT, parseLocalDate, toLocalISODate } from '../utils/dateUtils'
import { programPeriod } from '../utils/programReport'
import { fireConfettiFromEvent } from '../utils/confetti'
import { formatWeekHang, hangSecondsThisWeek } from '../utils/weekHang'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../styles/tokens'
import { TONES } from '../styles/tones'
import { SESSION_PASTEL } from '../styles/sessionColors'
import PtCoachHeader from '../components/pt/PtCoachHeader'
import PtHomePlan from '../components/pt/PtHomePlan'
import PtHomeNumbers from '../components/pt/PtHomeNumbers'
import { useSetLogStore } from '../store/useSetLogStore'
import { useModeWorkouts } from '../hooks/useModeWorkouts'
import { useLiftsAsDone } from '../hooks/useLiftsAsDone'
import { useToday } from '../hooks/useToday'
import { computeStreak } from '../utils/streak'
import { setsInWeek } from '../utils/setLog'
import { weekStartDate } from '../utils/manualLog'
import WeekNav from '../components/ui/WeekNav'

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.04 } }
}

const fadeUp = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.25 } }
}

export default function Dashboard() {
  const navigate = useNavigate()
  const setProgramStartDate = useWorkoutStore((s) => s.setProgramStartDate)
  // In PT mode the gym's sessions only: no climbing in its counts
  const completedWorkouts = useModeWorkouts()
  const { selectedProgram, currentWeek: overrideWeek, lastBackupAt, ptMode } =
    useSettingsStore()
  const programStartDate = useProgramStartDate(selectedProgram)
  const benchmarkResults = useBenchmarkStore((s) => s.results)
  const setLogEntries = useSetLogStore((s) => s.entries)
  const lifts = useLiftsAsDone()
  const program = getProgram(selectedProgram)
  // Left open overnight (a Home-screen app in the background), Home moves to
  // the new day: the week, and the session "Allenati" opens, follow the clock
  const today = useToday()

  // PT mode goes by the card's start date (the week picker moves it, see
  // SettingsPage). A week pinned by a version before 1.26 froze the card on
  // it: it becomes the start date, and the weeks go on from there.
  const weekMovesStart = ptMode && !program.startDate
  useEffect(() => {
    if (!weekMovesStart || overrideWeek == null) return
    setProgramStartDate(selectedProgram, startDateForWeek(overrideWeek))
    useSettingsStore.getState().setCurrentWeek(null)
  }, [weekMovesStart, overrideWeek, selectedProgram, setProgramStartDate])

  // A card dated before the coach wrote it got the climbing app's old start
  // date (an update to 1.26 in PT mode): it restarts from its first session,
  // and the date goes back to the climbing program if that has none
  const allWorkouts = useWorkoutStore((s) => s.completedWorkouts)
  useEffect(() => {
    const logged = [
      ...setLogEntries.filter((e) => e.programId === selectedProgram).map((e) => e.date),
      ...allWorkouts.filter((w) => w.programId === selectedProgram || (!w.programId && w.dayType === 'weights')).map((w) => w.date),
    ]
    const repaired = repairedStartDate(program, programStartDate, logged, today)
    if (!repaired || !programStartDate) return
    const { programStartDates } = useWorkoutStore.getState()
    const climbing = useSettingsStore.getState().programBeforePt
    if (ptMode && climbing && !programStartDates[climbing]) setProgramStartDate(climbing, programStartDate)
    setProgramStartDate(selectedProgram, repaired)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProgram, programStartDate])

  const weekNumber = getActiveWeekNumber(program, programStartDate, overrideWeek)
  const currentWeek = findProgramWeek(program, weekNumber)
  // "Il bilancio": in the climbing app, over the program's last two weeks and after it
  const reportPeriod = programPeriod(program, programStartDate)
  const showReport = !ptMode && !program.openEnded && reportPeriod != null && weekNumber >= program.durationWeeks - 1
  const weekRange = getWeekDateRange(program, weekNumber)

  // The arrows beside the week's sessions open a week gone by (?week=3): its
  // sessions, to write down one done without the phone. Back from a session
  // lands on that week again. Never a week to come.
  const [searchParams, setSearchParams] = useSearchParams()
  const askedWeek = Number(searchParams.get('week'))
  const viewedWeek = Number.isInteger(askedWeek) && askedWeek >= 1 && askedWeek < weekNumber ? askedWeek : weekNumber
  const browsing = viewedWeek < weekNumber
  const viewedWeekData = browsing ? findProgramWeek(program, viewedWeek) : currentWeek
  const viewedStart = browsing ? weekStartDate(program, programStartDate, viewedWeek) : null
  function showWeek(week: number) {
    setSearchParams(week >= weekNumber ? {} : { week: String(week) }, { replace: true })
  }
  const weekNav = weekNumber > 1 ? <WeekNav week={viewedWeek} current={weekNumber} onChange={showWeek} /> : null
  const pastWeekLine = browsing ? (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1" data-testid="past-week">
      <p className="text-[13px] font-semibold text-ink-soft">
        {[viewedWeekData?.theme, viewedStart && formatWeekRange(viewedStart)].filter(Boolean).join(' · ')}
      </p>
      <button
        type="button"
        onClick={() => showWeek(weekNumber)}
        className="cursor-pointer text-[13px] font-bold text-violet underline underline-offset-2"
      >
        Torna a questa settimana
      </button>
    </div>
  ) : null
  const usesCR = Boolean(
    program.benchmarks?.tests.some((t) => t.percentOfBodyweight)
  )
  const crSummary = program.benchmarks
    ? program.benchmarks.tests
        .filter((t) => t.percentOfBodyweight)
        .map((t) => {
          const latest = getLatestResult(
            program.benchmarks!,
            benchmarkResults,
            selectedProgram,
            t.id
          )
          return latest ? `${formatKg(latest.value)} kg` : '—'
        })
        .join(' · ')
    : ''

  const backupDaysAgo = lastBackupAt ? daysSince(lastBackupAt) : null
  const showBackupReminder =
    completedWorkouts.length > 0 &&
    (backupDaysAgo === null || backupDaysAgo >= 10)

  const weekDays = viewedWeekData?.days ?? []
  // A plan made only of "quando vuoi" sessions (A/B/C in the gym) shows them as the week's tiles
  const allAnytime = weekDays.length > 0 && weekDays.every((d) => d.anytime)
  // The gym app: the next card big, the week as one row (see PtHomePlan), for
  // the gym's own cards by weekday too
  const ptPlan = ptMode && weekDays.length > 0 && (allAnytime || isPtProgram(selectedProgram))
  const weeklyDays = allAnytime ? weekDays : weekDays.filter((d) => !d.anytime)
  const anytimeDays = allAnytime ? [] : weekDays.filter((d) => d.anytime)

  const statusOf = (day: TrainingDay): DayStatus =>
    getDayStatus(completedWorkouts, viewedWeek, day, today)

  function openDay(day: TrainingDay) {
    navigate(`/workout/${viewedWeek}/${day.dayOfWeek}`)
  }

  function renderSessionTile(day: TrainingDay, index: number) {
    const status = statusOf(day)
    const done = status === 'done'
    return (
      <button
        key={day.dayOfWeek}
        type="button"
        onClick={() => openDay(day)}
        className={`relative flex min-h-[150px] flex-col justify-between rounded-[22px] p-3.5 text-left text-ink ${
          done
            ? 'poster-pressed border-2 border-line'
            : 'poster-card poster-lift'
        } ${SESSION_PASTEL[day.type] ?? 'bg-surface'}`}
      >
        <AnimatePresence>
          {done && (
            <motion.span
              aria-hidden
              className="poster-hatch pointer-events-none absolute inset-0 rounded-[20px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
          )}
        </AnimatePresence>
        <div className="relative flex items-start justify-between gap-2">
          <span className="font-poster text-[30px] leading-none">
            {day.label ?? `S${index + 1}`}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full border-[1.5px] border-line bg-surface px-2 py-0.5 font-mono text-[11px]">
            {getDayDurationLabel(day, lifts)}
          </span>
        </div>
        <div className="relative flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-base font-extrabold leading-tight">
                {day.anytime ? 'Quando vuoi' : getDayNameIT(day.dayOfWeek)}
                {done && <span className="sr-only">, fatto</span>}
              </p>
              {status === 'partial' && <StatusBadge status={status} />}
            </div>
            <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">
              {day.title}
            </p>
            {browsing && status === 'todo' && (
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Da registrare?
              </p>
            )}
          </div>
          {/* Reserved slot so text never runs under the stamp */}
          <AnimatePresence>
            {done && (
              <motion.div
                key="stamp-slot"
                className="relative h-[34px] w-[34px] flex-none"
              >
                <DoneStamp />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </button>
    )
  }

  function renderAnytimeRow(day: TrainingDay, index: number) {
    // "Casa A" → "A"; a one-word label ("Dita") shows its initial
    const lastWord = day.label?.split(' ').pop()
    const letter = lastWord
      ? lastWord.length > 2
        ? lastWord[0]
        : lastWord
      : String.fromCharCode(65 + index)
    const status = statusOf(day)
    const done = status === 'done'
    const daysThisWeek = day.daily
      ? new Set(
          getDayRuns(completedWorkouts, viewedWeek, day)
            .filter((w) => !w.partial)
            .map((w) => w.date)
        )
          .size
      : 0
    return (
      <button
        key={day.dayOfWeek}
        type="button"
        onClick={() => openDay(day)}
        className={`relative flex w-full items-center gap-3 rounded-[20px] border-2 border-dashed border-line bg-surface px-3.5 py-2.5 text-left text-ink transition-colors active:bg-page focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet ${
          done ? 'min-h-[72px]' : 'min-h-[60px]'
        }`}
      >
        <AnimatePresence>
          {done && (
            <motion.span
              aria-hidden
              className="poster-hatch pointer-events-none absolute inset-0 rounded-[18px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
          )}
        </AnimatePresence>
        <span
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-line bg-pastel-lavender font-poster text-xl leading-none"
          aria-hidden
        >
          {letter}
        </span>
        <p className="relative min-w-0 flex-1 text-[15px] font-extrabold leading-tight">
          {day.title}
          {done && <span className="sr-only">, fatto</span>}
          {daysThisWeek > 0 && (
            <span className="mt-0.5 block font-mono text-[11px] font-normal text-brown">
              {daysThisWeek} {daysThisWeek === 1 ? 'volta' : 'volte'}{' '}
              {browsing ? 'quella' : 'questa'} settimana
            </span>
          )}
        </p>
        {status === 'partial' && <StatusBadge status={status} />}
        <span className="relative shrink-0 whitespace-nowrap font-mono text-[11px] text-brown">
          {getDayDurationLabel(day, lifts)}
        </span>
        <AnimatePresence>
          {done && (
            <motion.div
              key="stamp-slot"
              className="relative h-[46px] w-[46px] flex-none"
            >
              <DoneStamp className="-left-1 -top-1" />
            </motion.div>
          )}
        </AnimatePresence>
      </button>
    )
  }

  function handleStartProgram(e: React.MouseEvent) {
    fireConfettiFromEvent(e)
    setProgramStartDate(selectedProgram, toLocalISODate())
  }

  const completedCount = completedWorkouts.filter((w) => !w.partial).length
  const streak = `${computeStreak(completedWorkouts.map((w) => w.date))}g`

  return (
    <motion.div
      // The coach's Home: one column, 24px apart, that scrolls rather than
      // squeeze; 60px on top (under the safe area, see #root), 12px at the
      // bottom on top of the room <main> keeps for the nav (124px over it in all)
      className={
        ptMode
          ? 'relative isolate mx-auto flex max-w-lg flex-col gap-6 px-5 pt-[60px] pb-3 *:flex-none'
          : 'px-5 pt-6 pb-6 max-w-lg mx-auto'
      }
      variants={stagger}
      initial="hidden"
      animate="show"
    >
      {ptMode ? (
        <motion.div variants={fadeUp}>
          <PtCoachHeader week={currentWeek ? { number: weekNumber, theme: currentWeek.theme } : undefined} />
        </motion.div>
      ) : (
        <motion.header
          variants={fadeUp}
          className="relative flex flex-col items-center pt-12 pb-20 text-center"
        >
          {/* Full-bleed band from the page top; rays centred on the logo
              (24px page padding + 48px header padding + half the logo: 41.75px) */}
          <div
            className="poster-sunburst-frame pointer-events-none absolute -top-6 bottom-0 left-1/2 w-screen -translate-x-1/2"
            aria-hidden
          >
            <div className="poster-sunburst absolute left-1/2 top-[114px] size-[max(720px,160vw)] -translate-x-1/2 -translate-y-1/2" />
          </div>
          <img
            src={`${import.meta.env.BASE_URL}icons/logo-straight.png`}
            alt="LSDita"
            className="logo-night relative h-[83.5px] mx-auto"
          />
          <p className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-plum px-4 py-1.5 text-[13px] font-bold text-cream">
            {currentWeek ? (
              <>
                Settimana {weekNumber}
                <span className="text-mustard" aria-hidden>
                  ✦
                </span>
                {currentWeek.theme}
              </>
            ) : (
              'Il tuo programma di arrampicata'
            )}
          </p>
          {weekRange && (
            <p className="relative mt-4 font-mono text-xs text-brown">
              {weekRange}
            </p>
          )}
        </motion.header>
      )}

      {showBackupReminder && (
        <motion.button
          variants={fadeUp}
          onClick={() => navigate('/settings')}
          className={`w-full p-3 border-[3px] flex items-center gap-3 text-left ${ptMode ? '' : 'mb-4'}`}
          style={{
            borderColor: COLOR.line,
            backgroundColor: COLOR.surface,
            borderRadius: RADIUS.blob,
            boxShadow: SHADOW.sm
          }}
        >
          <div
            className="w-9 h-9 shrink-0 flex items-center justify-center border-[2.5px]"
            style={{
              borderColor: COLOR.line,
              backgroundColor: TONES.secondary.soft,
              borderRadius: RADIUS.blob,
              boxShadow: SHADOW.xxs
            }}
            aria-hidden
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke={COLOR.line}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: COLOR.ink }}>
              Fai un backup dei progressi
            </p>
            <p className="text-xs" style={{ color: COLOR.ink, opacity: 0.75 }}>
              {backupDaysAgo === null
                ? 'Nessun backup effettuato finora'
                : `Ultimo backup: ${backupDaysAgo} giorni fa`}
            </p>
          </div>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke={COLOR.line}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </motion.button>
      )}

      {!programStartDate && !program.startDate && (
        <motion.section
          variants={fadeUp}
          className={`night-hero poster-card rounded-[20px] bg-pastel-butter px-4 pt-4 pb-5 text-center text-ink ${ptMode ? '' : 'mb-6'}`}
        >
          <p className="night-eyebrow font-mono text-[11px] uppercase tracking-[0.08em]">
            Si parte
          </p>
          <h2 className="mt-1 font-poster text-[26px] leading-tight">
            Pronto per iniziare?
          </h2>
          <p className="mt-1 mb-4 text-[13px] font-semibold leading-snug text-ink-soft">
            {program.name}
          </p>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleStartProgram}
          >
            Inizia il Programma
          </Button>
        </motion.section>
      )}

      {showReport && reportPeriod && (
        <motion.section
          variants={fadeUp}
          className="night-hero poster-card mb-6 rounded-[20px] bg-pastel-lavender px-4 pt-4 pb-5 text-center text-ink"
          data-testid="report-card"
        >
          <p className="night-eyebrow font-mono text-[11px] uppercase tracking-[0.08em]">
            {today > reportPeriod.end ? 'Programma finito' : `Finisce il ${formatDayMonthIT(parseLocalDate(reportPeriod.end))}`}
          </p>
          <h2 className="mt-1 font-poster text-[26px] leading-tight">Il bilancio</h2>
          <p className="mt-1 mb-4 text-[13px] font-semibold leading-snug text-ink-soft">
            Test, carichi, trave e scalate dall&apos;inizio a oggi, con il poster da condividere
          </p>
          <Button variant="primary" size="lg" fullWidth onClick={() => navigate('/report')}>
            Guarda il bilancio
          </Button>
        </motion.section>
      )}

      {ptPlan && (
        <motion.div variants={fadeUp}>
          <PtHomePlan
            days={weekDays}
            closing={!browsing && !program.steady && weekNumber === program.durationWeeks ? (program.openEnded ? 'steps' : 'card') : undefined}
            steps={program.durationWeeks}
            statusOf={statusOf}
            today={today}
            startDate={program.startDate ?? programStartDate}
            onOpenDay={openDay}
            warmupSummary={program.warmup?.summary}
            onOpenWarmup={() => navigate('/warmup')}
            past={browsing}
            title={browsing ? `Settimana ${viewedWeek}` : 'La settimana'}
            weekNav={weekNav}
            subtitle={pastWeekLine}
          />
        </motion.div>
      )}

      {ptMode ? (
        <motion.div variants={fadeUp}>
          <PtHomeNumbers
            completed={completedCount}
            streak={streak}
            sets={setsInWeek(setLogEntries, selectedProgram, weekNumber)}
          />
        </motion.div>
      ) : (
        // Two by two: at 320px a row of four leaves ~70px a stat, too little for
        // "12′30″" or "COMPLETATI". The bottom row is this week.
        <motion.div
          variants={fadeUp}
          className="poster-card mb-6 grid grid-cols-2 rounded-[20px] bg-surface p-2.5"
        >
          <StatCard
            label="Completati"
            value={String(completedCount)}
            color="primary"
            testId="completed-count"
          />
          <StatCard label="Streak" value={streak} color="accent" />
          <StatCard
            label="Settimana"
            // Past the end of an open-ended card the weeks just count on
            value={isPastEnd(program, weekNumber) ? String(weekNumber) : `${weekNumber}/${program.durationWeeks}`}
            color="violet"
            testId="week-number"
          />
          <StatCard
            label="Appeso"
            srHint="questa settimana"
            value={formatWeekHang(hangSecondsThisWeek(completedWorkouts))}
            color="secondary"
            testId="week-hang"
          />
        </motion.div>
      )}

      {/* Content-sized widths, as in the mockup: the longer title gets more room */}
      {!ptPlan && (program.warmup || program.benchmarks) && (
        <motion.div variants={fadeUp} className="mb-7 flex gap-4">
          {program.warmup && (
            <PosterLinkCard
              className="bg-pastel-coral -rotate-2"
              eyebrow="Fisso"
              title="Riscaldamento"
              subtitle={program.warmup.summary}
              onClick={() => navigate('/warmup')}
            />
          )}
          {program.benchmarks && (
            <PosterLinkCard
              className="bg-pastel-mint rotate-2"
              eyebrow="Test"
              title={usesCR ? 'CR e test' : 'Test'}
              subtitle={crSummary}
              onClick={() => navigate('/tests')}
            />
          )}
        </motion.div>
      )}

      {!ptPlan && (
        <motion.section variants={fadeUp}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className={`${SECTION_TITLE} mb-0!`}>{browsing ? `Settimana ${viewedWeek}` : 'Questa settimana'}</h2>
            {weekNav}
          </div>
          {pastWeekLine && <div className="-mt-1 mb-3">{pastWeekLine}</div>}
          <div className="grid grid-cols-2 gap-[14px]">
            {weeklyDays.map(renderSessionTile)}
          </div>
        </motion.section>
      )}

      {!ptPlan && anytimeDays.length > 0 && (
        <motion.section variants={fadeUp} className="mt-7">
          <h2 className={SECTION_TITLE}>Da casa · quando vuoi</h2>
          <div className="space-y-2.5">
            {anytimeDays.map(renderAnytimeRow)}
          </div>
        </motion.section>
      )}
    </motion.div>
  )
}

const SECTION_TITLE = 'mb-3 font-poster text-[22px] leading-tight text-ink'

function StatCard({
  label,
  value,
  color,
  srHint,
  testId
}: {
  label: string
  value: string
  color: string
  /** Read after the label by screen readers only */
  srHint?: string
  testId?: string
}) {
  const colorClasses: Record<string, string> = {
    primary: 'text-poster-red',
    accent: 'text-mustard',
    secondary: 'text-teal-ink',
    violet: 'text-violet'
  }
  return (
    // A dashed cross between the four: the right column gets the vertical line, the bottom row the horizontal one
    <div
      data-testid={testId}
      className="min-w-0 border-dashed border-sand px-2 py-2.5 text-center even:border-l-2 nth-[n+3]:border-t-2"
    >
      <p
        className={`whitespace-nowrap font-poster text-[30px] leading-none ${colorClasses[color] ?? 'text-ink'}`}
        // Gold alone is 1.8:1 on paper: the plum outline makes it read, like the logo
        style={color === 'accent' ? { textShadow: posterOutline(1, 2) } : undefined}
      >
        {value}
      </p>
      <p className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-brown">
        {label}
        {srHint && <span className="sr-only"> {srHint}</span>}
      </p>
    </div>
  )
}

function PosterLinkCard({
  eyebrow,
  title,
  subtitle,
  onClick,
  className
}: {
  eyebrow: string
  title: string
  subtitle?: string
  onClick: () => void
  className: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`poster-card poster-lift min-h-[44px] min-w-0 flex-auto rounded-[20px] p-3.5 text-left text-ink ${className}`}
    >
      <p className="font-mono text-[11px] uppercase tracking-[0.08em]">
        {eyebrow}
      </p>
      <p className="mt-1 font-poster text-[19px] leading-tight break-words hyphens-auto">
        {title}
      </p>
      {subtitle && (
        <p className="mt-1 text-[13px] font-semibold leading-snug">{subtitle}</p>
      )}
    </button>
  )
}


function StatusBadge({ status }: { status: DayStatus }) {
  if (status === 'todo') return null

  const label = status === 'done' ? 'Completata' : 'Sessione interrotta'
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-line bg-surface"
    >
      {status === 'done' ? (
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        // Half-filled circle: session started but interrupted before the end.
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke={COLOR.posterRed} strokeWidth="3" />
          <path d="M12 3a9 9 0 0 1 0 18z" fill={COLOR.posterRed} />
        </svg>
      )}
    </span>
  )
}
