import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Limb } from '../../types'
import type { Side } from '../../utils/sides'
import { getExerciseColor, stageStyle } from '../../utils/exerciseColors'
import SetBar from './SetBar'
import SideMarker from './SideMarker'
import { StageActionBar, StageHeader, StageTitle } from './StageChrome'

export type SetTone = 'warmup' | 'work' | 'rest'

interface SetStageProps {
  /** The state, and its colour: warm-up yellow, work set orange, rest mint */
  tone: SetTone
  /** The exercise's place in the session: its colour (peach, mint, sage, butter, lavender) paints the page and the rays */
  exerciseIndex: number
  onClose: () => void
  /** The mono label at the top: "Settimana 2", "Recupero" */
  headerLabel?: string
  /** The exercise name under the header; a rest has `top` in its place */
  title?: string
  onOpenInfo?: () => void
  /** In place of the title: the saved set during a rest */
  top?: ReactNode
  /** The set bar under the title */
  bar?: { total: number; current: number; warmup?: { total: number; current: number }; label: string }
  /** Re-keys the centre so it fades in on every set / phase change */
  contentKey: string
  /** The centre: the reps and the weight, or the rest's time */
  children: ReactNode
  /** Under the centre, above the action bar, away from the numbers ("Salta riscaldamento") */
  bottom?: ReactNode
  actions: ReactNode
  actionsHidden?: boolean
  /** One-sided lift: the side working now (or next, in a rest) */
  side?: Side | null
  limb?: Limb
  /** Raises the side marker (half of it, see SideMarker) to line it up with the big number */
  markerLift?: number
}

/**
 * The screen of a set of a lift (warm-up or work) and of the rest after it:
 * one question each, the state's colour saying which (the numbers, the bar).
 * The page in the exercise's colour, its rays kept off the middle, the header, the name and the set bar, the centre,
 * the action bar.
 */
export default function SetStage({
  tone,
  exerciseIndex,
  onClose,
  headerLabel,
  title,
  onOpenInfo,
  top,
  bar,
  contentKey,
  children,
  bottom,
  actions,
  actionsHidden = false,
  side = null,
  limb = 'hand',
  markerLift = 0,
}: SetStageProps) {
  return (
    <div
      className="set-stage relative isolate flex min-h-0 w-full flex-1 flex-col self-stretch overflow-hidden text-ink"
      data-tone={tone}
      data-color={getExerciseColor(exerciseIndex).name}
      data-testid="set-stage"
      style={stageStyle(getExerciseColor(exerciseIndex))}
    >
      <div aria-hidden="true" className="set-rays pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <span />
      </div>
      <div className="flex flex-col gap-[18px] px-5 pt-14 short:pt-7 ios-app:pt-5 tiny:gap-2.5 tiny:pt-3">
        <StageHeader
          onClose={onClose}
          label={headerLabel}
          labelClassName={`text-[11px] ${tone === 'rest' ? 'text-[var(--state-ink)]' : 'text-ink-muted'}`}
        />
        {top}
        {title != null && (
          <div className="flex flex-col gap-3.5 tiny:gap-2">
            <StageTitle title={title} onOpenInfo={onOpenInfo} />
            {bar && <SetBar {...bar} />}
          </div>
        )}
      </div>

      {/* On a short phone the centre never spills onto what is under it: at worst this part scrolls */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center short:overflow-x-hidden short:overflow-y-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={contentKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            // Safe centring: content taller than the room starts under the title instead of spilling over it
            className="flex min-h-0 w-full flex-1 flex-col items-center justify-center-safe py-5 short:flex-[1_0_auto] short:py-3 tiny:py-2"
          >
            {children}
          </motion.div>
        </AnimatePresence>
        <SideMarker side={side} limb={limb} lift={markerLift} />
        {bottom && <div className={`flex w-full shrink-0 justify-center pb-6 short:pb-3 ${actionsHidden ? 'invisible' : ''}`}>{bottom}</div>}
      </div>

      <StageActionBar hidden={actionsHidden}>{actions}</StageActionBar>
    </div>
  )
}

/** One line under the weight: "Volta scorsa 24 kg × 10", "Poi: 7,5 kg × 10–12" */
export function ContextLine({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <p
      className="max-w-full truncate px-5 text-center font-sans text-[15px] font-semibold text-ink-muted"
      data-testid={testId}
    >
      {children}
    </p>
  )
}

/** "Salta riscaldamento →": small, dashed, out of the numbers' way */
export function SkipWarmupPill({ onClick }: { onClick: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-line bg-transparent px-3.5 py-[7px] font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink-muted before:absolute before:-inset-y-2 before:inset-x-0 before:content-[''] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
    >
      Salta riscaldamento
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="13 6 19 12 13 18" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    </motion.button>
  )
}

/** "Dischi": the plates for the kilos, on barbell lifts */
export function PlatesPill({ onClick }: { onClick: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      onClick={onClick}
      className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-line bg-surface px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-ink shadow-[2px_2px_0_var(--color-shadow)] before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
      Dischi
    </motion.button>
  )
}
