import PosterPill from '../ui/PosterPill'
import Sunburst from '../ui/Sunburst'
import ExerciseDescription from '../ui/ExerciseDescription'
import type { DayIntensity } from '../../types'
import { COLOR, tint } from '../../styles/tokens'

const intensityLabels: Record<DayIntensity, string> = {
  alta: 'Dita: alta',
  media: 'Dita: media',
  bassa: 'Dita: bassa'
}

const SUN_STYLE = {
  background: `radial-gradient(circle at 36% 34%, ${tint(COLOR.pastelButter, 50)} 0 20%, ${COLOR.pastelButter} 21%)`,
  boxShadow:
    `3px 3px 0 ${COLOR.shadow}, 0 0 0 12px color-mix(in srgb, ${COLOR.paper} 30%, transparent), 0 0 0 24px color-mix(in srgb, ${COLOR.paper} 14%, transparent)`
}

/** Poster-style session header: type, title, chips and description */
export default function HeroCard({
  typeLabel,
  title,
  description,
  exerciseCount,
  durationLabel,
  lastDuration,
  intensity
}: {
  typeLabel: string
  title: string
  description: string
  /** null hides the chip (sessions that are mostly read, not timed) */
  exerciseCount: number | null
  durationLabel: string
  /** How long the session took the last time it was done to the end: "48′" */
  lastDuration?: string
  intensity?: DayIntensity
}) {
  return (
    <div className="overflow-hidden rounded-3xl border-2 border-line bg-surface shadow-[4px_4px_0_var(--color-shadow)]">
      <div className="night-card relative isolate flex flex-col gap-3 overflow-hidden border-b-2 border-line bg-pastel-lavender px-5 pt-[22px] pb-5">
        <Sunburst
          ray={COLOR.rayLavender}
          base={COLOR.pastelLavender}
          size={420}
          center={{ right: 60, top: 60 }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[28px] top-[28px] size-[64px] rounded-full border-2 border-line"
          style={SUN_STYLE}
        />
        <p className="night-eyebrow relative font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
          {typeLabel}
        </p>
        <h2 className="relative max-w-[230px] font-poster text-[34px] leading-[1.05]">
          {title}
        </h2>
        <div className="relative flex flex-wrap gap-2">
          {exerciseCount != null && <PosterPill>{exerciseCount} esercizi</PosterPill>}
          <PosterPill>{durationLabel}</PosterPill>
          {lastDuration && (
            <span data-testid="last-duration">
              <PosterPill>l&apos;ultima volta {lastDuration}</PosterPill>
            </span>
          )}
          {intensity && <PosterPill>{intensityLabels[intensity]}</PosterPill>}
        </div>
      </div>
      <p className="px-5 pt-4 pb-5 text-[15px] leading-[1.55] text-ink-soft [text-wrap:pretty]">
        <ExerciseDescription text={description} />
      </p>
    </div>
  )
}
