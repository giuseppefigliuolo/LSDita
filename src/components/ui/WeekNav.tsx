/**
 * ‹ › beside the week's title on Home: back to the weeks gone by (to write
 * down a session done without the phone), up to the week under way. No
 * weeks to come.
 */
export default function WeekNav({ week, current, onChange }: { week: number; current: number; onChange: (week: number) => void }) {
  const button =
    'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-line bg-surface text-ink shadow-[2px_2px_0_var(--color-shadow)] transition-[translate,box-shadow] duration-100 active:translate-[2px] active:shadow-none disabled:cursor-default disabled:opacity-30 disabled:shadow-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet'
  return (
    <div role="group" aria-label="Settimane" className="flex shrink-0 items-center gap-2" data-testid="week-nav">
      <button type="button" className={button} aria-label="Settimana precedente" disabled={week <= 1} onClick={() => onChange(week - 1)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>
      <button type="button" className={button} aria-label="Settimana successiva" disabled={week >= current} onClick={() => onChange(week + 1)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    </div>
  )
}
