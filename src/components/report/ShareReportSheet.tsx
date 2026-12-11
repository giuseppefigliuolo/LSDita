import { useEffect, useState } from 'react'
import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import { downloadFile, shareOrDownload } from '../../utils/shareFile'
import type { ProgramReport } from '../../utils/programReport'
import { formatPeriod, PROGRAM_REPORT_HEIGHT, PROGRAM_REPORT_WIDTH, renderProgramReport } from './programReportImage'

/** "Condividi il bilancio": the program's poster, with the phone's share sheet or a PNG download */
export default function ShareReportSheet({ report, onClose }: { report: ProgramReport; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [status, setStatus] = useState<'making' | 'ready' | 'shared' | 'downloaded' | 'error'>('making')
  const period = formatPeriod(report.start, report.end)

  useEffect(() => {
    let alive = true
    let objectUrl: string | null = null
    renderProgramReport(report)
      .then((blob) => {
        if (!alive) return
        objectUrl = URL.createObjectURL(blob)
        setFile(new File([blob], `bilancio-${report.start}.png`, { type: 'image/png' }))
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
      title: `Bilancio · ${report.programName}`,
      text: `${report.programName} (${period}): ${report.sessions} sessioni`,
    })
    if (result !== 'cancelled') setStatus(result)
  }

  return (
    <BottomSheet onClose={onClose} showCloseButton dragFrom="sheet">
      {() => (
        <div className="px-5 pb-safe-[24px] text-plum" data-testid="share-report-sheet">
          <h2 className="pr-10 font-poster text-[28px] leading-tight narrow:text-[24px]">Il tuo bilancio</h2>
          <p className="mb-3 text-sm text-brown">
            {report.programName} · {period}
          </p>
          <div
            className="mx-auto h-[min(375px,calc(90dvh-310px))] max-w-full overflow-hidden rounded-[22px] border-2 border-plum bg-paper shadow-[4px_4px_0_var(--color-plum)]"
            style={{ aspectRatio: `${PROGRAM_REPORT_WIDTH} / ${PROGRAM_REPORT_HEIGHT}` }}
          >
            {url ? (
              <img src={url} alt={`Bilancio di ${report.programName}, ${period}`} className="size-full" data-testid="share-report-image" />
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
              {status === 'shared' ? 'Inviato!' : 'Immagine salvata nei download'}
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  )
}
