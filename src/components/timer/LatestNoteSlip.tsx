import { useMemo } from 'react'
import { useWorkoutStore } from '../../store/useWorkoutStore'
import { allNotesLabel, latestExerciseNote, noteDateLabel } from '../../utils/exerciseNotes'
import { COLOR } from '../../styles/tokens'

interface LatestNoteSlipProps {
  exerciseId: string
  onOpen: () => void
  className?: string
}

/**
 * The last note written for the exercise, in sight without opening the notes
 * sheet: a paper slip with its date, two lines at most. Tapping it opens the
 * sheet. Nothing when the exercise has no notes.
 */
export default function LatestNoteSlip({ exerciseId, onOpen, className = '' }: LatestNoteSlipProps) {
  const notes = useWorkoutStore((s) => s.exerciseNotes)
  const latest = useMemo(() => latestExerciseNote(notes, exerciseId), [notes, exerciseId])
  if (!latest) return null

  const date = noteDateLabel(latest.note.date)
  const more = allNotesLabel(latest.count)

  return (
    <button
      type="button"
      onClick={onOpen}
      data-testid="latest-note-slip"
      aria-label={`Ultima nota${date ? ` del ${date}` : ''}: ${latest.note.text}. Apri ${more}`}
      className={`flex w-full min-h-11 -rotate-1 cursor-pointer flex-col gap-1.5 rounded-[16px] border-2 border-line bg-surface px-3.5 py-2.5 text-left text-ink shadow-[3px_3px_0_var(--color-shadow)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet ${className}`}
    >
      <span className="flex items-start gap-2.5" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke={COLOR.line} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
          <path d="M4 3h8l4 4v10H4z" />
          <path d="M12 3v4h4" />
          <path d="M7 11h6M7 14h4" />
        </svg>
        <span className="line-clamp-2 min-w-0 text-sm leading-snug [overflow-wrap:anywhere]" data-testid="latest-note-text">
          {date && <span className="font-mono text-xs font-bold uppercase tracking-[0.06em]">{date} · </span>}
          {latest.note.text}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="inline-flex items-center gap-1 self-end font-mono text-[11px] font-bold underline decoration-2 underline-offset-2"
      >
        {more}
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </span>
    </button>
  )
}
