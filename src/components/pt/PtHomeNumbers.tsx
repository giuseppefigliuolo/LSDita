interface PtHomeNumbersProps {
  /** Sessions finished, ever */
  completed: number
  /** Days in a row, e.g. "3g" */
  streak: string
  /** Sets logged in the program week under way */
  sets: number
}

/**
 * The coach's Home ends on three numbers in one compact paper card, split by
 * dashed lines. The week is in the pill at the top, not here.
 */
export default function PtHomeNumbers({ completed, streak, sets }: PtHomeNumbersProps) {
  return (
    <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] rounded-[20px] border-2 border-plum bg-paper text-plum">
      <Cell label="Completati" value={String(completed)} testId="completed-count" />
      <Cell label="Streak" value={streak} />
      <Cell label="Serie" srHint="questa settimana" value={String(sets)} testId="week-sets" />
    </div>
  )
}

function Cell({ label, value, srHint, testId }: { label: string; value: string; srHint?: string; testId?: string }) {
  return (
    <div data-testid={testId} className="min-w-0 border-dashed border-sand px-1 py-2.5 text-center not-first:border-l-2">
      <p className="whitespace-nowrap font-poster text-[24px] leading-none">{value}</p>
      <p className="mt-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-plum-muted">
        {label}
        {srHint && <span className="sr-only"> {srHint}</span>}
      </p>
    </div>
  )
}
