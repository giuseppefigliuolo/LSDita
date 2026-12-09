import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import Button from '../components/ui/Button'
import { useWorkoutStore } from '../store/useWorkoutStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { getProgram } from '../utils/getProgram'
import { getDayRuns, getDayStatus, type DayStatus } from '../utils/dayStatus'
import type { TrainingDay } from '../types'
import {
  getActiveWeekNumber,
  getDayDurationLabel,
  getWeekDateRange
} from '../utils/programUtils'
import { formatKg, getLatestResult } from '../utils/benchmarks'
import { daysSince, getDayNameIT, getTodayString, toLocalISODate } from '../utils/dateUtils'
import { fireConfettiFromEvent } from '../utils/confetti'
import { formatWeekHang, hangSecondsThisWeek } from '../utils/weekHang'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../styles/tokens'
import { TONES } from '../styles/tones'
import { SESSION_PASTEL } from '../styles/sessionColors'
import PtWordmark from '../components/pt/PtWordmark'
import { useSetLogStore } from '../store/useSetLogStore'
import { setsThisWeek } from '../utils/setLog'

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
  const {
    programStartDate,
    setProgramStartDate,
    getCompletedCount,
    getStreak,
    completedWorkouts
  } = useWorkoutStore()
  const { selectedProgram, currentWeek: overrideWeek, lastBackupAt, ptMode } =
    useSettingsStore()
  const benchmarkResults = useBenchmarkStore((s) => s.results)
  const setLogEntries = useSetLogStore((s) => s.entries)
  const program = getProgram(selectedProgram)

  const weekNumber = getActiveWeekNumber(program, programStartDate, overrideWeek)
  const currentWeek = program.weeks.find((w) => w.weekNumber === weekNumber)
  const weekRange = getWeekDateRange(program, weekNumber)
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

  const weekDays = currentWeek?.days ?? []
  // A plan made only of "quando vuoi" sessions (A/B/C in the gym) shows them as the week's tiles
  const allAnytime = weekDays.length > 0 && weekDays.every((d) => d.anytime)
  const weeklyDays = allAnytime ? weekDays : weekDays.filter((d) => !d.anytime)
  const anytimeDays = allAnytime ? [] : weekDays.filter((d) => d.anytime)

  const statusOf = (day: TrainingDay): DayStatus =>
    getDayStatus(completedWorkouts, weekNumber, day, getTodayString())

  function openDay(day: TrainingDay) {
    navigate(`/workout/${weekNumber}/${day.dayOfWeek}`)
  }

  function renderSessionTile(day: TrainingDay, index: number) {
    const status = statusOf(day)
    const done = status === 'done'
    return (
      <button
        key={day.dayOfWeek}
        type="button"
        onClick={() => openDay(day)}
        className={`relative flex min-h-[150px] flex-col justify-between rounded-[22px] p-3.5 text-left text-plum ${
          done
            ? 'poster-pressed border-2 border-plum'
            : 'poster-card poster-lift'
        } ${SESSION_PASTEL[day.type] ?? 'bg-paper'}`}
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
          <span className="shrink-0 whitespace-nowrap rounded-full border-[1.5px] border-plum bg-paper px-2 py-0.5 font-mono text-[11px]">
            {getDayDurationLabel(day)}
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
            <p className="mt-0.5 text-[13px] leading-snug text-plum-soft">
              {day.title}
            </p>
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
          getDayRuns(completedWorkouts, weekNumber, day)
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
        className={`relative flex w-full items-center gap-3 rounded-[20px] border-2 border-dashed border-plum bg-paper px-3.5 py-2.5 text-left text-plum transition-colors active:bg-cream focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet ${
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
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-plum bg-pastel-lavender font-poster text-xl leading-none"
          aria-hidden
        >
          {letter}
        </span>
        <p className="relative min-w-0 flex-1 text-[15px] font-extrabold leading-tight">
          {day.title}
          {done && <span className="sr-only">, fatto</span>}
          {daysThisWeek > 0 && (
            <span className="mt-0.5 block font-mono text-[11px] font-normal text-brown">
              {daysThisWeek} {daysThisWeek === 1 ? 'volta' : 'volte'} questa
              settimana
            </span>
          )}
        </p>
        {status === 'partial' && <StatusBadge status={status} />}
        <span className="relative shrink-0 whitespace-nowrap font-mono text-[11px] text-brown">
          {getDayDurationLabel(day)}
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
    setProgramStartDate(toLocalISODate())
  }

  return (
    <motion.div
      className="px-5 pt-6 pb-6 max-w-lg mx-auto"
      variants={stagger}
      initial="hidden"
      animate="show"
    >
      <motion.header
        variants={fadeUp}
        className="relative flex flex-col items-center pt-12 pb-20 text-center"
      >
        {/* Full-bleed band from the page top; rays centred on the logo
            (24px page padding + 48px header padding + 41.75px half logo) */}
        <div
          className="poster-sunburst-frame pointer-events-none absolute -top-6 bottom-0 left-1/2 w-screen -translate-x-1/2"
          aria-hidden
        >
          <div className="poster-sunburst absolute left-1/2 top-[114px] size-[max(720px,160vw)] -translate-x-1/2 -translate-y-1/2" />
        </div>
        {ptMode ? (
          <h1 className="relative">
            <PtWordmark />
          </h1>
        ) : (
          <img
            src={`${import.meta.env.BASE_URL}icons/logo-straight.png`}
            alt="LSDita"
            className="relative h-[83.5px] mx-auto"
          />
        )}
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
            ptMode ? 'La tua scheda' : 'Il tuo programma di arrampicata'
          )}
        </p>
        {weekRange && (
          <p className="relative mt-4 font-mono text-xs text-brown">
            {weekRange}
          </p>
        )}
      </motion.header>

      {showBackupReminder && (
        <motion.button
          variants={fadeUp}
          onClick={() => navigate('/settings')}
          className="w-full mb-4 p-3 border-[3px] flex items-center gap-3 text-left"
          style={{
            borderColor: COLOR.plum,
            backgroundColor: COLOR.paper,
            borderRadius: RADIUS.blob,
            boxShadow: SHADOW.sm
          }}
        >
          <div
            className="w-9 h-9 shrink-0 flex items-center justify-center border-[2.5px]"
            style={{
              borderColor: COLOR.plum,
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
              stroke={COLOR.plum}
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
            <p className="text-sm font-bold" style={{ color: COLOR.plum }}>
              Fai un backup dei progressi
            </p>
            <p className="text-xs" style={{ color: COLOR.plum, opacity: 0.75 }}>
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
            stroke={COLOR.plum}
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
          className="poster-card mb-6 rounded-[20px] bg-pastel-butter px-4 pt-4 pb-5 text-center text-plum"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.08em]">
            Si parte
          </p>
          <h2 className="mt-1 font-poster text-[26px] leading-tight">
            Pronto per iniziare?
          </h2>
          <p className="mt-1 mb-4 text-[13px] font-semibold leading-snug text-plum-soft">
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

      {/* Two by two: at 320px a row of four leaves ~70px a stat, too little for
          "12′30″" or "COMPLETATI". The bottom row is this week. */}
      <motion.div
        variants={fadeUp}
        className="poster-card mb-6 grid grid-cols-2 rounded-[20px] bg-paper p-2.5"
      >
        <StatCard
          label="Completati"
          value={String(getCompletedCount())}
          color="primary"
        />
        <StatCard label="Streak" value={`${getStreak()}g`} color="accent" />
        <StatCard
          label="Settimana"
          value={`${weekNumber}/${program.durationWeeks}`}
          color="violet"
        />
        {ptMode ? (
          // In the gym nothing is hung: the sets logged this week instead
          <StatCard
            label="Serie"
            srHint="questa settimana"
            value={String(setsThisWeek(setLogEntries))}
            color="secondary"
            testId="week-sets"
          />
        ) : (
          <StatCard
            label="Appeso"
            srHint="questa settimana"
            value={formatWeekHang(hangSecondsThisWeek(completedWorkouts))}
            color="secondary"
            testId="week-hang"
          />
        )}
      </motion.div>

      {/* Content-sized widths, as in the mockup: the longer title gets more room */}
      {(program.warmup || program.benchmarks) && (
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

      <motion.section variants={fadeUp}>
        <h2 className={SECTION_TITLE}>Questa settimana</h2>
        <div className="grid grid-cols-2 gap-[14px]">
          {weeklyDays.map(renderSessionTile)}
        </div>
      </motion.section>

      {anytimeDays.length > 0 && (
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

const SECTION_TITLE = 'mb-3 font-poster text-[22px] leading-tight text-plum'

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
        className={`whitespace-nowrap font-poster text-[30px] leading-none ${colorClasses[color] ?? 'text-plum'}`}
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
      className={`poster-card poster-lift min-h-[44px] min-w-0 flex-auto rounded-[20px] p-3.5 text-left text-plum ${className}`}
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


/** "Fatto" stamp: pops in like an ink stamp, overhanging its slot upwards. */
function DoneStamp({
  className = '-left-2 -top-[30px]'
}: {
  /** Offset of the stamp inside its slot */
  className?: string
}) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.span
      aria-hidden="true"
      className={`absolute ${className} h-[54px] w-[54px] rounded-full border-2 border-plum bg-mustard p-[3px] shadow-[2px_2px_0_var(--color-plum)]`}
      initial={
        reduceMotion
          ? { opacity: 0, scale: 1, rotate: -14 }
          : { opacity: 1, scale: 0, rotate: -60 }
      }
      animate={{ opacity: 1, scale: 1, rotate: -14 }}
      exit={
        reduceMotion
          ? { opacity: 0 }
          : { opacity: 1, scale: 0, rotate: -60 }
      }
      transition={
        reduceMotion
          ? { duration: 0.2 }
          : { duration: 0.34, ease: [0.3, 1.6, 0.5, 1] }
      }
    >
      <span className="flex h-full w-full items-center justify-center whitespace-nowrap rounded-full border-[1.5px] border-dashed border-plum font-poster text-[15px] leading-none text-plum">
        Fatto
      </span>
    </motion.span>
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
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-plum bg-paper"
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
