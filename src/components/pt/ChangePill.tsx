import type { WeekChange } from '../../utils/weekReport'

/** Fill per direction; the sign in the text says it too, so it never rests on colour alone */
const TONE: Record<WeekChange['tone'], string> = {
  up: 'bg-pastel-sage text-green-ink',
  down: 'bg-pastel-peach text-poster-red-ink',
  same: 'bg-cream text-plum-soft',
  new: 'bg-pastel-lavender text-plum-soft',
}

/**
 * How a lift went against the last time: "+2,5 kg", "−1 rep", "=" or, the
 * first time, "prima volta". Kilos first, then reps (see describeChange).
 */
export default function ChangePill({ change, className = '' }: { change: WeekChange; className?: string }) {
  const label = change.tone === 'new' ? 'prima volta' : change.label
  return (
    <span
      data-testid="change-pill"
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border-[1.5px] border-plum px-2 py-0.5 font-mono text-[11px] font-bold leading-4 ${TONE[change.tone]} ${className}`}
    >
      {change.tone === 'same' ? (
        <>
          <span aria-hidden="true">=</span>
          <span className="sr-only">come l&apos;ultima volta</span>
        </>
      ) : (
        label
      )}
    </span>
  )
}
