/** The logic and the looks shared by the set screens' controls (RepsControl, WeightControl, SetLogger) */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { clampKg } from '../../utils/setLog'

/** "80kg", "82,5", "82.5": the number in it; nothing to read keeps the kilos */
export function parseKg(raw: string): number | null {
  const number = raw.replace(',', '.').match(/-?\d+(?:\.\d+)?/)
  return number ? clampKg(Number(number[0])) : null
}

/** The whole reps typed ("8,5" is 8); nothing to read keeps them */
export function parseReps(raw: string): number | null {
  const number = raw.match(/\d+/)
  return number ? Math.min(99, Number(number[0])) : null
}

/**
 * A number that is both stepped with −/+ and typed in. While typing, the
 * field holds the raw text; it settles on blur, or when −/+ is tapped (the
 * step goes on top of what was typed). The ref is what the handlers read: a
 * tap on −/+ blurs the field after it stepped.
 */
export function useSteppedNumber({
  value,
  format,
  parse,
  onChange,
  step,
  min,
  max,
}: {
  value: number
  format: (n: number) => string
  /** The value typed in, or null when there's no number in it (the value stays) */
  parse: (raw: string) => number | null
  onChange: (n: number) => void
  step: number
  min: number
  max: number
}) {
  const [draft, setDraftState] = useState<string | null>(null)
  const draftRef = useRef<string | null>(null)
  const setDraft = (next: string | null) => {
    draftRef.current = next
    setDraftState(next)
  }
  /** The typed text as a value (null if there's none to read), the field back to showing the value */
  const settle = (): number | null => {
    const typed = draftRef.current
    setDraft(null)
    return typed != null && typed.trim() !== '' ? parse(typed) : null
  }
  const round = (n: number) => Math.round(n * 100) / 100

  // Hold −/+ to repeat: the latest value and step, read by the timer
  const latest = useRef({ value, step, onChange })
  useEffect(() => {
    latest.current = { value, step, onChange }
  })
  const bump = (sign: 1 | -1) => {
    const typed = settle()
    const { value: current, step: s, onChange: change } = latest.current
    const v = typed ?? current
    const next = Math.min(max, Math.max(min, round(v + sign * s)))
    latest.current.value = next
    change(next)
  }

  return {
    /** What the field shows: the typed text while typing, else the value */
    text: draft ?? format(value),
    bump,
    atMin: value <= min,
    atMax: value >= max,
    /** Spread on the <input> */
    field: {
      value: draft ?? format(value),
      onFocus: (e: React.FocusEvent<HTMLInputElement>) => {
        setDraft(format(value))
        e.target.select()
      },
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDraft(e.target.value),
      onBlur: () => {
        const typed = settle()
        if (typed != null) onChange(typed)
      },
      onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
      },
    },
  }
}


/** The big poster number of the set screens: the state's colour, a dark outline and drop */
export const BIG_NUMBER_STYLE: CSSProperties = {
  color: 'var(--state)',
  WebkitTextStroke: '3px var(--color-shadow)',
  textShadow: '6px 6px 0 var(--color-shadow)',
}

/** Round −/+ beside the numbers: no fill, a line border, the sign muted. `size` 44 or 36 (36 gets an invisible 44px hit area) */
export function roundStepClass(size: 44 | 36) {
  return `relative flex shrink-0 cursor-pointer touch-none select-none items-center justify-center rounded-full border-2 border-line bg-transparent text-ink-muted disabled:opacity-30 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
    size === 44 ? 'size-11' : 'size-9 before:absolute before:-inset-1 before:content-[""]'
  }`
}
