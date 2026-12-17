import { useCallback, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  clampValue,
  nudgeTarget,
  reachedTarget,
  rulerOffset,
  rulerValueAt,
  RULER_SCROLL_FALLBACK_MS,
  RULER_TICK_W,
} from '../../utils/ruler'

/**
 * The −/+ and ruler editors that open under a value tile (free Timer,
 * exercise preview). One look for both screens; `color` follows the tile.
 */
export type EditorTone = 'primary' | 'secondary' | 'accent'

const TONES: Record<EditorTone, { css: string; text: string; soft: string }> = {
  primary: { css: 'var(--color-poster-red)', text: 'text-poster-red-ink', soft: 'bg-poster-red/15' },
  secondary: { css: 'var(--color-teal)', text: 'text-teal-ink', soft: 'bg-teal/15' },
  accent: { css: 'var(--color-mustard)', text: 'text-mustard-ink', soft: 'bg-mustard/15' },
}

interface EditorProps {
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  color: EditorTone
  /** What is being edited, for the buttons' names ("Lavoro", "Serie"…) */
  label: string
  /** Layout of the panel in its screen */
  className?: string
}

function Panel({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className={`w-full overflow-hidden ${className}`}
    >
      {children}
    </motion.div>
  )
}

/** A count (reps, sets) with big −/+ buttons */
export function NumberStepper({ value, onChange, min, max, color, label, className = '' }: EditorProps) {
  const c = TONES[color]
  const button = `w-11 h-11 rounded-full ${c.soft} ${c.text} flex items-center justify-center text-xl font-bold disabled:opacity-30`
  return (
    <Panel className={className}>
      <div className="flex items-center justify-center gap-4 py-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`${label}: meno uno`}
          className={button}
        >
          −
        </motion.button>
        <span className={`text-3xl font-bold font-timer ${c.text} w-12 text-center`} aria-live="polite">
          {value}
        </span>
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`${label}: più uno`}
          className={button}
        >
          +
        </motion.button>
      </div>
    </Panel>
  )
}

/**
 * Seconds on a horizontal ruler: drag it, or tap −/+ for one second.
 *
 * A −/+ tap scrolls the ruler smoothly to the new value and locks the
 * scroll handler until the ruler stands on it (or `scrollend` says the
 * scroll is over, or, without `scrollend`, a fallback puts it there), so
 * the frames in between are never read back as the value. Taps that come
 * faster than the scroll step from the target already set.
 */
