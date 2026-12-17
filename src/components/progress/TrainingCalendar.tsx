import { useRef, useState, type CSSProperties, type TouchEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import IconButton from '../ui/IconButton'
import CalendarDaySheet from './CalendarDaySheet'
import GradeChip from './GradeChip'
import { useWorkoutStore } from '../../store/useWorkoutStore'
import { useModeWorkouts } from '../../hooks/useModeWorkouts'
import { useLogbookStore } from '../../store/useLogbookStore'
import { buildCalendarMonth, shiftMonth, type CalendarDay } from '../../utils/trainingCalendar'
import { formatWeekdayDateIT, getMonthNameIT, getTodayString, parseLocalDate } from '../../utils/dateUtils'
import { getDayTypeLabel } from '../../utils/programUtils'
import { SESSION_GROUPS, sessionPastel } from '../../styles/sessionColors'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
const SWIPE_DISTANCE = 50

/** Pastels of the finished sessions, one per type, in the order they were done */
function dayFills(day: CalendarDay, partial: boolean): string[] {
  const types = day.workouts.filter((w) => !!w.partial === partial).map((w) => w.dayType)
  return [...new Set(types)].map(sessionPastel)
}

/** One fill, or hard diagonal stripes of up to three session colours */
function splitFill(colors: string[]): string {
  if (colors.length === 1) return colors[0]
  const shown = colors.slice(0, 3)
  const step = 100 / shown.length
  const stops = shown.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`)
  return `linear-gradient(135deg, ${stops.join(', ')})`
}

/** Interrupted only: the session colour hatched over paper */
function hatch(color: string): string {
  return `repeating-linear-gradient(135deg, ${color} 0 4px, ${COLOR.surface} 4px 8px)`
}

function tileStyle(day: CalendarDay): CSSProperties | null {
  const done = dayFills(day, false)
  if (done.length > 0) {
    return {
      background: splitFill(done),
      border: `2px solid ${COLOR.line}`,
      boxShadow: `2px 2px 0 ${COLOR.shadow}`,
    }
  }
  const partial = dayFills(day, true)
  if (partial.length > 0) {
    return { background: hatch(partial[0]), border: `2px dashed ${COLOR.line}` }
  }
  if (day.climbs.length > 0) {
    return { background: COLOR.surface, border: `2px solid ${COLOR.line}` }
  }
  return null
}

function dayLabel(day: CalendarDay): string {
  const parts: string[] = []
  const done = day.workouts.filter((w) => !w.partial).length
  const partial = day.workouts.length - done
  if (done) parts.push(done === 1 ? '1 allenamento' : `${done} allenamenti`)
  if (partial) parts.push(partial === 1 ? '1 interrotto' : `${partial} interrotti`)
  if (day.climbs.length) {
    parts.push(day.topGrade ? `arrampicata, massimo ${day.topGrade}` : 'arrampicata, solo progetti')
  }
  if (!parts.length) parts.push(day.isFuture ? 'niente in programma' : 'riposo')
  return `${formatWeekdayDateIT(parseLocalDate(day.iso))}${day.isToday ? ', oggi' : ''}: ${parts.join(', ')}`
}

function DayCell({ day, onOpen }: { day: CalendarDay; onOpen: () => void }) {
  const tile = tileStyle(day)
  const busy = tile !== null
  // A done day is a pastel tile: at night its number turns dark like on every fill
  const filled = dayFills(day, false).length > 0
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={dayLabel(day)}
      data-testid={`cal-day-${day.iso}`}
      className="group relative h-[58px] w-full cursor-pointer p-[2px] focus-visible:outline-none"
    >
      <span
        className={`${filled ? 'fill-scope ' : ''}flex size-full flex-col items-stretch justify-between rounded-[10px] px-[3px] pt-[3px] pb-[4px] transition-[translate,box-shadow] duration-100 group-active:translate-x-[2px] group-active:translate-y-[2px] group-active:shadow-none! group-focus-visible:outline-3 group-focus-visible:outline-offset-1 group-focus-visible:outline-violet`}
        style={tile ?? undefined}
      >
        <span className="flex items-start justify-between">
          <span
            className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full font-mono text-[11px] leading-none tabular-nums ${
              day.isToday
                ? 'bg-today font-bold text-on-today'
                : busy
                  ? 'font-bold text-ink'
                  : 'text-ink-muted'
            }`}
          >
            {day.dayNum}
          </span>
          {day.workouts.length > 1 && (
            <span className="flex flex-col gap-[2px] pt-[2px] pr-[1px]" aria-hidden="true">
              {day.workouts.slice(0, 3).map((w) => (
                <span
                  key={w.id}
                  className={`size-[5px] rounded-full border-[1.25px] border-line ${w.partial ? 'bg-surface' : 'bg-plum'}`}
                />
              ))}
            </span>
          )}
        </span>
        {day.climbs.length > 0 && (
          <span className="flex justify-center">
            <GradeChip grade={day.topGrade} />
          </span>
        )}
      </span>
    </button>
  )
}

