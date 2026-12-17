import PosterPill from '../ui/PosterPill'
import type { Exercise } from '../../types'
import { getExerciseColor } from '../../utils/exerciseColors'
import { getExerciseTechLine, getExerciseVolume } from '../../utils/exerciseLabels'

/** Numbered stop on the session's exercise path */
export default function ExerciseRow({
  exercise,
  index,
  onTap,
  jumpsetWith,
  lastTime,
}: {
  exercise: Exercise
  index: number
  onTap: () => void
  /** Name of the other exercise of its jumpset */
  jumpsetWith?: string
  /** Last logged session of the lift, already worded ("85 kg × 8 · 8 · 6") */
  lastTime?: string
}) {
  return (
    <button
      type="button"
      onClick={onTap}
      className="flex w-full min-h-11 cursor-pointer items-center gap-3.5 py-2.5 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
    >
      <span
        aria-hidden="true"
        className="fill-scope relative flex size-[46px] shrink-0 items-center justify-center rounded-full border-2 border-line font-poster text-xl leading-none"
        style={{ backgroundColor: getExerciseColor(index).bg }}
      >
        {index + 1}
        {jumpsetWith && (
          <span className="absolute -right-1.5 -bottom-1 rounded-full border-[1.5px] border-line bg-mustard px-1 py-px font-mono text-[9px] font-bold leading-none">
            JS
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-extrabold leading-tight">
          {exercise.name}
        </span>
        <span className="mt-0.5 block text-[13px] text-ink-muted">
          {getExerciseTechLine(exercise)}
        </span>
        {jumpsetWith && (
          <span className="mt-0.5 block text-[12px] font-bold text-violet">
            ⇄ jumpset con {jumpsetWith}
          </span>
        )}
        {exercise.alternative && (
          <span className="mt-0.5 block text-[12px] font-bold text-ink-soft">
            oppure {exercise.alternative.name} · {getExerciseVolume(exercise.alternative)}
          </span>
        )}
        {lastTime && (
          <span className="mt-0.5 block font-mono text-[11px] text-brown">
            Volta scorsa: {lastTime}
          </span>
        )}
      </span>
      <PosterPill className="text-sm">{getExerciseVolume(exercise)}</PosterPill>
    </button>
  )
}
