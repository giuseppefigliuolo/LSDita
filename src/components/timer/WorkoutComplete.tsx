import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import Button from '../ui/Button'
import IconButton from '../ui/IconButton'
import MuteButton from '../ui/MuteButton'
import Sunburst from '../ui/Sunburst'
import Snowfall from '../ui/Snowfall'
import { ConfettiBurst } from '../ui/Confetti'
import { formatPrimes, formatSeconds } from '../../utils/dateUtils'
import { isChristmasTime } from '../../utils/christmas'
import { COLOR } from '../../styles/tokens'
import { FEELINGS, type Feeling } from '../../utils/feelings'
import { kgText } from '../../utils/plates'
import type { SessionLift } from '../../utils/sessionReport'
import ChangePill from '../pt/ChangePill'

interface WorkoutCompleteProps {
  dayTitle: string
  weekNumber?: number
  exercisesCompleted: number
  exercisesTotal: number
  duration: number
  /** Seconds spent hanging ("Appeso"): 0 on a day of reps only */
  hangSeconds: number
  /** Sets logged (kg × reps) in this run: shown in place of "Appeso" in the gym */
  setsLogged?: number
  /** The last session of the week in PT mode: "Condividi settimana" */
  weekDone?: ReactNode
  /** The lifts logged in this run against the last time (the gym): shown when there is one */
  lifts?: SessionLift[]
  skippedExercises: string[]
  onSave: (note: string, feeling: Feeling) => void
  onClose: () => void
}

const feelings = FEELINGS

/** The check stamp is `size-28` */
const STAMP_SIZE = 112
/** How far the snow band reaches above the stamp: past the top of the tallest phone's screen */
const SNOW_ABOVE_STAMP = 320

/** Mustard check stamp, same ink-stamp pop as the Home "Fatto" stamp. */
function CheckStamp() {
  const reduceMotion = useReducedMotion()
  return (
    <motion.span
      aria-hidden="true"
      className="flex size-28 rounded-full border-2 border-plum bg-mustard p-[5px] shadow-[4px_4px_0_var(--color-plum)]"
      initial={
        reduceMotion
          ? { opacity: 0, scale: 1, rotate: -8 }
          : { opacity: 1, scale: 0, rotate: -60 }
      }
      animate={{ opacity: 1, scale: 1, rotate: -8 }}
      transition={
        reduceMotion
          ? { duration: 0.2 }
          : { delay: 0.2, duration: 0.34, ease: [0.3, 1.6, 0.5, 1] }
      }
    >
      <span className="flex size-full items-center justify-center rounded-full border-2 border-dashed border-plum">
        <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </span>
    </motion.span>
  )
}

function StatTile({ value, label, bg, tilt }: { value: string | number; label: string; bg: string; tilt: string }) {
  return (
    <div
      className={`flex min-w-0 flex-col items-center gap-0.5 rounded-[18px] border-2 border-plum px-1.5 py-3 shadow-[3px_3px_0_var(--color-plum)] ${tilt}`}
      style={{ backgroundColor: bg }}
    >
      <p className="whitespace-nowrap font-poster text-[28px] leading-[1.15] tabular-nums">{value}</p>
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em]">{label}</p>
    </div>
  )
}

