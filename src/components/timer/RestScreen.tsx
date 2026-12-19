import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { Limb } from '../../types'
import type { Side } from '../../utils/sides'
import type { NextUp } from '../../utils/nextUp'
import { useSettingsStore } from '../../store/useSettingsStore'
import { formatRest, spokenRest } from '../../utils/restClock'
import SetStage from './SetStage'

interface RestScreenProps {
  onClose: () => void
  /** The exercise's place in the session: the page keeps its colour */
  exerciseIndex: number
  /**
   * The set just done, one line: the lift's name (cut short when long) and
   * the set, always whole ("serie 3 · +15 kg × 7"); with `onEdit` a pencil
   * opens it for changes
   */
  saved?: SavedSet
  remaining: number
  total: number
  /** Paused: the header says so */
  paused?: boolean
  /** Adds 30 seconds ("+30 secondi" under the bar) */
  onExtend?: () => void
  /** Under "+30 secondi": "Ho finito" on an exercise that can end early */
  extra?: ReactNode
  /** What comes after the rest; null: the session is over */
  next: NextUp | null
  /** Re-keys the centre (a new rest fades in) */
  contentKey: string
  actions: ReactNode
  actionsHidden?: boolean
  /** One-sided lift: the side coming next */
  side?: Side | null
  limb?: Limb
}

export interface SavedSet {
  name: string
  text: string
  onEdit?: () => void
}

/** Size of the time by how wide it gets at its start ("45", "150"/"2:30", "10:00"), so it doesn't jump as it counts down */
const TIME_SIZE = {
  short: 'text-[120px] short:text-[104px] tiny:text-[92px] narrow:text-[100px]',
  wide: 'text-[104px] short:text-[92px] tiny:text-[80px] narrow:text-[84px]',
  widest: 'text-[88px] short:text-[80px] tiny:text-[68px] narrow:text-[72px]',
} as const

/**
 * The rest between sets of a lift: how long is left, and what to pick up
 * next. Under the header the set just saved, one line to correct; in the
 * middle the time in mint with a bar that empties; then "+30 secondi" and
 * the "Dopo" card.
 */
export default function RestScreen({
  onClose,
  exerciseIndex,
  saved,
  remaining,
  total,
  paused = false,
  onExtend,
  extra,
  next,
  contentKey,
  actions,
  actionsHidden,
  side,
  limb,
}: RestScreenProps) {
  const restClock = useSettingsStore((s) => s.restClock)
  const shown = formatRest(remaining, total, restClock)
  const spoken = spokenRest(remaining, total, restClock)
  const widest = formatRest(total, total, restClock).length
  // Once a second, like the time: the bar's 1s transition fills the gap
  const left = total > 0 ? Math.min(1, Math.max(0, Math.ceil(remaining) / total)) : 0

  return (
    <SetStage
      tone="rest"
      exerciseIndex={exerciseIndex}
      onClose={onClose}
      headerLabel={paused ? 'In pausa' : 'Recupero'}
      top={saved && <SavedSetRow {...saved} />}
      contentKey={contentKey}
      actions={actions}
      actionsHidden={actionsHidden}
      side={side}
      limb={limb}
      markerLift={180}
    >
      <div className="flex flex-1 flex-col items-center justify-center">
        <span
          role="timer"
          aria-live="off"
          aria-label={`Recupero, ${spoken}`}
          // The clock's monospace, like every timer: the digits don't jump as they change
          className={`block font-clock font-black italic leading-[0.95] tracking-[-0.02em] text-[var(--state-ink)] tabular-nums ${TIME_SIZE[widest >= 5 ? 'widest' : widest >= 3 ? 'wide' : 'short']}`}
        >
          {shown}
        </span>
        <div
          className="mt-4 h-2 w-[220px] overflow-hidden rounded-full border-[1.5px] border-line bg-surface tiny:mt-2.5"
          aria-hidden="true"
          data-testid="rest-bar"
        >
          <div
            className="h-full rounded-full bg-[var(--state-ink)] transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
            style={{ width: `${left * 100}%` }}
          />
        </div>
        {onExtend && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onExtend}
            aria-label="Aggiungi 30 secondi di recupero"
            className="mt-6 inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-line bg-transparent px-5 font-sans text-[15px] font-extrabold text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet tiny:mt-3"
          >
            +30 secondi
          </motion.button>
        )}
        {extra && <div className="mt-3">{extra}</div>}
      </div>
      <NextCard next={next} />
    </SetStage>
  )
}

/** "✓ Trazioni serie 3 · +15 kg × 7 ✎": the set just saved, one line */
function SavedSetRow({ name, text, onEdit }: SavedSet) {
  return (
    <div className="flex min-h-11 items-center justify-center gap-2 px-2" data-testid="last-set">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--state-ink)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
        <polyline points="20 6 9 17 4 12" />
      </svg>
      <p className="flex min-w-0 font-sans text-sm font-bold text-ink-muted">
        <span className="truncate">{name}</span>
        <span className="shrink-0 whitespace-pre"> {text}</span>
      </p>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label="Modifica serie salvata"
          className="-m-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted focus-visible:outline-3 focus-visible:outline-offset-[-4px] focus-visible:outline-violet"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
          </svg>
        </button>
      )}
    </div>
  )
}

/** "Dopo": the exercise to pick up next, its set, and its kilos × reps */
function NextCard({ next }: { next: NextUp | null }) {
  return (
    <section
      className="mx-5 w-[calc(100%-40px)] max-w-[360px] shrink-0 rounded-[22px] border-2 border-poster-red bg-surface-raised px-[18px] pt-3.5 pb-4 shadow-[5px_5px_0_var(--color-shadow)] tiny:py-2.5"
      data-testid="next-card"
      aria-label="Dopo"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-poster-red-ink">Dopo</p>
        {next && <p className="truncate font-sans text-[13px] font-bold text-ink-muted">{next.step}</p>}
      </div>
      <p className="mt-1 line-clamp-2 font-sans text-[21px] font-extrabold leading-tight text-ink tiny:line-clamp-1 tiny:text-lg">
        {next ? next.name : 'Fine allenamento'}
      </p>
      {next && (next.kg || next.reps) && (
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 leading-none" data-testid="next-numbers">
          {next.kg && <span className="font-poster text-[30px] text-ink tiny:text-[26px]">{next.kg} kg</span>}
          {next.reps && (
            <span className="font-poster text-[30px] text-poster-red tiny:text-[26px]">
              {next.kg ? `× ${next.reps}` : next.reps}
            </span>
          )}
          {!next.kg && next.reps && <span className="font-sans text-sm font-bold text-ink-muted">ripetizioni</span>}
          {next.qualifier && <span className="font-sans text-sm font-bold text-ink-muted">{next.qualifier}</span>}
        </p>
      )}
    </section>
  )
}
