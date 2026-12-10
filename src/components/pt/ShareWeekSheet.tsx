import { useEffect, useState } from 'react'
import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import { useSetLogStore } from '../../store/useSetLogStore'
import { useWorkoutStore } from '../../store/useWorkoutStore'
import { useBodyStore } from '../../store/useBodyStore'
import { buildWeekReport, formatWeekRange } from '../../utils/weekReport'
import { downloadFile, shareOrDownload } from '../../utils/shareFile'
import { renderWeekReport, REPORT_HEIGHT, REPORT_WIDTH } from './weekReportImage'
import { PT_TITLE } from './brand'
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
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [status, setStatus] = useState<'making' | 'ready' | 'shared' | 'downloaded' | 'error'>('making')

  // Built once, when the sheet opens: the week as it is now
  const [report] = useState(() => buildWeekReport({ entries, workouts, body, ...week }))

  useEffect(() => {
    let alive = true
    let objectUrl: string | null = null
    renderWeekReport(report)
      .then((blob) => {
        if (!alive) return
        objectUrl = URL.createObjectURL(blob)
        setFile(new File([blob], `chiurazzi-settimana-${report.start}.png`, { type: 'image/png' }))
        setUrl(objectUrl)
        setStatus('ready')
      })
      .catch(() => alive && setStatus('error'))
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [report])

  async function share() {
    if (!file) return
    const result = await shareOrDownload(file, {
      title: `${PT_TITLE} · settimana ${report.weekNumber} (${formatWeekRange(report.start, report.end)})`,
      text: `La mia settimana ${report.weekNumber}: ${report.sessionsDone}/${report.sessionsPlanned} sessioni`,
    })
    if (result !== 'cancelled') setStatus(result)
  }

  return (
    <BottomSheet onClose={onClose} showCloseButton dragFrom="sheet">
      {() => (
        <div className="px-5 pb-safe-[24px] text-plum" data-testid="share-week-sheet">
          {/* Clear of the × in the corner, on one line down to 320 */}
          <h2 className="pr-10 font-poster text-[28px] leading-tight narrow:text-[24px]">La tua settimana</h2>
          <p className="mb-3 text-sm text-brown">
            Settimana {report.weekNumber} · {formatWeekRange(report.start, report.end)} · per {PT_TITLE}
          </p>

          <div
            className="mx-auto h-[min(375px,calc(90dvh-310px))] max-w-full overflow-hidden rounded-[22px] border-2 border-plum bg-paper shadow-[4px_4px_0_var(--color-plum)]"
            // The sheet's height sets the image's: on a short phone the buttons,
            // and the line under them once the image is saved, stay in view
            style={{ aspectRatio: `${REPORT_WIDTH} / ${REPORT_HEIGHT}` }}
          >
            {url ? (
              <img src={url} alt={`Riepilogo della settimana ${report.weekNumber}, ${formatWeekRange(report.start, report.end)}`} className="size-full" data-testid="share-week-image" />
            ) : (
              <p role="status" className="flex size-full items-center justify-center font-mono text-xs font-bold uppercase tracking-[0.14em] text-plum-muted">
                {status === 'error' ? 'Immagine non riuscita' : 'Preparo l’immagine…'}
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-3">
            <Button size="lg" fullWidth disabled={!file} onClick={() => void share()}>
              Condividi
            </Button>
            <Button variant="ghost" fullWidth disabled={!file} onClick={() => file && (downloadFile(file), setStatus('downloaded'))}>
              Scarica PNG
            </Button>
          </div>
          {(status === 'shared' || status === 'downloaded') && (
            <p role="status" className="mt-3 text-center text-sm font-bold text-green-ink">
              {status === 'shared' ? 'Inviata!' : 'Immagine salvata nei download'}
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  )
}
