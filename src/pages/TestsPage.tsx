import { useState } from 'react'
import { motion } from 'framer-motion'
import PageHeader from '../components/ui/PageHeader'
import { BodyweightStepper } from '../components/LoadCard'
import Button from '../components/ui/Button'
import GuidedTest from '../components/tests/GuidedTest'
import { useSettingsStore } from '../store/useSettingsStore'
import { useProgramStartDate } from '../store/useWorkoutStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { getProgram } from '../utils/getProgram'
import { getActiveWeekNumber } from '../utils/programUtils'
import {
  describeOffload,
  formatDelta,
  formatKg,
  getBodyweight,
  getLatestResult,
  getResult,
  getTestProgress,
  parseNumber,
  roundToHalf,
  type TestProgress,
  type Trend
} from '../utils/benchmarks'
import type {
  BenchmarkConfig,
  BenchmarkTest,
  Exercise,
  TrainingProgram
} from '../types'
import type { BenchmarkResults } from '../store/useBenchmarkStore'
import { alpha, COLOR, RADIUS, SHADOW, tint } from '../styles/tokens'
import { TONES } from '../styles/tones'

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.03 } }
}
const fadeUp = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2 } }
}

export default function TestsPage() {
  const { selectedProgram, currentWeek: overrideWeek } = useSettingsStore()
  const programStartDate = useProgramStartDate(selectedProgram)
  const { results, bodyweightKg, setResult, setBodyweight } = useBenchmarkStore()
  const program = getProgram(selectedProgram)
  const config = program.benchmarks
  const weekNumber = getActiveWeekNumber(program, programStartDate, overrideWeek)

  const currentPhaseIndex = config
    ? Math.max(
        0,
        config.phases.findLastIndex((p) => p.weekNumber <= weekNumber)
      )
    : 0
  const [phaseIndex, setPhaseIndex] = useState(currentPhaseIndex)
  const [guided, setGuided] = useState<BenchmarkTest | null>(null)

  if (!config) {
    return (
      <div className="bg-page min-h-dvh">
        <PageHeader title="Test" backButton />
        <p className="text-brown text-center mt-12">
          Il programma attivo non ha test
        </p>
      </div>
    )
  }

  const phase = config.phases[phaseIndex]
  const bodyweight = getBodyweight(config, bodyweightKg)
  // Bodyweight only matters for CR-style tests (loads as % of a total weight)
  const usesCR = config.tests.some((t) => t.percentOfBodyweight)

  return (
    <div className="bg-page min-h-dvh">
      <PageHeader title={usesCR ? 'Test e CR' : 'Test'} subtitle={program.name} backButton />

      <motion.div
        className="px-4 pt-4 pb-12 max-w-lg mx-auto"
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        <motion.p
          variants={fadeUp}
          className="text-sm text-brown leading-relaxed px-1 mb-4"
        >
          {config.description}
        </motion.p>

        {usesCR && (
          <motion.div
            variants={fadeUp}
            className="flex items-center justify-between gap-3 px-4 py-3 mb-6 border-[2.5px] border-line"
            style={{
              borderRadius: RADIUS.card,
              backgroundColor: COLOR.surface,
              boxShadow: SHADOW.sm
            }}
          >
            <div>
              <p className="text-sm font-bold text-ink">Peso corporeo</p>
              <p className="text-xs text-brown">
                Usato per il peso da togliere sulla trave
              </p>
            </div>
            <BodyweightStepper value={bodyweight} onChange={setBodyweight} />
          </motion.div>
        )}

        <motion.p
          variants={fadeUp}
          className="text-[11px] font-bold uppercase tracking-[0.25em] text-ink-muted mb-2"
        >
          Risultati
        </motion.p>
        <motion.div variants={fadeUp} className="grid grid-cols-3 gap-2 mb-4">
          {config.phases.map((p, i) => {
            const active = i === phaseIndex
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPhaseIndex(i)}
                className={`px-2 py-2 border-[2.5px] border-line text-center cursor-pointer transition-colors ${active ? 'fill-scope' : ''}`}
                style={{
                  borderRadius: RADIUS.btnSm,
                  backgroundColor: active ? COLOR.mustard : COLOR.surface,
                  boxShadow: active ? SHADOW.pressed : SHADOW.xs
                }}
              >
                <p className="text-xs font-bold text-ink leading-tight">
                  {p.label}
                </p>
                <p className="text-[10px] text-brown mt-0.5">
                  {p.dates}
                </p>
              </button>
            )
          })}
        </motion.div>

        <div className="space-y-3 mb-8">
          {config.tests.map((test) => (
            <motion.div key={test.id} variants={fadeUp}>
              <TestRow
                test={test}
                config={config}
                results={results}
                programId={selectedProgram}
                phaseId={phase.id}
                bodyweight={bodyweight}
                onChange={(value) =>
                  setResult(selectedProgram, phase.id, test.id, value)
                }
                onGuided={() => setGuided(test)}
              />
            </motion.div>
          ))}
        </div>

        <LoadTables
          program={program}
          config={config}
          results={results}
          programId={selectedProgram}
          bodyweight={bodyweight}
          currentWeek={weekNumber}
        />
      </motion.div>

      {guided && (
        <GuidedTest
          test={guided}
          phaseLabel={phase.label}
          // Where the ramp left off: this phase's result, else the latest one, else bodyweight
          initialLoad={
            parseNumber(getResult(config, results, selectedProgram, phase.id, guided.id)) ??
            getLatestResult(config, results, selectedProgram, guided.id)?.value ??
            bodyweight
          }
          bodyweight={bodyweight}
          onSave={(kg) => setResult(selectedProgram, phase.id, guided.id, String(kg))}
          onClose={() => setGuided(null)}
        />
      )}
    </div>
  )
}

