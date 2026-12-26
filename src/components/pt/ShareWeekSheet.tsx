import { useCallback, useState } from 'react'
import PosterShareSheet from '../ui/PosterShareSheet'
import { useSetLogStore } from '../../store/useSetLogStore'
import { useWorkoutStore } from '../../store/useWorkoutStore'
import { useBodyStore } from '../../store/useBodyStore'
import { buildWeekReport } from '../../utils/weekReport'
import { formatWeekRange } from '../../utils/dateUtils'
import { renderWeekReport, REPORT_HEIGHT, REPORT_WIDTH } from './weekReportImage'
import { ptBrand } from './brand'
import type { ProgramId, TrainingDay } from '../../types'

/** The week of the program to send: the one the app calls "Settimana N" */
export interface WeekToShare {
  programId: ProgramId
  weekNumber: number
  days: TrainingDay[]
  /** Day week 1 began, when the weeks follow it */
  startDate: string | null
}

/**
 * "Condividi settimana": the week as a poster image for the coach, with
 * the share sheet (WhatsApp, Instagram…) where the phone has one, else a PNG
 * download.
 */
export default function ShareWeekSheet({ week, onClose }: { week: WeekToShare; onClose: () => void }) {
  const entries = useSetLogStore((s) => s.entries)
  const workouts = useWorkoutStore((s) => s.completedWorkouts)
  const body = useBodyStore((s) => s.entries)
  // Built once, when the sheet opens: the week as it is now
  const [report] = useState(() => buildWeekReport({ entries, workouts, body, ...week }))
  const brand = ptBrand(week.programId)
  const render = useCallback(() => renderWeekReport(report, brand), [report, brand])
  const range = formatWeekRange(report.start, report.end)

  return (
    <PosterShareSheet
      title="La tua settimana"
      subtitle={`Settimana ${report.weekNumber} · ${range} · per ${brand.reader}`}
      render={render}
      fileName={`${brand.slug}-settimana-${report.start}.png`}
      width={REPORT_WIDTH}
      height={REPORT_HEIGHT}
      imageAlt={`Riepilogo della settimana ${report.weekNumber}, ${range}`}
      share={{
        title: `${brand.title} · settimana ${report.weekNumber} (${range})`,
        text: `La mia settimana ${report.weekNumber}: ${report.sessionsDone}/${report.sessionsPlanned} sessioni`,
      }}
      sentLabel="Inviata!"
      testId="share-week-sheet"
      imageTestId="share-week-image"
      onClose={onClose}
    />
  )
}
