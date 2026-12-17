import { useRef, type ReactNode } from 'react'
import { formatShortWeekdayIT } from '../../utils/dateUtils'

/**
 * "Quando?": a chip per likely day (Ieri, Oggi…), one picked, then
 * "Altro giorno", which opens the phone's own date picker. Days after `max`
 * can't be picked. "Registra a mano" and the falls' log.
 */
export default function DayChips({
  chips,
  value,
  onChange,
  max,
  labelledBy,
}: {
  chips: { date: string; label: string }[]
  value: string
  onChange: (date: string) => void
  /** Latest day that can be picked (today) */
  max: string
  /** Id of the question's heading */
  labelledBy: string
}) {
  const dateInput = useRef<HTMLInputElement>(null)
  const otherDate = !chips.some((c) => c.date === value)
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <DateChip key={chip.date} selected={value === chip.date} onClick={() => onChange(chip.date)}>
          {chip.label}
        </DateChip>
      ))}
      <span className="relative">
        <DateChip selected={otherDate} onClick={() => dateInput.current?.showPicker?.()} tabIndex={-1} ariaHidden>
          📅 {otherDate ? formatShortWeekdayIT(value) : 'Altro giorno'}
        </DateChip>
        {/* Over the chip, see-through: a tap opens the phone's own date picker */}
        <input
          ref={dateInput}
          type="date"
          aria-label="Altro giorno"
          value={value}
          max={max}
          onClick={(e) => e.currentTarget.showPicker?.()}
          onChange={(e) => {
            const picked = e.target.value
            if (picked && picked <= max) onChange(picked)
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </span>
    </div>
  )
}

function DateChip({
  selected,
  onClick,
  children,
  tabIndex,
  ariaHidden,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
  tabIndex?: number
  ariaHidden?: boolean
}) {
  return (
    <button
      type="button"
      role={ariaHidden ? undefined : 'radio'}
      aria-checked={ariaHidden ? undefined : selected}
      aria-hidden={ariaHidden}
      tabIndex={tabIndex}
      onClick={onClick}
      className={`cursor-pointer whitespace-nowrap rounded-full border-2 border-line px-3.5 py-2 text-[14px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
        selected ? 'bg-pastel-butter font-extrabold shadow-[2px_2px_0_var(--color-shadow)]' : 'bg-surface font-semibold'
      }`}
    >
      {children}
    </button>
  )
}
