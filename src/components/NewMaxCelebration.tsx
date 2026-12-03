import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import Sunburst from './ui/Sunburst'
import type { Climb } from '../types'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../styles/tokens'
import { useSpeech } from '../hooks/useSpeech'
import { useVibration } from '../hooks/useVibration'
import { fireConfetti } from '../utils/confetti'
import {
  ASCENT_TONES,
  formatAscent,
  gradeTone,
  type NewMax,
} from '../utils/climbGrades'
import { useHoldUpdates } from '../store/useUpdateHoldStore'

export interface Celebration extends NewMax {
  /** The climb as saved */
  climb: Climb
}

/** Closes by itself after this long */
const AUTO_CLOSE_MS = 3600
/** Short-short-short-long, like a fanfare */
const FANFARE: number[] = [60, 50, 60, 50, 60, 120, 320]

/** "6c+" is read "6c più" instead of skipping the plus */
function spokenGrade(grade: string): string {
  return grade.replace('+', ' più')
}

/**
 * "Allez! Nuovo MAX": full-screen moment after a save that beats the hardest
 * send. Tap anywhere (or Esc) to close; it also closes by itself.
 * Under reduced motion it is a static card: no spin, no confetti, no pop.
 */
export default function NewMaxCelebration({
  celebration,
  onClose,
}: {
  celebration: Celebration
  onClose: () => void
}) {
  const { grade, previous, climb } = celebration
  // Let the moment play out before an app update reloads the page
  useHoldUpdates()
  const tone = gradeTone(grade)
  const ascent = ASCENT_TONES[climb.ascentType]
  const ascentLabel = formatAscent(climb.ascentType, climb.attempts)
  const reduceMotion = useReducedMotion()
  const { speak } = useSpeech()
  const { vibrate } = useVibration()

  const rootRef = useRef<HTMLDivElement>(null)
  const tileRef = useRef<HTMLDivElement>(null)
  const fired = useRef(false)
  const onCloseRef = useRef(onClose)
  // Filled after mount: screen readers announce changes, not regions born full
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    rootRef.current?.focus()
    const announce = setTimeout(
      () =>
        setAnnouncement(
          `Allez! Nuovo massimo: ${grade}. ${climb.name}, ${ascentLabel}. Prima era ${previous}.`,
        ),
      100,
    )
    // Once per celebration, also under StrictMode's double effects
    if (!fired.current) {
      fired.current = true
      speak(`Allez! Nuovo massimo, ${spokenGrade(grade)}`)
      vibrate(FANFARE)
      const rect = tileRef.current?.getBoundingClientRect()
      const x = rect ? (rect.left + rect.width / 2) / window.innerWidth : 0.5
      const y = rect ? (rect.top + rect.height / 2) / window.innerHeight : 0.42
      setTimeout(() => fireConfetti({ x, y }), 180)
      setTimeout(() => fireConfetti({ x: x - 0.28, y: y - 0.06 }), 380)
      setTimeout(() => fireConfetti({ x: x + 0.28, y: y - 0.06 }), 520)
    }
    const auto = setTimeout(() => onCloseRef.current(), AUTO_CLOSE_MS)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onCloseRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(announce)
      clearTimeout(auto)
      window.removeEventListener('keydown', onKey)
    }
    // Plays once on mount; the celebration does not change while shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Rays tinted with the grade colour, faded into the cream paper
  const ray = `color-mix(in srgb, ${tone.bg} 38%, var(--color-cream))`

  return createPortal(
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Nuovo massimo"
      tabIndex={-1}
      onClick={() => onCloseRef.current()}
      data-testid="new-max-celebration"
      className="fixed inset-0 z-[90] isolate flex cursor-pointer select-none flex-col items-center overflow-hidden bg-cream px-6 pt-[env(safe-area-inset-top,0px)] text-plum outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.22 }}
    >
      <p aria-live="assertive" className="sr-only">
        {announcement}
      </p>

      {/* The group is centred in the space above the close hint; the rays are centred on the group */}
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
      <div className="relative flex w-full max-w-[360px] flex-col items-center text-center">
        <Sunburst ray={ray} base="var(--color-cream)" size={1280} center={{ left: '50%', top: '50%' }} />

        <motion.span
          className="relative z-10 -mb-3 rounded-full border-2 border-plum bg-mustard px-3.5 py-1 font-mono text-sm font-bold uppercase tracking-[0.16em] shadow-[3px_3px_0_var(--color-plum)]"
          initial={reduceMotion ? { opacity: 0, rotate: -7 } : { opacity: 0, y: 14, rotate: -18 }}
          animate={{ opacity: 1, y: 0, rotate: -7 }}
          transition={
            reduceMotion ? { duration: 0.15 } : { delay: 0.38, duration: 0.3, ease: [0.3, 1.6, 0.5, 1] }
          }
        >
          Allez!
        </motion.span>

        <motion.div
          ref={tileRef}
          className="flex size-44 flex-col items-center justify-center border-[3px] border-plum"
          style={{
            backgroundColor: tone.bg,
            color: tone.text,
            borderRadius: RADIUS.stat,
            boxShadow: `7px 7px 0 ${COLOR.plum}, inset 0 3px 0 rgba(255,255,255,0.45)`,
          }}
          initial={reduceMotion ? { opacity: 0, rotate: -3 } : { scale: 0, rotate: -40 }}
          animate={{ opacity: 1, scale: 1, rotate: -3 }}
          transition={
            reduceMotion ? { duration: 0.15 } : { delay: 0.1, duration: 0.5, ease: [0.3, 1.6, 0.5, 1] }
          }
        >
          <span
            className="font-mono text-[11px] font-bold uppercase tracking-[0.2em]"
            style={{ textShadow: posterOutline(1, 1) }}
          >
            MAX
          </span>
          <span className="mt-1 font-timer text-[64px] leading-none" style={{ textShadow: posterOutline(2, 4) }}>
            {grade}
          </span>
        </motion.div>

        <motion.div
          className="flex w-full flex-col items-center"
          initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduceMotion ? { duration: 0.15 } : { delay: 0.45, duration: 0.3, ease: 'easeOut' }}
        >
          <h2
            className="mt-8 text-[46px] leading-none tracking-wide"
            style={{ fontFamily: 'var(--font-display)', textShadow: `3px 3px 0 ${tone.bg}` }}
          >
            NUOVO MAX
          </h2>
          <p className="mt-4 w-full truncate text-lg font-extrabold">{climb.name}</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <span
              className="border-[2px] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor: ascent.bg,
                color: ascent.text,
                borderColor: ascent.border,
                borderRadius: RADIUS.pill,
              }}
            >
              {ascentLabel}
            </span>
            {/* Progression from the previous max; the screen reader text says it in words */}
            <span
              aria-hidden="true"
              data-testid="new-max-progression"
              className="inline-flex items-center gap-1.5 border-[2px] border-plum bg-paper px-2.5 py-0.5 font-mono text-[11px] font-bold"
              style={{ borderRadius: RADIUS.pill, boxShadow: SHADOW.xxs }}
            >
              <span className="text-brown">{previous}</span>
              <svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 5h11M8.5 1.5 12 5l-3.5 3.5" />
              </svg>
              <span>{grade}</span>
            </span>
          </div>
        </motion.div>
      </div>
      </div>

      <div className="flex shrink-0 flex-col items-center gap-2 pt-4 pb-[calc(32px+env(safe-area-inset-bottom,0px))]">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-brown">
          Tocca per chiudere
        </p>
        {!reduceMotion && (
          <span aria-hidden="true" className="block h-2 w-24 overflow-hidden rounded-full border-[1.5px] border-plum bg-paper">
            <motion.span
              className="block h-full origin-left"
              style={{ backgroundColor: tone.bg }}
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: AUTO_CLOSE_MS / 1000, ease: 'linear' }}
            />
          </span>
        )}
      </div>
    </motion.div>,
    document.getElementById('root') ?? document.body,
  )
}
