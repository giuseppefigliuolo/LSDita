import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import Sunburst from './ui/Sunburst'
import IconButton from './ui/IconButton'
import groupPhoto from '../assets/picasass/picasass-tour.webp'
import { useWorkoutStore } from '../store/useWorkoutStore'
import { useLogbookStore } from '../store/useLogbookStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { useSpeech } from '../hooks/useSpeech'
import { useVibration } from '../hooks/useVibration'
import { useHoldUpdates } from '../store/useUpdateHoldStore'
import { getProgram } from '../utils/getProgram'
import { fireConfetti } from '../utils/confetti'
import { bestCriticalForce, buildTourDates } from '../utils/picasass'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../styles/tokens'

/** Drum roll and cymbal */
const DRUM_ROLL: number[] = [40, 40, 40, 40, 40, 40, 40, 40, 260]
/** 70s stripes along the bottom edge */
const STRIPES = [COLOR.posterRed, COLOR.mustard, COLOR.teal, COLOR.violet]

/**
 * "PICASASS TOUR 2026": a full-screen gig poster made of the user's numbers,
 * opened by tapping "Picasass" five times in Impostazioni. Loaded on demand
 * (photo included). Tap anywhere, the close button or Esc to leave. Under
 * reduced motion it is a still poster: no spin, no confetti, no pop.
 */
export default function PicasassTour({ onClose }: { onClose: () => void }) {
  useHoldUpdates()
  const reduceMotion = useReducedMotion()
  const { speak } = useSpeech()
  const { vibrate } = useVibration()
  const workouts = useWorkoutStore((s) => s.completedWorkouts)
  const climbs = useLogbookStore((s) => s.climbs)
  const results = useBenchmarkStore((s) => s.results)
  const programId = useSettingsStore((s) => s.selectedProgram)
  const dates = buildTourDates({
    workouts,
    climbs,
    criticalForceKg: bestCriticalForce(getProgram(programId), programId, results),
  })

  const rootRef = useRef<HTMLDivElement>(null)
  const fired = useRef(false)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    rootRef.current?.focus()
    // Once per opening, also under StrictMode's double effects
    if (!fired.current) {
      fired.current = true
      speak('Allez Picasass!')
      vibrate(DRUM_ROLL)
      setTimeout(() => fireConfetti({ x: 0.5, y: 0.18 }), 250)
      setTimeout(() => fireConfetti({ x: 0.2, y: 0.45 }), 450)
      setTimeout(() => fireConfetti({ x: 0.8, y: 0.45 }), 600)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCloseRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // Plays once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pop = (delay: number, from: Record<string, number>) =>
    reduceMotion
      ? { initial: false as const }
      : {
          initial: { opacity: 0, ...from },
          animate: { opacity: 1, y: 0, x: 0, scale: 1 },
          transition: { delay, duration: 0.45, ease: [0.3, 1.5, 0.5, 1] as const },
        }

  return createPortal(
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Picasass Tour 2026"
      tabIndex={-1}
      onClick={() => onCloseRef.current()}
      data-testid="picasass-tour"
      className="fixed inset-0 z-[90] isolate flex cursor-pointer select-none flex-col items-center overflow-hidden bg-pastel-butter px-5 pt-[env(safe-area-inset-top,0px)] text-plum outline-none"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      <Sunburst ray={COLOR.pastelCoral} base={COLOR.pastelButter} size={1500} center={{ left: '50%', top: '30%' }} />

      <div className="flex w-full max-w-[400px] shrink-0 items-center justify-between pt-3">
        <span className="rounded-full border-2 border-plum bg-paper px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] shadow-[2px_2px_0_var(--color-plum)]">
          LSDita presenta
        </span>
        <IconButton size="sm" aria-label="Chiudi" onClick={() => onCloseRef.current()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </IconButton>
      </div>

      <div className="flex min-h-0 w-full max-w-[400px] flex-1 flex-col items-center justify-evenly gap-2 pb-2">
        <motion.div className="flex flex-col items-center" {...pop(0.05, { scale: 0.4, y: -30 })}>
          <h2
            className="text-[clamp(46px,15.5vw,66px)] leading-[0.95] tracking-wide text-paper"
            style={{ fontFamily: 'var(--font-display)', textShadow: posterOutline(2, 6) }}
          >
            PICASASS
          </h2>
          <span
            className="-mt-1 -rotate-3 border-[2.5px] border-plum bg-violet px-4 py-0.5 font-poster text-[clamp(22px,7vw,30px)] leading-tight text-paper"
            style={{ borderRadius: RADIUS.pill, boxShadow: SHADOW.md }}
          >
            Tour 2026
          </span>
        </motion.div>

        <motion.figure
          className="m-0 shrink-0 rotate-2 border-[3px] border-plum bg-paper p-2"
          style={{ borderRadius: '6px', boxShadow: `7px 7px 0 ${COLOR.plum}` }}
          {...pop(0.25, { y: 40, scale: 0.85 })}
        >
          <img
            src={groupPhoto}
            alt="Il gruppo Picasass in montagna al tramonto"
            width={956}
            height={960}
            decoding="async"
            className="block aspect-square w-[min(68vw,33vh,300px)] border-2 border-plum object-cover"
          />
        </motion.figure>

        <motion.ol
          aria-label="Date del tour"
          className="w-full border-[2.5px] border-plum bg-paper px-4 py-1.5"
          style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.md }}
          {...pop(0.45, { y: 30 })}
        >
          {dates.map((d) => (
            <li
              key={d.label}
              data-testid="tour-date"
              className="flex items-center gap-3 border-b-2 border-dashed border-sand py-1.5 last:border-b-0"
            >
              <span className="w-[5.5rem] shrink-0 font-timer text-[clamp(17px,5.4vw,22px)] leading-tight text-poster-red-ink">
                {d.value}
              </span>
              <span className="min-w-0 flex-1 font-mono text-[11px] font-bold uppercase leading-tight tracking-[0.08em]">
                {d.label}
              </span>
              {d.stamp && (
                <span className="shrink-0 -rotate-6 border-2 border-danger px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-danger">
                  {d.stamp}
                </span>
              )}
            </li>
          ))}
        </motion.ol>
      </div>

      <div className="relative flex w-full shrink-0 flex-col items-center gap-1 pt-1 pb-[max(26px,calc(env(safe-area-inset-bottom,0px)-12px))]">
        <motion.p
          className="-rotate-2 font-poster text-[clamp(22px,7vw,28px)] leading-none text-paper"
          style={{ textShadow: posterOutline(1.5, 3) }}
          {...pop(0.65, { scale: 0.6 })}
        >
          Allez Picasass!
        </motion.p>
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-plum-soft">Tocca per chiudere</p>
      </div>

      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 flex flex-col">
        {STRIPES.map((c) => (
          <span key={c} className="block h-[7px] w-full" style={{ backgroundColor: c }} />
        ))}
      </div>
    </motion.div>,
    document.getElementById('root') ?? document.body,
  )
}
