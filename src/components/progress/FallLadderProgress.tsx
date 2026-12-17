import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import Button from '../ui/Button'
import FallLogSheet from '../falls/FallLogSheet'
import { AnxietyChip, FallRungs } from '../falls/FallParts'
import { useFallStore } from '../../store/useFallStore'
import { useBenchmarkStore } from '../../store/useBenchmarkStore'
import type { FallSession, TrainingProgram } from '../../types'
import {
  bestFallLevel,
  CALM_ANXIETY,
  describeAdvice,
  fallLevel,
  FALL_TEST_ID,
  formatFallSession,
  nextFallLevel,
  testFallLevel,
} from '../../utils/fallLadder'
import { shortDateLabel } from '../../utils/dateUtils'
import { RADIUS, SHADOW } from '../../styles/tokens'

/** Sessions shown before "Mostra tutte" */
const SHOWN = 5

/**
 * "Scala del volo" in Progressi: the level for the next session and why,
 * the rungs done, and every session (tap one to correct it). Shown once
 * there's a session, or when the program has the ladder's test.
 */
export default function FallLadderProgress({ program, programId }: { program: TrainingProgram; programId: string }) {
  const sessions = useFallStore((s) => s.sessions)
  const results = useBenchmarkStore((s) => s.results)
  const [editing, setEditing] = useState<FallSession | 'new' | null>(null)
  const [all, setAll] = useState(false)

  const hasTest = program.benchmarks?.tests.some((t) => t.id === FALL_TEST_ID) ?? false
  if (sessions.length === 0 && !hasTest) return null

  const testLevel = testFallLevel(program.benchmarks, results, programId)
  const advice = nextFallLevel(sessions, { testLevel })
  const newestFirst = [...sessions].reverse()
  const shown = all ? newestFirst : newestFirst.slice(0, SHOWN)

  return (
    <section className="mb-8" data-testid="fall-progress">
      <h2 className="mb-1 font-poster text-[22px] leading-tight text-ink">Scala del volo</h2>
      <p className="mb-3 text-xs text-brown">
        Il livello più alto da cui hai volato in ogni seduta e l&apos;ansia del volo peggiore. Sali dopo due sedute
        di fila con ansia fino a {CALM_ANXIETY}.
      </p>

      <div
        className="night-card border-[2.5px] border-line bg-pastel-lavender px-4 py-3"
        style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
      >
        <p className="text-sm text-ink" data-testid="fall-progress-next">
          Prossima seduta: <span className="font-extrabold">livello {advice.level}</span> · {fallLevel(advice.level).title}
        </p>
        <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">{describeAdvice(advice)}</p>
        <div className="mt-2.5">
          <FallRungs next={advice.level} best={bestFallLevel(sessions)} />
        </div>
      </div>

      {sessions.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Sedute di voli">
          {shown.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setEditing(s)}
                aria-label={`${shortDateLabel(s.date)}: ${formatFallSession(s)}, ansia ${s.anxiety}. Correggi`}
                className="flex w-full cursor-pointer items-center gap-3 border-[2px] border-line bg-surface px-3.5 py-2.5 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
                style={{ borderRadius: RADIUS.card }}
                data-testid="fall-session-row"
              >
                <span className="w-14 shrink-0 font-mono text-[12px] font-bold text-ink-muted">{shortDateLabel(s.date)}</span>
                <span className="min-w-0 flex-1 text-sm font-bold text-ink">{formatFallSession(s)}</span>
                <AnxietyChip anxiety={s.anxiety} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {sessions.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-2 min-h-11 w-full cursor-pointer text-sm font-bold text-ink underline underline-offset-2"
        >
          {all ? 'Mostra meno' : `Mostra tutte (${sessions.length})`}
        </button>
      )}

      <div className="mt-3">
        <Button variant="ghost" fullWidth onClick={() => setEditing('new')}>
          + Segna una seduta di voli
        </Button>
      </div>

      <AnimatePresence>
        {editing && (
          <FallLogSheet
            initial={editing === 'new' ? undefined : editing}
            testLevel={testLevel}
            onClose={() => setEditing(null)}
          />
        )}
      </AnimatePresence>
    </section>
  )
}