function SummaryStat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center">
      <span className="font-poster text-[22px] leading-tight tabular-nums">{value}</span>
      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-ink-muted">{label}</span>
    </div>
  )
}

function LegendSwatch({ style }: { style: CSSProperties }) {
  return <span aria-hidden="true" className="size-4 shrink-0 rounded-[5px]" style={style} />
}

const NO_CLIMBS: never[] = []

/** `showClimbs` off (PT mode): sessions only, no logbook climbs */
export default function TrainingCalendar({ showClimbs = true }: { showClimbs?: boolean }) {
  // In PT mode the gym's sessions only
  const completedWorkouts = useModeWorkouts()
  const notes = useWorkoutStore((s) => s.notes)
  const logbookClimbs = useLogbookStore((s) => s.climbs)
  const climbs = showClimbs ? logbookClimbs : NO_CLIMBS
  const reduceMotion = useReducedMotion()

  const today = getTodayString()
  const now = parseLocalDate(today)
  const [shown, setShown] = useState({ year: now.getFullYear(), month: now.getMonth() })
  const [direction, setDirection] = useState(0)
  const [openIso, setOpenIso] = useState<string | null>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)

  const cal = buildCalendarMonth(shown.year, shown.month, completedWorkouts, climbs, today)
  const isCurrentMonth = shown.year === now.getFullYear() && shown.month === now.getMonth()

  // Legend: only the session colours this month uses
  const monthTypes = new Set(cal.cells.flatMap((c) => c?.workouts.map((w) => w.dayType) ?? []))
  const legendGroups = SESSION_GROUPS.map((g) => ({
    ...g,
    present: g.types.filter((t) => monthTypes.has(t)),
  })).filter((g) => g.present.length > 0)
  const hasPartial = cal.summary.partial > 0
  // The Interrotta swatch is hatched in the colour of this month's first interrupted session
  const firstPartial = cal.cells.flatMap((c) => c?.workouts ?? []).find((w) => w.partial)
  const quiet = cal.cells.every((c) => !c || (c.workouts.length === 0 && c.climbs.length === 0))

  function go(delta: number) {
    setDirection(delta)
    setShown((s) => shiftMonth(s.year, s.month, delta))
  }

  function goToday() {
    const back = shown.year * 12 + shown.month > now.getFullYear() * 12 + now.getMonth()
    setDirection(back ? -1 : 1)
    setShown({ year: now.getFullYear(), month: now.getMonth() })
  }

  function onTouchStart(e: TouchEvent) {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }

  function onTouchEnd(e: TouchEvent) {
    const start = touch.current
    touch.current = null
    if (!start) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
  }

  const slide = reduceMotion ? 0 : 40
  // Read from the month on every render, so the sheet follows the store
  const openDay = openIso ? cal.cells.find((c) => c?.iso === openIso) ?? null : null

  return (
    <section aria-labelledby="calendar-title" data-testid="training-calendar">
      <h2 id="calendar-title" className="mb-3 font-poster text-[22px] leading-tight text-ink">
        Calendario
      </h2>

      <div
        className="border-[3px] border-line bg-surface px-2 pt-3 pb-2"
        style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.lg }}
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <IconButton size="sm" onClick={() => go(-1)} aria-label="Mese precedente">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </IconButton>
          <div className="min-w-0 text-center" aria-live="polite">
            <p data-testid="calendar-month" className="font-poster text-[22px] leading-tight">
              {getMonthNameIT(shown.month)}
            </p>
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-ink-muted">{shown.year}</p>
          </div>
          <IconButton size="sm" onClick={() => go(1)} aria-label="Mese successivo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </IconButton>
        </div>

        <div className="mx-1 mt-3 flex min-h-[66px] items-center border-y-2 border-dashed border-sand py-2">
          {quiet ? (
            <div data-testid="calendar-empty" className="w-full text-center">
              <p className="font-poster text-[18px] leading-tight">Mese tranquillo</p>
              <p className="text-[13px] text-brown">
                {showClimbs ? 'Nessuna sessione né scalata in questo mese.' : 'Nessuna sessione in questo mese.'}
              </p>
            </div>
          ) : (
            <div className={`grid w-full ${showClimbs ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <SummaryStat value={cal.summary.sessions} label="Sessioni" />
              {showClimbs && <SummaryStat value={cal.summary.climbDays} label="Giorni scalata" />}
              <SummaryStat value={cal.summary.restDays} label="Riposo" />
            </div>
          )}
        </div>

        <div className="mt-2 grid grid-cols-7" aria-hidden="true">
          {WEEKDAYS.map((d, i) => (
            <span
              key={d}
              className={`py-1 text-center font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                i >= 5 ? 'text-poster-red-ink' : 'text-ink-muted'
              }`}
            >
              {d}
            </span>
          ))}
        </div>

        <div className="overflow-hidden" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={`${cal.year}-${cal.month}`}
              data-testid="calendar-grid"
              className="grid grid-cols-7"
              custom={direction}
              variants={{
                enter: (d: number) => ({ x: d * slide, opacity: 0 }),
                center: { x: 0, opacity: 1 },
                exit: (d: number) => ({ x: -d * slide, opacity: 0 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0.1 : 0.16, ease: 'easeOut' }}
            >
              {cal.cells.map((day, i) =>
                day ? (
                  <DayCell key={day.iso} day={day} onOpen={() => setOpenIso(day.iso)} />
                ) : (
                  <span key={`pad-${i}`} aria-hidden="true" />
                ),
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <ul
          data-testid="calendar-legend"
          className="mx-1 mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 border-t-2 border-dashed border-sand px-1 pt-2.5 text-xs text-ink"
          aria-label="Legenda"
        >
          {legendGroups.map((g) => (
            <li key={g.className} className="flex items-center gap-1.5">
              <LegendSwatch style={{ backgroundColor: g.color, border: `2px solid ${COLOR.line}` }} />
              {g.present.map(getDayTypeLabel).join(' · ')}
            </li>
          ))}
          {(hasPartial || legendGroups.length === 0) && (
            <li className="flex items-center gap-1.5">
              <LegendSwatch style={{ background: hatch(firstPartial ? sessionPastel(firstPartial.dayType) : COLOR.sand), border: `2px dashed ${COLOR.line}` }} />
              Interrotta
            </li>
          )}
          {showClimbs && (
            <li className="flex items-center gap-1.5">
              <GradeChip grade="6c" />
              Scalata · grado max
            </li>
          )}
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="w-4 text-center font-mono text-[11px] text-ink-muted">7</span>
            Riposo
          </li>
        </ul>

        <div className="flex h-12 items-center justify-center">
          {isCurrentMonth ? (
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-ink-muted">
              Tocca un giorno per i dettagli
            </p>
          ) : (
            <button
              type="button"
              onClick={goToday}
              className="flex h-11 cursor-pointer items-center gap-1.5 border-2 border-line bg-pastel-butter px-4 font-mono text-xs font-bold uppercase tracking-[0.1em] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              style={{ borderRadius: RADIUS.pill, boxShadow: SHADOW.xs }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7" />
                <polyline points="3 3 3 9 9 9" />
              </svg>
              Torna a oggi
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {openDay && (
          <CalendarDaySheet day={openDay} notes={notes} onClose={() => setOpenIso(null)} />
        )}
      </AnimatePresence>
    </section>
  )
}
