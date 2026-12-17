import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import Sunburst from './Sunburst'
import { COLOR, gloss, posterOutline, RADIUS } from '../../styles/tokens'
import { useSpeech } from '../../hooks/useSpeech'
import { useVibration } from '../../hooks/useVibration'
import { fireConfetti } from '../../utils/confetti'
import { useHoldUpdates } from '../../store/useUpdateHoldStore'

/** Closes by itself after this long */
export const CELEBRATION_MS = 3600
/** Short-short-short-long, like a fanfare */
const FANFARE: number[] = [60, 50, 60, 50, 60, 120, 320]

export interface PosterCelebrationProps {
  /** Dialog name for screen readers ("Nuovo massimo") */
  ariaLabel: string
  testId: string
  /** Read out once the dialog is up */
  announcement: string
  /** Said by the voice coach as it opens */
  speech: string
  /** The tile's fill and ink (a grade colour, mustard for a record) */
  tone: { bg: string; text: string }
  /** Small caps on the tile ("MAX") */
  tileLabel: string
  /** The big value on the tile ("7a", "85×8") */
  tileValue: string
  /** Font size class of the big value, for longer values */
  tileValueClass?: string
  /**
   * The value's largest size in px, smaller to fit the tile (a long value,
   * a short phone's smaller tile); in place of `tileValueClass`'s size
   */
  fitTileValue?: number
  /** The headline under the tile ("NUOVO MAX") */
  heading: string
  /** Font size classes of the headline, for a longer one */
  headingClass?: string
  /** One line under the headline (the climb, the lift) */
  title: string
  /** Chips under the title (ascent, previous → new) */
  children?: ReactNode
  onClose: () => void
}

/**
 * The full-screen poster moment: sunburst, a tile that spins in, the
 * headline, a fanfare (voice, vibration, confetti). Tap anywhere (or Esc)
 * to close; it also closes by itself. Under reduced motion it is a static
 * card: no spin, no confetti, no pop.
 */
export default function PosterCelebration({
  ariaLabel,
  testId,
  announcement: announcementText,
  speech,
  tone,
  tileLabel,
  tileValue,
  tileValueClass = 'text-[64px]',
  fitTileValue,
  heading,
  headingClass = 'text-[46px] narrow:text-[40px]',
  title,
  children,
  onClose,
}: PosterCelebrationProps) {
  // Let the moment play out before an app update reloads the page
  useHoldUpdates()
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
    const announce = setTimeout(() => setAnnouncement(announcementText), 100)
    // Once per celebration, also under StrictMode's double effects
    if (!fired.current) {
      fired.current = true
      speak(speech)
      vibrate(FANFARE)
      const rect = tileRef.current?.getBoundingClientRect()
      const x = rect ? (rect.left + rect.width / 2) / window.innerWidth : 0.5
      const y = rect ? (rect.top + rect.height / 2) / window.innerHeight : 0.42
      setTimeout(() => fireConfetti({ x, y }), 180)
      setTimeout(() => fireConfetti({ x: x - 0.28, y: y - 0.06 }), 380)
      setTimeout(() => fireConfetti({ x: x + 0.28, y: y - 0.06 }), 520)
    }
    const auto = setTimeout(() => onCloseRef.current(), CELEBRATION_MS)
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

  // Rays tinted with the tile colour, faded into the cream paper
  const ray = `color-mix(in srgb, ${tone.bg} 38%, var(--color-page))`

  return createPortal(
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      tabIndex={-1}
      onClick={() => onCloseRef.current()}
      data-testid={testId}
      className="fixed inset-0 z-[90] isolate flex cursor-pointer select-none flex-col items-center overflow-hidden bg-page px-6 pt-[env(safe-area-inset-top,0px)] text-ink outline-none"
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
          <Sunburst ray={ray} base="var(--color-page)" size={1280} center={{ left: '50%', top: '50%' }} />

          <motion.span
            className="relative z-10 -mb-3 rounded-full border-2 border-line bg-mustard px-3.5 py-1 font-mono text-sm font-bold uppercase tracking-[0.16em] shadow-[3px_3px_0_var(--color-shadow)]"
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
            className="fill-scope @container flex size-44 flex-col items-center justify-center border-[3px] border-line tiny:size-36"
            style={{
              backgroundColor: tone.bg,
              color: tone.text,
              borderRadius: RADIUS.stat,
              boxShadow: `7px 7px 0 ${COLOR.shadow}, inset 0 3px 0 ${gloss(45)}`,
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
              {tileLabel}
            </span>
            <span
              className={`mt-1 whitespace-nowrap font-timer leading-none ${tileValueClass}`}
              style={{
                textShadow: posterOutline(2, 4),
                // A Space Mono character is ~0.62em: the value takes at most
                // 86% of the tile, the outline and the round corners stay clear
                ...(fitTileValue != null && {
                  fontSize: `min(${fitTileValue}px, calc(86cqi / ${(Math.max(tileValue.length, 1) * 0.62).toFixed(2)}))`,
                }),
              }}
            >
              {tileValue}
            </span>
          </motion.div>

          <motion.div
            className="flex w-full flex-col items-center"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0.15 } : { delay: 0.45, duration: 0.3, ease: 'easeOut' }}
          >
            <h2
              className={`mt-8 leading-none tracking-wide tiny:mt-6 ${headingClass}`}
              style={{ fontFamily: 'var(--font-display)', textShadow: `3px 3px 0 ${tone.bg}` }}
            >
              {heading}
            </h2>
            <p className="mt-4 w-full truncate text-lg font-extrabold">{title}</p>
            {children && <div className="mt-2 flex flex-wrap items-center justify-center gap-2">{children}</div>}
          </motion.div>
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-center gap-2 pt-4 pb-safe-[32px]">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-brown">
          Tocca per chiudere
        </p>
        {!reduceMotion && (
          <span aria-hidden="true" className="block h-2 w-24 overflow-hidden rounded-full border-[1.5px] border-line bg-surface">
            <motion.span
              className="fill-scope block h-full origin-left"
              style={{ backgroundColor: tone.bg }}
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: CELEBRATION_MS / 1000, ease: 'linear' }}
            />
          </span>
        )}
      </div>
    </motion.div>,
    document.getElementById('root') ?? document.body,
  )
}

/** "80 → 85": the progression chip; the dialog's announcement says it in words */
export function ProgressionChip({ from, to, testId }: { from: string; to: string; testId?: string }) {
  return (
    <span
      aria-hidden="true"
      data-testid={testId}
      className="inline-flex items-center gap-1.5 border-[2px] border-line bg-surface px-2.5 py-0.5 font-mono text-[11px] font-bold"
      style={{ borderRadius: RADIUS.pill, boxShadow: `1px 1px 0px ${COLOR.shadow}` }}
    >
      <span className="text-brown">{from}</span>
      <svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 5h11M8.5 1.5 12 5l-3.5 3.5" />
      </svg>
      <span>{to}</span>
    </span>
  )
}
