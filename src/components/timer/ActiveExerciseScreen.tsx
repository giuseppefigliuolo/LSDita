import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Limb } from '../../types'
import type { Side } from '../../utils/sides'
import Button from '../ui/Button'
import IconButton from '../ui/IconButton'
import PosterPill from '../ui/PosterPill'
import Sunburst from '../ui/Sunburst'
import LoadTag from '../ui/LoadTag'
import PlusThirtyButton from '../ui/PlusThirtyButton'
import HourglassTimer from './HourglassTimer'
import SetProgressDots from './SetProgressDots'
import SideMarker from './SideMarker'
import { StageActionBar, StageHeader, StageTitle } from './StageChrome'
import { getExerciseColor, stageBase, stageRay, stageStyle } from '../../utils/exerciseColors'
import { COLOR } from '../../styles/tokens'
import { useSettingsStore } from '../../store/useSettingsStore'
import { formatRest, spokenRest } from '../../utils/restClock'
import { LONG_WORK_SECONDS } from '../../utils/exerciseLabels'
import type { LoadTag as LoadTagModel } from '../../utils/loadTag'

export interface ActiveTimer {
  /** rest: recovery between reps/sets; prep: lead-in countdown; work: the timed effort */
  kind: 'rest' | 'prep' | 'work'
  /** Seconds left, as reported by the timer */
  remaining: number
  total: number
  running: boolean
  /** Rests only: adds 30 seconds, offered as a "+30″" button beside the seconds */
  onExtend?: () => void
}

/** Sand, number and pill colours per timer kind */
const TIMER_LOOK = {
  rest: { label: 'Recupero', color: COLOR.pastelMint, text: COLOR.onFill },
  prep: { label: 'Preparati', color: COLOR.pastelCoral, text: COLOR.onFill },
  work: { label: 'Esecuzione', color: COLOR.posterRed, text: COLOR.onAccent },
} as const

/** Size of the clock: alone, or beside the "+30″" by how wide it gets ("45", "150"/"2:30", "10:00") */
const CLOCK_SIZE = {
  alone: 'text-[96px]',
  short: 'text-[96px] narrow:text-[72px]',
  wide: 'text-[80px] narrow:text-[60px]',
  widest: 'text-[64px] narrow:text-[48px]',
} as const

/** The same on tiny screens (no hourglass: the clock is the timer, big) */
const CLOCK_SIZE_TINY = {
  alone: 'tiny:text-[132px]',
  short: 'tiny:text-[120px] narrow:text-[72px]',
  wide: 'tiny:text-[96px] narrow:text-[60px]',
  widest: 'tiny:text-[72px] narrow:text-[48px]',
  /** Long work ("10:00") with no "+30″" beside it: as big as 320px allow */
  work: 'tiny:text-[88px]',
} as const

interface ActiveExerciseScreenProps {
  /** The exercise name (or the test's, in a guided test) */
  title: string
  /** Picks the background colour */
  exerciseIndex: number
  weekNumber?: number
  onClose: () => void
  /** Makes the title a button that opens the exercise info */
  onOpenInfo?: () => void
  /** The set dots; a guided test has none */
  progress?: {
    total: number
    current: number
    /** complete: the current set is done (rest between sets) */
    state: 'active' | 'complete'
    /** Warm-up sets before set 1 (see SetProgressDots) */
    warmup?: { total: number; current: number; resting?: boolean }
  }
  /** Re-keys the centre so it fades in on every set / phase change */
  contentKey: string
  /** Running timer: drawn as an hourglass with the seconds left, in place of `value` and `label` */
  timer?: ActiveTimer
  /** Big number (reps), or a range of them ("10–12"); null shows a check instead */
  value?: number | string | null
  label?: string
  caption?: ReactNode
  /**
   * The weight to hang with. With a timer it gets its own slot under the
   * hourglass: full while you set the pulley (countdown, rests), one line
   * during the effort. Without a timer it is one line under the reps number,
   * in place of the caption.
   */
  loadTag?: LoadTagModel | null
  /** Given, the full load tag (not the one-line one of the effort) is a button that opens it for changes */
  onEditLoad?: () => void
  /** Optional control under the centre content, above the action bar */
  footer?: ReactNode
  /** Contents of the bottom action bar */
  actions: ReactNode
  /** Hides the bar (keeping its space) while the info sheet's resume row sits on top of it */
  actionsHidden?: boolean
  /** A smaller reps number, leaving room for a footer that fills in (the set log) */
  compact?: boolean
  /** One-sided exercise: the side working now (or next, during a rest) */
  side?: Side | null
  limb?: Limb
}

