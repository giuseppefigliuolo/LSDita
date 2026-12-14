import { anxietyBand, FALL_LEVELS } from '../../utils/fallLadder'
import { ANXIETY_TONES } from '../../styles/tones'
import { RADIUS } from '../../styles/tokens'

/** "ansia 4", coloured by its band */
export function AnxietyChip({ anxiety }: { anxiety: number }) {
  const tone = ANXIETY_TONES[anxietyBand(anxiety)]
  return (
    <span
      className="inline-block whitespace-nowrap border-[2px] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
      style={{ backgroundColor: tone.bg, color: tone.text, borderColor: tone.border, borderRadius: RADIUS.pill }}
    >
      ansia {anxiety}
    </span>
  )
}

/**
 * The seven rungs in a row: the ones already fallen from filled, the one
 * to fall from next ringed in gold.
 */
export function FallRungs({ next, best }: { next: number; best: number }) {
  return (
    <ol className="flex gap-1" aria-label="La scala" data-testid="fall-rungs">
      {FALL_LEVELS.map(({ level, title }) => {
        const isNext = level === next
        const reached = level <= best
        return (
          <li
            key={level}
            aria-label={`Livello ${level}, ${title}${isNext ? ': il prossimo' : reached ? ': fatto' : ''}`}
            aria-current={isNext ? 'step' : undefined}
            className={`flex size-8 items-center justify-center rounded-[9px] border-2 font-mono text-[13px] font-bold ${
              isNext
                ? 'border-plum bg-mustard text-plum shadow-[2px_2px_0_var(--color-plum)]'
                : reached
                  ? 'border-plum bg-plum text-paper'
                  : 'border-dashed border-plum-muted text-plum-muted'
            }`}
          >
            {level}
          </li>
        )
      })}
    </ol>
  )
}
