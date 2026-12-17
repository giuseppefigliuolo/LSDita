import { motion } from 'framer-motion'
import type { Exercise } from '../../types'
import { kgText } from '../../utils/plates'

interface WarmupFooterProps {
  exercise: Pick<Exercise, 'equipment'>
  /** The warm-up set's kilos (the ballast on weighted pull-ups, 0 = bodyweight) */
  kg: number
  /** Barbell lifts: opens the plates for the kilos */
  onShowPlates?: () => void
  /** Leaves the warm-up: the first real set starts */
  onSkip: () => void
}

/**
 * Under the reps of a warm-up set: the kilos to load, nothing to write (a
 * warm-up set isn't logged), and the way out of the warm-up.
 */
export default function WarmupFooter({ exercise, kg, onShowPlates, onSkip }: WarmupFooterProps) {
  const ballast = exercise.equipment === 'pull_up_bar'
  return (
    <div className="flex w-full flex-col items-center gap-3 px-5 narrow:px-3" data-testid="warmup-load">
      <div className="flex w-full max-w-[360px] items-stretch justify-center gap-3 narrow:gap-2">
        <p
          data-testid="warmup-kg"
          className="flex min-h-[60px] min-w-0 flex-1 items-center justify-center gap-2 rounded-[22px] border-2 border-line bg-surface px-4 shadow-[3px_3px_0_var(--color-shadow)]"
        >
          {ballast && kg <= 0 ? (
            <span className="font-poster text-[24px] leading-none text-ink">Corpo libero</span>
          ) : (
            <>
              <span className="font-clock italic font-black text-[30px] leading-none text-ink tabular-nums">
                {ballast ? '+' : ''}
                {kgText(kg)}
              </span>
              {' '}
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">kg</span>
            </>
          )}
        </p>
        {onShowPlates && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onShowPlates}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[22px] border-2 border-line bg-surface px-4 font-mono text-[12px] font-bold uppercase tracking-[0.1em] text-ink shadow-[3px_3px_0_var(--color-shadow)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
            Dischi
          </motion.button>
        )}
      </div>
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        onClick={onSkip}
        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 border-dashed border-line bg-surface/70 px-4 font-mono text-[12px] font-bold uppercase tracking-[0.1em] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
      >
        Salta riscaldamento
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="13 6 19 12 13 18" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </motion.button>
    </div>
  )
}