/** Full-colour "exercise in progress" screen shared by the reps and the timed views. */
export default function ActiveExerciseScreen({
  title,
  exerciseIndex,
  weekNumber,
  onClose,
  onOpenInfo,
  progress,
  contentKey,
  timer,
  value = null,
  label,
  caption,
  loadTag = null,
  onEditLoad,
  footer,
  actions,
  actionsHidden = false,
  compact = false,
  side = null,
  limb = 'hand',
}: ActiveExerciseScreenProps) {
  const color = getExerciseColor(exerciseIndex)
  // "10–12": the coach's range of reps, drawn with a smaller dash
  const range = typeof value === 'string' ? value.match(/^(\d+)–(\d+)$/) : null
  // A side marker takes ~90px on each edge: two digits drop a size so they don't run into it
  const digits = value == null ? 0 : String(value).length + (side && Number(value) >= 10 ? 1 : 0)
  const timerLook = timer ? TIMER_LOOK[timer.kind] : null
  const restClock = useSettingsStore((s) => s.restClock)
  const seconds = timer ? Math.ceil(timer.remaining) : 0
  // Rests of a minute or more count down as "2:30" (unless Impostazioni says
  // seconds); prep and effort are always seconds
  const isRest = timer?.kind === 'rest'
  // A treadmill's 10 minutes read as a rest does, "9:59"; a hang counts seconds
  const asClock = timer != null && (isRest || timer.total >= LONG_WORK_SECONDS)
  const shown = timer && asClock ? formatRest(timer.remaining, timer.total, restClock) : String(seconds)
  const spoken = timer && asClock ? spokenRest(timer.remaining, timer.total, restClock) : `${seconds} secondi`
  // The widest the clock gets in this timer (at its start): it picks the size,
  // so the number doesn't jump as it counts down
  const widest = timer ? (asClock ? formatRest(timer.total, timer.total, restClock) : String(Math.ceil(timer.total))).length : 0
  // The load slot under the hourglass: its height never changes between phases,
  // so the hourglass, the seconds and the side marker stay put
  const timerLoadTag = timer ? loadTag : null

  return (
    <div
      className="stage relative isolate flex min-h-0 w-full flex-1 flex-col self-stretch overflow-hidden text-ink"
      style={stageStyle(color)}
    >
      {/* On tiny screens (320×568) the air above and below goes to the hourglass */}
      <div className="flex flex-col gap-[22px] px-5 pt-14 ios-app:pt-5 tiny:gap-2.5 tiny:pt-3">
        <StageHeader onClose={onClose} label={weekNumber != null ? `Settimana ${weekNumber}` : undefined} />

        {progress && (
          <SetProgressDots
            total={progress.total}
            current={progress.current}
            activeState={progress.state}
            warmup={progress.warmup}
          />
        )}

        <StageTitle title={title} onOpenInfo={onOpenInfo} />
      </div>

      <div
        className={`relative flex min-h-0 flex-1 flex-col items-center justify-center ${
          // Seconds, pill, caption and their gaps, plus the load slot (see below)
          timerLoadTag ? '[--marker-lift:274px] short:[--marker-lift:191px]' : ''
        }`}
      >
        <Sunburst
          ray={stageRay(color.ray, color.bg)}
          base={stageBase(color.bg)}
          size={820}
          center={{ left: '50%', top: '50%' }}
        />
        <AnimatePresence mode="wait">
          <motion.div
            key={contentKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            // Safe centring: content taller than the room starts under the
            // title instead of spilling over it
            className={`flex min-h-0 w-full flex-1 flex-col items-center justify-center-safe gap-3.5 py-6 ${
              // On short screens the load slot takes the room of tighter gaps, not of the hourglass
              timerLoadTag ? 'short:gap-2 short:py-3' : ''
            }`}
          >
            {timer && timerLook ? (
              <>
                {/* 180×280, shrinking when a short screen (or a two-line title) leaves no room:
                    the py-6 above keeps it off the title and the action bar. On tiny screens
                    (320×568) it would be a crumb: it goes, and the seconds take its room */}
                <div className="relative max-h-[280px] min-h-0 w-full flex-1 tiny:hidden" data-testid="hourglass">
                  <HourglassTimer
                    remaining={timer.remaining}
                    total={timer.total}
                    color={timerLook.color}
                    running={timer.running}
                    className="absolute inset-0 m-auto h-full w-auto"
                  />
                </div>
                {/* The "+30″" sits on the row's right edge, out of the flow, so nothing moves when it comes and goes */}
                <div
                  className={`relative flex h-[86px] w-full items-center justify-center ${timerLoadTag ? 'short:h-[65px]' : ''} tiny:h-[120px]`}
                >
                  <span
                    role="timer"
                    aria-live="off"
                    aria-label={`${timerLook.label}, ${spoken} rimanenti`}
                    className={`block font-clock italic font-black leading-[0.9] tabular-nums ${
                      // Three digits (or "2:30") leave room for the "+30″" on the right; the row keeps its height.
                      // At 320 the seconds beside it drop one more size (narrow wins over short).
                      CLOCK_SIZE[!timer.onExtend ? 'alone' : widest >= 5 ? 'widest' : widest >= 3 ? 'wide' : 'short']
                    } ${timerLoadTag ? (widest >= 5 ? 'short:text-[56px]' : 'short:text-[72px]') : ''} ${
                      // No hourglass on tiny screens: the seconds are the timer, big.
                      // Beside the "+30″" at 320 they keep the narrow sizes above
                      CLOCK_SIZE_TINY[!timer.onExtend ? (widest >= 4 && !isRest ? 'work' : widest >= 5 ? 'widest' : 'alone') : widest >= 5 ? 'widest' : widest >= 3 ? 'wide' : 'short']
                    }`}
                    style={{
                      color: timerLook.color,
                      WebkitTextStroke: `3px ${COLOR.shadow}`,
                      textShadow: `5px 5px 0 ${COLOR.shadow}`,
                    }}
                  >
                    {shown}
                  </span>
                  {timer.onExtend && <ExtendRestButton onClick={timer.onExtend} />}
                </div>
                <PosterPill variant="status" size="md" bg={timerLook.color} color={timerLook.text}>
                  {timerLook.label}
                </PosterPill>
              </>
            ) : value == null ? (
              <span
                aria-hidden="true"
                className="flex size-36 items-center justify-center rounded-full border-2 border-line bg-poster-red text-on-accent shadow-[6px_6px_0_var(--color-shadow)]"
              >
                <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            ) : range ? (
              <span
                data-testid="reps-range"
                className={`whitespace-nowrap font-clock italic font-black leading-[0.9] text-poster-red tabular-nums ${
                  // Chivo Mono gives every digit 0.6em: "10–12" with its small dash is 2.8em.
                  // The widest range keeps the 20px margins at 390px and up, at 375 and 360
                  // (max-[389px]) and at 320 (narrow). Short and tiny screens win over the
                  // width sizes: there the compact range is no taller than the single number.
                  // A side marker (88px from each edge, 68 on short screens) takes a size more
                  side
                    ? 'text-[64px] max-[389px]:text-[60px] narrow:text-[56px]'
                    : compact
                      ? 'text-[120px] max-[389px]:text-[112px] short:text-[80px] tiny:text-[72px] narrow:text-[72px]'
                      : 'text-[120px] max-[389px]:text-[112px] narrow:text-[96px]'
                }`}
                style={{
                  WebkitTextStroke: `3px ${COLOR.shadow}`,
                  textShadow: `6px 6px 0 ${COLOR.shadow}`,
                }}
              >
                <span aria-hidden="true">
                  {range[1]}
                  <span className="mx-[0.06em] inline-block align-[0.18em] text-[0.55em]">–</span>
                  {range[2]}
                </span>
                <span className="sr-only">
                  da {range[1]} a {range[2]}
                </span>
              </span>
            ) : (
              <span
                className={`font-clock italic font-black leading-[0.9] text-poster-red tabular-nums ${
                  compact
                    ? 'text-[120px] short:text-[80px] tiny:text-[72px]'
                    : digits <= 2
                      ? 'text-[210px] tiny:text-[160px]'
                      : digits === 3
                        ? 'text-[150px] tiny:text-[120px] narrow:text-[120px]'
                        : 'text-[120px] tiny:text-[96px]'
                }`}
                style={{
                  WebkitTextStroke: `3px ${COLOR.shadow}`,
                  textShadow: `6px 6px 0 ${COLOR.shadow}`,
                }}
              >
                {value}
              </span>
            )}
            {!timer && (
              <PosterPill variant="ink" size="md">
                {label}
              </PosterPill>
            )}
            {/* With a timer the line is always reserved, so a caption coming or going doesn't move the hourglass */}
            {(caption || timer) && (
              <p className="min-h-[1lh] max-w-full px-5 text-center text-balance font-mono text-xs font-bold uppercase tracking-[0.14em]">
                {caption}
              </p>
            )}
            {!timer && loadTag && (
              // Long weights wrap inside the screen margins instead of running to its edges
              <div className="flex max-w-full justify-center px-5">
                <LoadTag tag={loadTag} size="sm" />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        {timerLoadTag && (
          // Same height in every phase: 88px for the full tag (44px in one row on short screens) plus room above the bar
          <div className="relative flex h-[100px] w-full shrink-0 items-center justify-center px-5 pb-3 short:h-[56px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={timer?.kind === 'work' ? 'sm' : 'md'}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.16 }}
                className="flex max-w-full justify-center"
              >
                {onEditLoad && timer?.kind !== 'work' ? (
                  // The tag itself is the button: nothing is added around it, so nothing moves
                  <button
                    type="button"
                    onClick={onEditLoad}
                    aria-label={`${timerLoadTag.spoken}. Tocca per cambiare il carico`}
                    className="relative max-w-full cursor-pointer rounded-[18px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
                    data-testid="edit-load"
                  >
                    <LoadTag tag={timerLoadTag} size="md" />
                    <span
                      aria-hidden="true"
                      className="absolute -right-2.5 -top-0.5 flex size-7 items-center justify-center rounded-full border-2 border-line bg-surface shadow-[2px_2px_0_var(--color-shadow)] short:-top-2"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
                      </svg>
                    </span>
                  </button>
                ) : (
                  <LoadTag tag={timerLoadTag} size={timer?.kind === 'work' ? 'sm' : 'md'} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
        {/* What sits under the hourglass (number, pill, caption, load slot) or under the reps number (pill, caption) */}
        <SideMarker
          side={side}
          limb={limb}
          lift={
            !timer
              ? loadTag ? 92 : 74
              : timerLoadTag
                ? 'var(--marker-lift)'
                : 174
          }
        />
        <AnimatePresence>
          {footer && (
            <motion.div
              key="footer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className={`flex w-full shrink-0 justify-center pb-5 pt-3 ${actionsHidden ? 'invisible' : ''}`}
            >
              {footer}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <StageActionBar hidden={actionsHidden}>{actions}</StageActionBar>
    </div>
  )
}

/**
 * "+30″" on the right of the rest seconds; 56px tall (48px on short screens).
 * Drawn above the side marker, which can reach this row when the hourglass is small.
 */
function ExtendRestButton({ onClick }: { onClick: () => void }) {
  return (
    <PlusThirtyButton
      onClick={onClick}
      aria-label="Aggiungi 30 secondi di recupero"
      className="absolute top-1/2 right-4 z-20 h-14 -translate-y-1/2 short:h-12 narrow:right-2"
    />
  )
}

/**
 * Cream 60px "skip forward" button that opens the skip confirmation. Not a
 * "×": that one, at the top, leaves the whole run.
 */
export function SkipExerciseButton({ onClick }: { onClick: () => void }) {
  return (
    <IconButton size="lg" tone="cream" onClick={onClick} aria-label="Serie non fatta">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="5 5 15 12 5 19 5 5" />
        <line x1="19" y1="5" x2="19" y2="19" />
      </svg>
    </IconButton>
  )
}

/**
 * Wide primary button: the main action of the bar. `settle`: it takes taps
 * only 300ms after it shows, so the second tap of a double tap on "Fatto"
 * doesn't also do what came up under the finger (the jumpset partner's set,
 * a drop). It looks the same meanwhile.
 */
export function PrimaryBarButton({
  onClick,
  'aria-label': ariaLabel,
  settle = false,
  children,
}: {
  onClick: () => void
  'aria-label': string
  settle?: boolean
  children: ReactNode
}) {
  const [armed, setArmed] = useState(!settle)
  useEffect(() => {
    if (!settle) return
    const timer = setTimeout(() => setArmed(true), 300)
    return () => clearTimeout(timer)
  }, [settle])
  return (
    // At 320 the bar holds four buttons: less padding keeps the icon whole
    <Button size="lg" onClick={onClick} aria-label={ariaLabel} holding={!armed} className="h-[60px] min-w-0 flex-1 narrow:px-3">
      {children}
    </Button>
  )
}
