import { useState } from 'react'
import Card from '../ui/Card'
import { readThemeChoice, saveThemeChoice, type ThemeChoice } from '../../utils/theme'

const OPTIONS: { value: ThemeChoice; label: string; hint: string }[] = [
  { value: 'system', label: 'Sistema', hint: 'come il telefono' },
  { value: 'light', label: 'Chiaro', hint: 'giorno' },
  { value: 'dark', label: 'Notte', hint: 'buio' },
]

/** Impostazioni › Aspetto: follow the phone, or pin day or night */
export default function ThemePicker() {
  const [choice, setChoice] = useState<ThemeChoice>(readThemeChoice)
  const pick = (c: ThemeChoice) => {
    setChoice(c)
    saveThemeChoice(c)
  }
  return (
    <Card>
      <div className="flex flex-col gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">Tema</p>
          <p className="text-xs text-brown">Il tema notte tiene lo schermo scuro in sala e la sera</p>
        </div>
        <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-1.5">
          {OPTIONS.map((o) => {
            const active = choice === o.value
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => pick(o.value)}
                className={`flex h-11 flex-col items-center justify-center rounded-lg border-2 px-2 text-xs font-bold transition-colors ${
                  active
                    ? 'border-poster-red bg-choice-picked text-choice-ink'
                    : 'border-line bg-choice text-ink hover:border-poster-red/40'
                }`}
              >
                {o.label}
                <span className={`text-[11px] font-semibold ${active ? '' : 'text-choice-hint'}`}>{o.hint}</span>
              </button>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