function TestRow({
  test,
  config,
  results,
  programId,
  phaseId,
  bodyweight,
  onChange,
  onGuided
}: {
  test: BenchmarkTest
  config: BenchmarkConfig
  results: BenchmarkResults
  programId: string
  phaseId: string
  bodyweight: number
  onChange: (value: string) => void
  /** Opens the guided test; offered on load tests (results in kg) */
  onGuided: () => void
}) {
  const value = getResult(config, results, programId, phaseId, test.id)
  const numeric = parseNumber(value)
  const isNumeric = Boolean(test.unit)

  return (
    <div
      className="px-4 py-3 border-[2.5px] border-line"
      style={{
        borderRadius: RADIUS.card,
        backgroundColor: COLOR.surface,
        boxShadow: SHADOW.sm
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">{test.label}</p>
          <p className="text-xs text-brown leading-snug mt-0.5">
            {test.howTo}
          </p>
        </div>
        <label
          className="shrink-0 flex items-center gap-1 px-2.5 h-10 border-[2px] border-line bg-page"
          style={{ borderRadius: RADIUS.btnSm }}
        >
          <input
            type="text"
            inputMode={isNumeric ? 'decimal' : 'text'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="—"
            aria-label={test.label}
            className={`bg-transparent outline-none font-bold font-timer text-ink text-right ${
              isNumeric ? 'w-12' : 'w-28'
            }`}
          />
          {test.unit && (
            <span className="text-xs font-bold text-ink-muted">
              {test.unit}
            </span>
          )}
        </label>
      </div>

      {test.percentOfBodyweight && numeric != null && (
        <p className="mt-2 text-[11px] font-bold text-poster-red-ink">
          {Math.round((numeric / bodyweight) * 100)}% del peso
        </p>
      )}

      {test.unit === 'kg' && (
        <Button variant="accent" size="md" fullWidth onClick={onGuided} className="mt-3">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <polygon points="5 3 19 12 5 21" />
          </svg>
          Fai il test guidato
        </Button>
      )}

      <TestProgressRow
        progress={getTestProgress(config, results, programId, test)}
        unit={test.unit}
        phaseId={phaseId}
      />
    </div>
  )
}

const TREND_LOOK: Record<Trend, { glyph: string; word: string; bg: string; text: string }> = {
  better: { glyph: '▲', word: 'Migliorato', bg: TONES.green.soft, text: COLOR.greenInk },
  worse: { glyph: '▼', word: 'Peggiorato', bg: tint(COLOR.danger, 14), text: COLOR.danger },
  same: { glyph: '=', word: 'Invariato', bg: COLOR.page, text: COLOR.inkMuted },
}

/**
 * The test across the phases, oldest first, with the phase being edited
 * marked, and how the latest result compares with the one before it.
 */
function TestProgressRow({
  progress,
  unit,
  phaseId
}: {
  progress: TestProgress
  unit?: string
  phaseId: string
}) {
  const { steps, delta } = progress
  const look = delta ? TREND_LOOK[delta.trend] : null
  const withUnit = (v: string) => (unit ? `${v} ${unit}` : v)
  // Numbers in Italian format ("69.5" typed or pre-filled reads 69,5); text as typed
  const shown = (v: string) => {
    const n = unit ? parseNumber(v) : null
    return withUnit(n != null ? formatKg(n) : v)
  }

  return (
    <ol
      className="mt-3 flex items-stretch gap-1 border-t border-dashed pt-2.5"
      style={{ borderColor: alpha(COLOR.line, 25) }}
      data-testid="test-progress"
    >
      {steps.map(({ phase, value }, i) => {
        const current = phase.id === phaseId
        const numeric = unit && parseNumber(value) != null
        return (
          <li key={phase.id} className="flex min-w-0 flex-1 items-center gap-1">
            {i > 0 && (
              <span aria-hidden="true" className="shrink-0 text-[11px] font-bold text-ink-muted">
                →
              </span>
            )}
            <div
              className="flex min-w-0 flex-1 flex-col items-start gap-1 self-stretch rounded-[10px] px-2 py-1.5"
              style={current ? { backgroundColor: TONES.accent.soft, boxShadow: `inset 0 0 0 1.5px ${COLOR.mustard}` } : undefined}
            >
              <p className="text-[9.5px] font-bold uppercase leading-tight tracking-[0.08em] text-ink-muted">
                {phase.shortLabel ?? phase.label}
              </p>
              <p
                className={`font-timer text-[13px] font-bold leading-snug ${
                  numeric ? 'whitespace-nowrap' : '[overflow-wrap:anywhere]'
                } ${value ? 'text-ink' : 'text-ink-muted'}`}
              >
                {value ? shown(value) : '—'}
              </p>
              {/* How the latest result compares with the one before, on the latest */}
              {delta && look && delta.to.id === phase.id && (
                <span
                  className="whitespace-nowrap rounded-full border-[1.5px] border-line px-1.5 py-px font-timer text-[11px] font-bold"
                  style={{ backgroundColor: look.bg, color: look.text }}
                  data-trend={delta.trend}
                >
                  <span aria-hidden="true">
                    {look.glyph} {withUnit(formatDelta(delta.diff))}
                  </span>
                  <span className="sr-only">
                    {look.word}
                    {delta.trend === 'same' ? '' : ` di ${withUnit(formatKg(Math.abs(delta.diff)))}`} rispetto a{' '}
                    {delta.from.label}
                  </span>
                </span>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** Week-by-week hangboard loads (like the table in the plan), from the latest CR */
function LoadTables({
  program,
  config,
  results,
  programId,
  bodyweight,
  currentWeek
}: {
  program: TrainingProgram
  config: BenchmarkConfig
  results: BenchmarkResults
  programId: string
  bodyweight: number
  currentWeek: number
}) {
  const loadedTests = config.tests.filter((t) =>
    program.weeks.some((w) =>
      w.days.some((d) => d.exercises.some((ex) => ex.load?.test === t.id))
    )
  )
  if (loadedTests.length === 0) return null

  return (
    <>
      <motion.p
        variants={fadeUp}
        className="text-[11px] font-bold uppercase tracking-[0.25em] text-ink-muted mb-2"
      >
        Carichi trave
      </motion.p>
      <div className="space-y-3">
        {loadedTests.map((test) => {
          const latest = getLatestResult(config, results, programId, test.id)
          const rows = program.weeks.flatMap((w) => {
            const ex = w.days
              .flatMap((d) => d.exercises)
              .find((e): e is Exercise & { load: NonNullable<Exercise['load']> } =>
                e.load?.test === test.id
              )
            return ex ? [{ week: w, ex }] : []
          })
          return (
            <motion.div
              key={test.id}
              variants={fadeUp}
              className="border-[2.5px] border-line overflow-hidden"
              style={{
                borderRadius: RADIUS.card,
                backgroundColor: COLOR.surface,
                boxShadow: SHADOW.sm
              }}
            >
              <div className="px-4 pt-3 pb-2">
                <p className="text-sm font-bold text-ink">{test.label}</p>
                <p className="text-xs text-brown">
                  {latest
                    ? `CR ${formatKg(latest.value)} kg (${latest.phase.label}) · peso ${formatKg(bodyweight)} kg`
                    : 'Inserisci il CR per calcolare i carichi'}
                </p>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-ink-muted">
                    <th className="text-left font-bold px-4 py-1.5">Sett.</th>
                    <th className="text-right font-bold px-2 py-1.5">%</th>
                    <th className="text-right font-bold px-2 py-1.5">Totale</th>
                    <th className="text-right font-bold px-2 py-1.5">Peso</th>
                    <th className="text-right font-bold px-4 py-1.5">Serie</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ week, ex }) => {
                    const total = latest
                      ? roundToHalf((latest.value * ex.load.percent) / 100)
                      : null
                    const isCurrent = week.weekNumber === currentWeek
                    return (
                      <tr
                        key={week.weekNumber}
                        className="border-t border-dashed"
                        style={{
                          borderColor: alpha(COLOR.line, 20),
                          backgroundColor: isCurrent ? TONES.accent.soft : undefined
                        }}
                      >
                        <td className="px-4 py-1.5 font-bold font-timer text-ink">
                          {week.weekNumber}
                          {isCurrent && (
                            <span className="ml-1 text-poster-red-ink">●</span>
                          )}
                        </td>
                        <td className="text-right px-2 py-1.5 font-timer text-ink">
                          {ex.load.percent}%
                        </td>
                        <td className="text-right px-2 py-1.5 font-bold font-timer text-ink whitespace-nowrap">
                          {total != null ? `${formatKg(total)} kg` : '—'}
                        </td>
                        <td className="text-right px-2 py-1.5 text-brown whitespace-nowrap">
                          {total != null
                            ? describeOffload(roundToHalf(bodyweight - total))
                            : '—'}
                        </td>
                        <td className="text-right px-4 py-1.5 font-timer text-ink whitespace-nowrap">
                          {ex.sets}×{ex.hangTime}"
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </motion.div>
          )
        })}
      </div>
    </>
  )
}