export function SecondsRuler({ value, onChange, min, max, color, label, className = '' }: EditorProps) {
  const c = TONES[color]
  const scrollRef = useRef<HTMLDivElement>(null)
  /** Value a −/+ tap (or the snap after a drag) is scrolling to; null when the user owns the scroll */
  const lockRef = useRef<number | null>(null)
  const fallbackTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const snapTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const release = useCallback(() => {
    lockRef.current = null
    clearTimeout(fallbackTimer.current)
  }, [])

  /** Scrolls smoothly to `target`, ignoring the scroll until it gets there */
  const scrollTo = useCallback(
    (target: number) => {
      const el = scrollRef.current
      if (!el) return
      lockRef.current = target
      clearTimeout(fallbackTimer.current)
      clearTimeout(snapTimer.current)
      if (reachedTarget(el.scrollLeft, target, min)) {
        el.scrollLeft = rulerOffset(target, min)
        release()
        return
      }
      el.scrollTo({ left: rulerOffset(target, min), behavior: 'smooth' })
      fallbackTimer.current = setTimeout(() => {
        if (lockRef.current !== target) return
        el.scrollLeft = rulerOffset(target, min)
        release()
      }, RULER_SCROLL_FALLBACK_MS)
    },
    [min, release],
  )

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = rulerOffset(value, min)
    // Placed once on open; afterwards the ruler drives the value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    // The scroll is over: a −/+ scroll the browser stopped short of its
    // target (a finger on the ruler) leaves the value where the ruler is
    const onScrollEnd = () => {
      if (lockRef.current == null || !el) return
      const target = lockRef.current
      release()
      if (!reachedTarget(el.scrollLeft, target, min)) onChange(rulerValueAt(el.scrollLeft, min, max))
    }
    el?.addEventListener('scrollend', onScrollEnd)
    return () => {
      el?.removeEventListener('scrollend', onScrollEnd)
      clearTimeout(fallbackTimer.current)
      clearTimeout(snapTimer.current)
    }
  }, [min, max, onChange, release])

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    if (lockRef.current != null) {
      if (reachedTarget(el.scrollLeft, lockRef.current, min)) release()
      return
    }
    const next = rulerValueAt(el.scrollLeft, min, max)
    onChange(next)
    // After a drag, settle exactly on the tick (debounced: no scrollend on Safari)
    clearTimeout(snapTimer.current)
    snapTimer.current = setTimeout(() => {
      if (lockRef.current == null && !reachedTarget(el.scrollLeft, next, min)) scrollTo(next)
    }, 80)
  }, [min, max, onChange, release, scrollTo])

  const nudge = (delta: number) => {
    const target = nudgeTarget(lockRef.current, value, delta, min, max)
    onChange(target)
    scrollTo(target)
  }

  const shown = clampValue(value, min, max)
  const totalTicks = max - min + 1
  // 36px discs as before, with a 44px touch target around them
  const button = `relative w-9 h-9 rounded-full after:absolute after:-inset-1 after:content-[''] ${c.soft} ${c.text} flex items-center justify-center text-sm font-bold disabled:opacity-30`

  return (
    <Panel className={className}>
      <div className="flex flex-col items-center py-3">
        <div className="flex items-baseline gap-1 mb-3">
          <span data-testid="ruler-value" className={`text-3xl font-bold font-timer ${c.text}`}>{shown}</span>
          <span className="text-sm text-ink-muted font-timer">s</span>
        </div>

        <div className="relative w-full">
          <div
            className="fill-scope absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-[3px] rounded-full z-20 opacity-70"
            style={{ backgroundColor: c.css }}
          />

          <div className="absolute left-0 top-0 bottom-0 w-8 bg-linear-to-r from-page to-transparent z-10 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-8 bg-linear-to-l from-page to-transparent z-10 pointer-events-none" />

          <div
            ref={scrollRef}
            onScroll={handleScroll}
            // A finger on the ruler takes over from a −/+ scroll
            onPointerDown={release}
            onTouchStart={release}
            data-testid="seconds-ruler"
            className="overflow-x-auto"
            style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}
          >
            <div className="flex items-end" style={{ height: 52, paddingLeft: '50%', paddingRight: '50%' }}>
              {Array.from({ length: totalTicks }, (_, i) => {
                const tickValue = min + i
                const isActive = tickValue <= shown
                const isMajor = tickValue % 10 === 0
                const isMid = tickValue % 5 === 0 && !isMajor
                return (
                  <div
                    key={tickValue}
                    className="flex flex-col items-center justify-end shrink-0"
                    style={{ width: RULER_TICK_W, height: '100%' }}
                  >
                    {isMajor && (
                      <span
                        className={`text-[8px] font-timer mb-1 select-none ${isActive ? `${c.text} opacity-80` : 'text-ink-muted/60'}`}
                      >
                        {tickValue}
                      </span>
                    )}
                    <div
                      className="rounded-full"
                      style={{
                        width: 4,
                        height: isMajor ? 28 : isMid ? 20 : 14,
                        backgroundColor: isActive ? c.css : 'var(--color-surface)',
                        boxShadow: isActive ? `0 0 6px color-mix(in srgb, ${c.css} 30%, transparent)` : 'none',
                      }}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={() => nudge(-1)}
            disabled={value <= min}
            aria-label={`${label}: meno un secondo`}
            className={button}
          >
            −
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={() => nudge(1)}
            disabled={value >= max}
            aria-label={`${label}: più un secondo`}
            className={button}
          >
            +
          </motion.button>
        </div>
      </div>
    </Panel>
  )
}
