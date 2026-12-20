import type { Ref } from 'react'
import Button from '../ui/Button'
import OneLineLabel from '../ui/OneLineLabel'

interface Props {
  ref?: Ref<HTMLDivElement>
  hasExercises: boolean
  hasGuide: boolean
  /** How long the exercises take: "~55′" */
  duration: string
  exerciseCount: number
  /** Index of the exercise an interrupted run would resume from */
  resumeIndex: number | null
  isDone: boolean
  onStart: () => void
  onRestart: () => void
  onResume: () => void
  onMarkDone: () => void
}

/**
 * Fixed bottom CTA: start, resume/restart an interrupted run, or — for
 * sessions with nothing to time — mark the session done.
 */
export default function SessionActionBar({
  ref,
  hasExercises,
  hasGuide,
  duration,
  exerciseCount,
  resumeIndex,
  isDone,
  onStart,
  onRestart,
  onResume,
  onMarkDone
}: Props) {
  return (
    <div
      ref={ref}
      data-testid="session-action-bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-page px-5 pt-3.5 pb-safe-[14px]"
    >
      <div className="mx-auto max-w-lg">
        {hasExercises && resumeIndex != null ? (
          // Two buttons side by side, with less padding than one alone: both
          // labels stay whole down to 320px, "· 2/7" shows from ~375
          <div className="flex gap-3">
            <Button variant="ghost" size="lg" className="flex-1 whitespace-nowrap px-4!" onClick={onRestart}>
              Ricomincia
            </Button>
            <Button variant="primary" size="lg" className="flex-[2] px-4!" onClick={onResume}>
              <OneLineLabel main="▶ Riprendi" extra={`· ${resumeIndex + 1}/${exerciseCount}`} />
            </Button>
          </div>
        ) : hasExercises ? (
          <Button variant="primary" size="lg" fullWidth onClick={onStart}>
            <OneLineLabel main={`▶ ${hasGuide ? 'Avvia esercizi' : 'Inizia allenamento'}`} extra={`· ${duration}`} />
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={isDone}
            onClick={onMarkDone}
            className="whitespace-nowrap narrow:px-4"
          >
            {isDone ? '✓ Sessione completata' : '✓ Segna come completata'}
          </Button>
        )}
      </div>
    </div>
  )
}
