import type { Climb } from '../types'
import { RADIUS } from '../styles/tokens'
import { spokenGrade } from '../utils/spokenText'
import { ASCENT_TONES, formatAscent, gradeTone, type NewMax } from '../utils/climbGrades'
import PosterCelebration, { ProgressionChip } from './ui/PosterCelebration'

export interface Celebration extends NewMax {
  /** The climb as saved */
  climb: Climb
}

/**
 * "Allez! Nuovo MAX": full-screen moment after a save that beats the hardest
 * send. Tap anywhere (or Esc) to close; it also closes by itself.
 */
export default function NewMaxCelebration({
  celebration,
  onClose,
}: {
  celebration: Celebration
  onClose: () => void
}) {
  const { grade, previous, climb } = celebration
  const tone = gradeTone(grade)
  const ascent = ASCENT_TONES[climb.ascentType]
  const ascentLabel = formatAscent(climb.ascentType, climb.attempts)

  return (
    <PosterCelebration
      ariaLabel="Nuovo massimo"
      testId="new-max-celebration"
      announcement={`Allez! Nuovo massimo: ${grade}. ${climb.name}, ${ascentLabel}. Prima era ${previous}.`}
      speech={`Allez! Nuovo massimo, ${spokenGrade(grade)}`}
      tone={tone}
      tileLabel="MAX"
      tileValue={grade}
      heading="NUOVO MAX"
      title={climb.name}
      onClose={onClose}
    >
      <span
        className="fill-scope border-[2px] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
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
      <ProgressionChip from={previous} to={grade} testId="new-max-progression" />
    </PosterCelebration>
  )
}
