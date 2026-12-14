import { useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import PageHeader from '../components/ui/PageHeader'
import Button from '../components/ui/Button'
import ShareReportSheet from '../components/report/ShareReportSheet'
import { formatPeriod, testRows } from '../components/report/programReportImage'
import { useSettingsStore } from '../store/useSettingsStore'
import { useProgramStartDate, useWorkoutStore } from '../store/useWorkoutStore'
import { useBenchmarkStore } from '../store/useBenchmarkStore'
import { useSetLogStore } from '../store/useSetLogStore'
import { useLogbookStore } from '../store/useLogbookStore'
import { getProgram } from '../utils/getProgram'
import { buildProgramReport, isNewMax, type ReportStep } from '../utils/programReport'
import type { Trend } from '../utils/benchmarks'
import { RADIUS, SHADOW } from '../styles/tokens'

const TREND_TONE: Record<Trend, string> = {
  better: 'bg-pastel-sage text-green-ink',
  worse: 'bg-pastel-peach text-poster-red-ink',
  same: 'bg-cream text-plum-soft',
}

/**
 * "Bilancio": the program from start to end. Tests from the first result
 * to the last, lifts and hangboard grips from the first session to the best,
 * the climbs of its weeks, what to pick up next, and the poster to share.
 */
export default function ProgramReportPage() {
  const selectedProgram = useSettingsStore((s) => s.selectedProgram)
  const userStart = useProgramStartDate(selectedProgram)
  const results = useBenchmarkStore((s) => s.results)
  const workouts = useWorkoutStore((s) => s.completedWorkouts)
  const entries = useSetLogStore((s) => s.entries)
  const climbs = useLogbookStore((s) => s.climbs)
  const [sharing, setSharing] = useState(false)
  // The same report until its data changes: the share sheet makes the poster again on a new one
  const report = useMemo(
    () => buildProgramReport({ program: getProgram(selectedProgram), userStart, results, workouts, entries, climbs }),
    [selectedProgram, userStart, results, workouts, entries, climbs],
  )

  if (!report) {
    return (
      <div className="min-h-dvh bg-cream">
        <PageHeader title="Bilancio" backButton />
        <p className="mt-12 px-6 text-center text-brown">Il bilancio parte dalla prima settimana: inizia il programma.</p>
      </div>
    )
  }

  const tests = testRows(report)
  const freeTests = report.tests.filter((t) => t.diff == null)
  const newMax = isNewMax(report)

  return (
    <div className="min-h-dvh bg-cream">
      <PageHeader title="Bilancio" subtitle={report.programName} backButton />
      <motion.div
        className="mx-auto max-w-lg px-4 pb-12 pt-4"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        data-testid="program-report"
      >
        <p className="mb-4 px-1 text-sm text-brown">
          {formatPeriod(report.start, report.end)}
          {report.finished ? ' · finito' : ' · ancora in corso: i numeri si aggiornano fino all’ultimo giorno'}
        </p>

        <div className="mb-6 grid grid-cols-3 gap-2.5 narrow:gap-2">
          <Tile label="Sessioni" value={String(report.sessions)} fill="bg-pastel-coral" />
          <Tile label="Appeso" value={`${report.hangMinutes}′`} fill="bg-pastel-mint" />
          <Tile
            label={newMax ? 'Nuovo max!' : 'Grado max'}
            value={report.climbs.max ?? '—'}
            fill="bg-pastel-butter"
            testId="report-max"
          />
        </div>
        {report.climbs.count > 0 && (
          <p className="-mt-3 mb-6 px-1 text-xs text-brown">
            {report.climbs.count} {report.climbs.count === 1 ? 'via o blocco' : 'vie e blocchi'} nel Logbook in queste settimane
            {report.climbs.maxBefore && `; prima il massimo era ${report.climbs.maxBefore}`}.
          </p>
        )}

        <Section title="Test" hint="Dal primo risultato all'ultimo, come li hai segnati nei Test.">
          {tests.length + freeTests.length === 0 ? (
            <Empty>Servono almeno due risultati dello stesso test.</Empty>
          ) : (
            <>
              {tests.map((r) => (
                <StepRow key={r.name} row={r} />
              ))}
              {freeTests.map((t) => (
                <li key={t.id} className="py-2.5">
                  <p className="text-sm font-extrabold leading-tight text-plum">{t.label}</p>
                  <p className="mt-0.5 font-mono text-[12px] font-bold text-plum-soft">
                    {t.from === t.to && t.fromLabel === t.toLabel ? `${t.fromLabel}: ${t.from}` : `${t.fromLabel}: ${t.from} → ${t.toLabel}: ${t.to}`}
                  </p>
                </li>
              ))}
            </>
          )}
        </Section>

        <Section title="Carichi" hint="Dalla prima sessione alla migliore: la serie più pesante.">
          {report.lifts.length === 0 ? (
            <Empty>Ancora nessun esercizio segnato due volte.</Empty>
          ) : (
            report.lifts.map((r) => <StepRow key={r.name} row={r} />)
          )}
        </Section>

        <Section title="Trave" hint="Chili totali, dalla prima sessione alla più pesante.">
          {report.hangs.length === 0 ? (
            <Empty>Ancora nessuna presa fatta due volte con il CR.</Empty>
          ) : (
            report.hangs.map((r) => <StepRow key={r.name} row={r} />)
          )}
        </Section>

        {report.next.length > 0 && (
          <section className="mb-6" data-testid="report-next">
            <h2 className="mb-2 font-poster text-[22px] leading-tight text-plum">E adesso</h2>
            <ul className="space-y-2 border-[2.5px] border-plum bg-pastel-lavender px-4 py-3" style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}>
              {report.next.map((n) => (
                <li key={n} className="flex gap-2 text-sm leading-snug text-plum">
                  <span aria-hidden="true">→</span>
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Button size="lg" fullWidth onClick={() => setSharing(true)}>
          Condividi il bilancio
        </Button>
      </motion.div>
      {sharing && <ShareReportSheet report={report} onClose={() => setSharing(false)} />}
    </div>
  )
}

function Tile({ label, value, fill, testId }: { label: string; value: string; fill: string; testId?: string }) {
  return (
    <div className={`border-[2.5px] border-plum px-2 py-3 text-center ${fill}`} style={{ borderRadius: RADIUS.stat, boxShadow: SHADOW.sm }} data-testid={testId}>
      <p className="font-poster text-[26px] leading-none text-plum narrow:text-[22px]">{value}</p>
      <p className="mt-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-plum">{label}</p>
    </div>
  )
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-1 font-poster text-[22px] leading-tight text-plum">{title}</h2>
      <p className="mb-2 text-xs text-brown">{hint}</p>
      <ul
        className="divide-y-2 divide-dashed divide-sand border-[2.5px] border-plum bg-paper px-4"
        style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
      >
        {children}
      </ul>
    </section>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <li className="py-3 text-sm text-plum-muted">{children}</li>
}

function StepRow({ row }: { row: ReportStep }) {
  return (
    <li className="flex items-center gap-3 py-2.5" data-testid="report-row">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-extrabold leading-tight text-plum">{row.name}</p>
        <p className="mt-0.5 font-mono text-[12px] font-bold text-plum-soft">
          {row.from} → {row.to}
        </p>
      </div>
      <span
        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border-[1.5px] border-plum px-2 py-0.5 font-mono text-[11px] font-bold leading-4 ${TREND_TONE[row.trend]}`}
      >
        {row.change}
      </span>
    </li>
  )
}
