import type { ReactNode } from 'react'
import MuteButton from '../ui/MuteButton'
import IconButton from '../ui/IconButton'

/**
 * Top row of an exercise screen: × (leaves the run), a short mono label in
 * the middle ("Settimana 2", "Recupero"), the audio button.
 */
export function StageHeader({
  onClose,
  label,
  labelClassName = 'text-xs',
}: {
  onClose: () => void
  label?: ReactNode
  labelClassName?: string
}) {
  return (
    <div className="flex items-center justify-between">
      <IconButton onClick={onClose} aria-label="Chiudi">
        <svg width="20" height="20" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
        </svg>
      </IconButton>
      {label != null && (
        <p className={`font-mono font-bold uppercase tracking-[0.14em] ${labelClassName}`} data-testid="stage-label">
          {label}
        </p>
      )}
      <MuteButton variant="blob" />
    </div>
  )
}

/** The bottom action bar of an exercise screen; `hidden` keeps its space */
export function StageActionBar({ hidden = false, children }: { hidden?: boolean; children: ReactNode }) {
  return (
    <div
      className={`flex shrink-0 items-center gap-3 rounded-t-[32px] border-t-2 border-line bg-surface px-5 pt-[18px] pb-safe-[34px] narrow:gap-2 tiny:pt-3 tiny:pb-safe-[14px] ${
        hidden ? 'invisible' : ''
      }`}
    >
      {children}
    </div>
  )
}

const TITLE = 'mx-auto min-h-11 max-w-[310px] text-center font-poster text-[26px] leading-[1.3] tiny:text-[22px] tiny:leading-[1.25] [text-wrap:balance]'

/** The exercise name; with `onOpenInfo` a button (dashed underline) that opens its info */
export function StageTitle({ title, onOpenInfo }: { title: string; onOpenInfo?: () => void }) {
  return onOpenInfo ? (
    <button
      type="button"
      onClick={onOpenInfo}
      aria-label={`Info esercizio: ${title}`}
      className={`${TITLE} cursor-pointer underline decoration-ink decoration-dashed decoration-2 underline-offset-[7px] transition-opacity duration-[120ms] active:opacity-70 motion-reduce:transition-none focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet`}
      style={{ overflowWrap: 'anywhere' }}
    >
      {title}
    </button>
  ) : (
    <h1 className={TITLE} style={{ overflowWrap: 'anywhere' }}>
      {title}
    </h1>
  )
}
