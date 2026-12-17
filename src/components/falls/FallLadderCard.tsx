import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import Button from '../ui/Button'
import { useFallStore } from '../../store/useFallStore'
import { useBenchmarkStore } from '../../store/useBenchmarkStore'
import { useToday } from '../../hooks/useToday'
import type { BenchmarkConfig } from '../../types'
import {
  bestFallLevel,
  describeAdvice,
  fallLevel,
  FALL_TEST_ID,
  FALLS_PER_LEVEL,
  fallTestPhase,
  formatFallSession,
  nextFallLevel,
  testFallLevel,
} from '../../utils/fallLadder'
import { getResult } from '../../utils/benchmarks'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import { RADIUS, SHADOW } from '../../styles/tokens'
import { AnxietyChip, FallRungs } from './FallParts'
import FallLogSheet from './FallLogSheet'

/**
 * "Scala del volo" in the lead session, under the section about the falls:
 * the level to fall from today and why (the program's rules), then
 * "Segna i voli". Once logged: how it went and the level for next time.
 */
export default function FallLadderCard({
  programId,
  benchmarks,
  weekNumber,
  date,
}: {
  programId: string
  benchmarks?: BenchmarkConfig
  weekNumber: number
  /** The session's day in a week gone by (Home ‹): the card is about that day, not today */
  date?: string
}) {
  const today = useToday()
  const day = date && date < today ? date : today
  const sessions = useFallStore((s) => s.sessions)
  const results = useBenchmarkStore((s) => s.results)
  const [logging, setLogging] = useState(false)

  const testLevel = testFallLevel(benchmarks, results, programId)
  const done = sessions.find((s) => s.date === day)
  const advice = nextFallLevel(sessions, done ? { testLevel } : { before: day, testLevel })
  const rung = fallLevel(advice.level)
  const phase = fallTestPhase(benchmarks, weekNumber)
  const test =
    phase && benchmarks
      ? { programId, phase, current: getResult(benchmarks, results, programId, phase.id, FALL_TEST_ID) }
      : null

  return (
    <section
      aria-labelledby="fall-card-title"
      className="night-card border-[2.5px] border-line bg-pastel-lavender px-4 py-3.5"
      style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
      data-testid="fall-ladder-card"
    >
      <p className="night-eyebrow font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Scala del volo</p>
      {done ? (
        <>
          <h3 id="fall-card-title" className="mt-0.5 font-poster text-[20px] leading-tight text-ink">
            {day === today ? 'Voli di oggi segnati' : `Voli del ${formatDayMonthIT(parseLocalDate(day))} segnati`}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-ink" data-testid="fall-done">
            <span>{formatFallSession(done)}</span>
            <AnxietyChip anxiety={done.anxiety} />
          </p>
          <p className="mt-2 text-sm text-ink" data-testid="fall-next-level">
            La prossima volta: <span className="font-extrabold">livello {advice.level}</span> · {rung.title}
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">{describeAdvice(advice)}</p>
        </>
      ) : (
        <>
          <h3 id="fall-card-title" className="mt-0.5 font-poster text-[20px] leading-tight text-ink" data-testid="fall-today-level">
            Livello {advice.level} · {rung.title}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-ink">{rung.detail}</p>
          <p className="mt-1 text-[13px] leading-snug text-ink-soft" data-testid="fall-why">
            {describeAdvice(advice)} {FALLS_PER_LEVEL} voli a questo livello, in strapiombo.
          </p>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <FallRungs next={advice.level} best={bestFallLevel(sessions)} />
        <Button size="sm" variant={done ? 'ghost' : 'accent'} onClick={() => setLogging(true)}>
          {done ? 'Correggi' : 'Segna i voli'}
        </Button>
      </div>

      <AnimatePresence>
        {logging && (
          <FallLogSheet day={day} initial={done} testLevel={testLevel} test={test} onClose={() => setLogging(false)} />
        )}
      </AnimatePresence>
    </section>
  )
}
