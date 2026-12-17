import Card from '../ui/Card'
import type { RestClock } from '../../types'

const OPTIONS: { value: RestClock; label: string; example: string }[] = [
  { value: 'minutes', label: 'Minuti', example: '2:30' },
  { value: 'seconds', label: 'Secondi', example: '150' },
]

/** Impostazioni › Timer: rest countdowns as "2:30" or "150" */
export default function RestClockPicker({
  value,
  onChange,
}: {
  value: RestClock
  onChange: (mode: RestClock) => void
}) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">Recuperi in</p>
          <p className="text-xs text-brown">Come contano i recuperi da un minuto in su</p>
        </div>
        <div role="radiogroup" aria-label="Recuperi in" className="flex shrink-0 gap-1.5">
          {OPTIONS.map((o) => {
            const active = value === o.value
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange(o.value)}
                className={`flex h-11 flex-col items-center justify-center rounded-lg border-2 px-2.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-poster-red bg-choice-picked text-choice-ink'
                    : 'border-line bg-choice text-ink hover:border-poster-red/40'
                }`}
              >
                {o.label}
                <span className={`font-timer text-[11px] font-bold ${active ? '' : 'text-choice-hint'}`}>{o.example}</span>
              </button>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