export default function WorkoutComplete({
  dayTitle,
  weekNumber,
  exercisesCompleted,
  exercisesTotal,
  duration,
  hangSeconds,
  setsLogged,
  weekDone,
  lifts = [],
  skippedExercises,
  onSave,
  onClose,
}: WorkoutCompleteProps) {
  // Read once when the screen opens (e2e tests set the date with the page clock)
  const [snowing] = useState(() => isChristmasTime())
  const [note, setNote] = useState('')
  const [feeling, setFeeling] = useState<Feeling>(3)
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([])

  // Radiogroup keyboard pattern: arrows move both the selection and the focus.
  function handleChipKey(e: KeyboardEvent, index: number) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (index + step + feelings.length) % feelings.length
    setFeeling(feelings[next].value)
    chipRefs.current[next]?.focus()
  }

  return (
    <motion.div
      className="relative isolate flex min-h-0 w-full flex-1 flex-col self-stretch overflow-hidden bg-cream text-plum"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
    >
      {/* Nav and content scroll together, so the sunburst is only clipped by the screen edge */}
      <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain">
        <div className="flex shrink-0 items-center justify-between px-5 pt-14 ios-app:pt-5">
          <IconButton onClick={onClose} aria-label="Chiudi">
            <svg width="20" height="20" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
            </svg>
          </IconButton>
          {weekNumber != null && (
            <p className="font-mono text-xs font-bold uppercase tracking-[0.14em]">
              Settimana {weekNumber}
            </p>
          )}
          <MuteButton variant="blob" />
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center gap-[22px] px-5 py-6">
          <div className="flex flex-col items-center gap-2.5 text-center">
            <div className="relative">
              {/* Snow only behind the sunburst: from above the screen's top edge down to the
                  stamp, faded out before the title, so nothing in front ever has a flake on it */}
              {snowing && <Snowfall top={-SNOW_ABOVE_STAMP} height={SNOW_ABOVE_STAMP + STAMP_SIZE} />}
              <Sunburst ray={COLOR.sun} base={COLOR.cream} size={560} center={{ left: '50%', top: '50%' }} />
              <ConfettiBurst delay={0.4} className="left-1/2 top-1/2 -z-10" />
              <CheckStamp />
            </div>
            <h2 className="mt-2 font-poster text-[32px] leading-[1.1] [text-wrap:balance]">
              Allenamento Completato!
            </h2>
            <p className="text-[15px] font-bold text-plum-muted">{dayTitle}</p>
          </div>

          {/* Two by two, the times on the right: at 320px a row of three already
              cut "45:22", and four in a row leave a tile about 60px wide */}
          <div className="grid grid-cols-2 gap-2.5">
            <StatTile value={`${exercisesCompleted}/${exercisesTotal}`} label="Esercizi" bg={COLOR.pastelPeach} tilt="-rotate-2" />
            <StatTile value={formatSeconds(duration)} label="Durata" bg={COLOR.pastelMint} tilt="rotate-1" />
            <StatTile value={skippedExercises.length} label="Saltati" bg={COLOR.pastelSage} tilt="rotate-1" />
            {setsLogged != null ? (
              <StatTile value={setsLogged} label="Serie" bg={COLOR.pastelLavender} tilt="-rotate-2" />
            ) : (
              <StatTile value={formatPrimes(hangSeconds)} label="Appeso" bg={COLOR.pastelLavender} tilt="-rotate-2" />
            )}
          </div>

          {lifts.length > 0 && <SessionLifts lifts={lifts} />}

          {weekDone}

          <div className="flex flex-col gap-3">
            <h3 id="feeling-label" className="text-center font-poster text-[22px] leading-tight">
              Come ti senti?
            </h3>
            <div role="radiogroup" aria-labelledby="feeling-label" className="grid grid-cols-5 gap-1.5">
              {feelings.map((f, i) => {
                const selected = feeling === f.value
                return (
                  <button
                    key={f.value}
                    ref={(el) => {
                      chipRefs.current[i] = el
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setFeeling(f.value)}
                    onKeyDown={(e) => handleChipKey(e, i)}
                    className={`flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-plum px-0.5 pt-2.5 pb-2 transition-[translate,box-shadow] duration-[120ms] ease-out motion-reduce:transition-none focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet ${
                      selected
                        ? '-translate-x-0.5 -translate-y-0.5 bg-pastel-butter shadow-[3px_3px_0_var(--color-plum)]'
                        : 'bg-paper'
                    }`}
                  >
                    <span aria-hidden="true" className="text-[26px] leading-none">{f.emoji}</span>
                    <span className={`text-xs ${selected ? 'font-extrabold' : 'font-semibold'}`}>{f.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            aria-label="Note sull'allenamento"
            placeholder="Note sull'allenamento... (opzionale)"
            className="min-h-[84px] w-full resize-none rounded-[18px] border-2 border-plum bg-paper px-3.5 py-3 text-[15px] leading-[1.4] text-plum placeholder:text-brown focus:shadow-[3px_3px_0_var(--color-plum)] focus:outline-none"
          />
        </div>
      </div>

      {/* In flow, not fixed: with the keyboard open it never sits on top of the notes field */}
      <div className="flex shrink-0 items-center gap-3 rounded-t-[32px] border-t-2 border-plum bg-paper px-5 pt-[18px] pb-safe-[34px]">
        <Button variant="ghost" size="lg" onClick={onClose} className="h-[60px] min-w-0 flex-1 text-[17px]! font-extrabold!">
          Chiudi
        </Button>
        <Button size="lg" onClick={() => onSave(note, feeling)} className="h-[60px] min-w-0 flex-[2] font-poster text-[22px]! font-normal!">
          Salva
        </Button>
      </div>
    </motion.div>
  )
}

/** A set as the log writes it: "85 kg × 8" */
const setText = (set: { kg: number; reps: number }) => `${kgText(set.kg)} kg × ${set.reps}`

/**
 * "Com'è andata": every lift of the session with today's best
 * set, the last time's and how it changed; a 🏆 on the lifts with a record.
 */
function SessionLifts({ lifts }: { lifts: SessionLift[] }) {
  const records = lifts.reduce((n, l) => n + l.records.length, 0)
  return (
    <section
      aria-labelledby="session-lifts-title"
      data-testid="session-lifts"
      className="rounded-[22px] border-2 border-plum bg-paper px-4 pt-3.5 pb-1.5 shadow-[3px_3px_0_var(--color-plum)]"
    >
      {/* The title stays whole: on a narrow phone the badge goes under it */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <h3 id="session-lifts-title" className="whitespace-nowrap font-poster text-[20px] leading-tight">
          Com&apos;è andata
        </h3>
        {records > 0 && (
          <span
            data-testid="session-records"
            className="shrink-0 whitespace-nowrap rounded-full border-2 border-plum bg-mustard px-2 py-0.5 font-mono text-[11px] font-bold shadow-[2px_2px_0_var(--color-plum)]"
          >
            🏆 {records} record
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-brown">La serie migliore di oggi, e quella dell&apos;ultima volta.</p>
      <ul className="mt-1.5 divide-y-2 divide-dashed divide-sand">
        {lifts.map((lift) => (
          <li key={lift.track} className="flex items-center gap-3 py-2.5" data-testid="session-lift">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-extrabold leading-tight [overflow-wrap:anywhere]">
                {lift.records.length > 0 && (
                  <span role="img" aria-label="Record" className="mr-1">
                    🏆
                  </span>
                )}
                {lift.name}
              </p>
              <p className="mt-0.5 font-mono text-[12px] font-bold leading-snug">{setText(lift.best)}</p>
              {/* Its own line: on a 320px phone "prima 85 kg × 6" never breaks in the middle */}
              {lift.previous && (
                <p className="font-mono text-[11px] leading-snug text-plum-muted">prima {setText(lift.previous)}</p>
              )}
            </div>
            <ChangePill change={lift.change} />
          </li>
        ))}
      </ul>
    </section>
  )
}
