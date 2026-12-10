import { useState } from 'react'
import Card from '../ui/Card'
import Button from '../ui/Button'

export default function WeekPicker({
  durationWeeks,
  openEnded = false,
  currentWeek,
  activeWeek,
  onChange
}: {
  durationWeeks: number
  /** The program goes on after its last week: the weeks past it show up as they come */
  openEnded?: boolean
  /** null = computed from the start date */
  currentWeek: number | null
  /**
   * Given, the week picked becomes this week and the next ones follow by
   * themselves (the start date moves): the active week is the one lit up
   */
  activeWeek?: number
  onChange: (week: number | null) => void
}) {
  const movesStart = activeWeek != null && currentWeek == null
  // Past the end of an open-ended card the week under way gets its own button
  const shown = openEnded && movesStart ? Math.max(durationWeeks, activeWeek) : durationWeeks
  // Many weeks (an open-ended card far past its end) make a long grid: it
  // closes to one line with the week under way, and opens with a tap
  const collapsible = shown > 12
  const [open, setOpen] = useState(!collapsible)
  const expanded = !collapsible || open
  const active = movesStart ? activeWeek : currentWeek
  return (
    <Card>
      <div className={`flex items-center justify-between ${expanded ? 'mb-3' : ''}`}>
        <div className="min-w-0 flex-1">
          {collapsible ? (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="week-picker-grid"
              className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
            >
              <span className="text-sm font-medium text-plum">
                Settimana attiva{active != null && <span className="font-timer font-bold text-poster-red-ink"> · {active}</span>}
              </span>
              <span className="shrink-0 text-xs font-bold text-plum underline underline-offset-2">
                {open ? 'Chiudi' : `Mostra tutte (${shown})`}
              </span>
            </button>
          ) : (
            <p className="text-sm font-medium text-plum">Settimana attiva</p>
          )}
          <p className={`text-xs text-brown ${expanded ? '' : 'hidden'}`}>
            {movesStart
              ? 'Tocca una settimana per ripartire da lì: poi avanza da sola ogni 7 giorni'
              : currentWeek == null
                ? 'Automatica in base alla data di inizio'
                : 'Manuale — sovrascrive il calcolo automatico'}
          </p>
        </div>
        {currentWeek != null && (
          <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
            Auto
          </Button>
        )}
      </div>
      <div id="week-picker-grid" className={`grid grid-cols-4 gap-2 ${expanded ? '' : 'hidden'}`} data-testid="week-picker">
        {Array.from({ length: shown }, (_, i) => i + 1).map((week) => {
          const isActive = movesStart ? activeWeek === week : currentWeek === week
          return (
            <button
              key={week}
              aria-pressed={isActive}
              onClick={() => onChange(week)}
              className={`h-10 rounded-lg border-2 text-sm font-bold font-timer transition-colors ${
                isActive
                  ? 'border-poster-red bg-poster-red/10 text-poster-red-ink'
                  : 'border-plum bg-cream text-plum hover:border-poster-red/40'
              }`}
            >
              {week}
            </button>
          )
        })}
      </div>
      {openEnded && expanded && (
        <p className="mt-3 text-xs text-brown">
          Dopo la settimana {durationWeeks} la scheda continua: ogni settimana ripete l&apos;ultima, finché non arriva
          quella nuova.
        </p>
      )}
    </Card>
  )
}
