import { gradeTone } from '../../utils/climbGrades'
import { COLOR, posterOutline, RADIUS } from '../../styles/tokens'

function MountainIcon({ size = 10 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 20 9 7l4 7 3-4 6 10z" />
    </svg>
  )
}

/** Hardest send of the day, or a mountain when the day only had projects */
export default function GradeChip({ grade, size = 'sm' }: { grade: string | null; size?: 'sm' | 'md' }) {
  const tone = grade ? gradeTone(grade) : null
  return (
    <span
      className={`inline-flex items-center justify-center border-plum font-mono font-bold leading-none ${
        size === 'md' ? 'h-6 min-w-9 border-2 px-1.5 text-[13px]' : 'h-[15px] min-w-[26px] border-[1.5px] px-[3px] text-[10px]'
      }`}
      style={{
        borderRadius: RADIUS.pill,
        backgroundColor: tone?.bg ?? COLOR.sand,
        color: tone?.text ?? COLOR.plum,
        textShadow: tone ? posterOutline(1, size === 'md' ? 1.5 : 1) : undefined,
      }}
    >
      {grade ?? <MountainIcon size={size === 'md' ? 13 : 10} />}
    </span>
  )
}
