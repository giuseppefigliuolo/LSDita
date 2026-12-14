import { useCallback } from 'react'
import PosterShareSheet from '../ui/PosterShareSheet'
import type { ProgramReport } from '../../utils/programReport'
import { formatPeriod, PROGRAM_REPORT_HEIGHT, PROGRAM_REPORT_WIDTH, renderProgramReport } from './programReportImage'

/** "Condividi il bilancio": the program's poster, with the phone's share sheet or a PNG download */
export default function ShareReportSheet({ report, onClose }: { report: ProgramReport; onClose: () => void }) {
  const period = formatPeriod(report.start, report.end)
  const render = useCallback(() => renderProgramReport(report), [report])
  return (
    <PosterShareSheet
      title="Il tuo bilancio"
      subtitle={`${report.programName} · ${period}`}
      render={render}
      fileName={`bilancio-${report.start}.png`}
      width={PROGRAM_REPORT_WIDTH}
      height={PROGRAM_REPORT_HEIGHT}
      imageAlt={`Bilancio di ${report.programName}, ${period}`}
      share={{
        title: `Bilancio · ${report.programName}`,
        text: `${report.programName} (${period}): ${report.sessions} sessioni`,
      }}
      sentLabel="Inviato!"
      testId="share-report-sheet"
      imageTestId="share-report-image"
      onClose={onClose}
    />
  )
}
