import { useRef, type KeyboardEvent } from 'react'
import { FEELINGS, type Feeling } from '../../utils/feelings'

/**
 * "Come ti senti?": five chips, one picked (a radiogroup: the arrows move
 * the pick and the focus). The end of a session and "Registra a mano".
 */
export default function FeelingPicker({
  value,
  onChange,
  title,
  labelId = 'feeling-label',
}: {
  value: Feeling
  onChange: (feeling: Feeling) => void
  title: string
  labelId?: string
}) {
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([])

  function handleChipKey(e: KeyboardEvent, index: number) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (index + step + FEELINGS.length) % FEELINGS.length
    onChange(FEELINGS[next].value)
    chipRefs.current[next]?.focus()
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 id={labelId} className="text-center font-poster text-[22px] leading-tight">
        {title}
      </h3>
      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-5 gap-1.5">
        {FEELINGS.map((f, i) => {
          const selected = value === f.value
          return (
            <button
              key={f.value}
              ref={(el) => {
                chipRefs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(f.value)}
              onKeyDown={(e) => handleChipKey(e, i)}
              className={`flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-line px-0.5 pt-2.5 pb-2 transition-[translate,box-shadow] duration-[120ms] ease-out motion-reduce:transition-none focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet ${
                selected
                  ? '-translate-x-0.5 -translate-y-0.5 bg-pastel-butter shadow-[3px_3px_0_var(--color-shadow)]'
                  : 'bg-surface'
              }`}
            >
              <span aria-hidden="true" className="text-[26px] leading-none">{f.emoji}</span>
              <span className={`text-xs ${selected ? 'font-extrabold' : 'font-semibold'}`}>{f.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
