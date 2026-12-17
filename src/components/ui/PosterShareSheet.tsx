import { useEffect, useState, type ReactNode } from 'react'
import BottomSheet from './BottomSheet'
import Button from './Button'
import { downloadFile, shareOrDownload } from '../../utils/shareFile'

interface PosterShareSheetProps {
  title: string
  subtitle: ReactNode
  /** Draws the poster: called once, when the sheet opens (keep it stable: useCallback or a module function) */
  render: () => Promise<Blob>
  /** The PNG's name, "piramide-falesia.png" */
  fileName: string
  /** Canvas size, for the preview's shape */
  width: number
  height: number
  imageAlt: string
  /** What the share sheet gets along with the image */
  share: { title: string; text?: string }
  /** "Inviato!" or "Inviata!", after the share sheet */
  sentLabel: string
  testId: string
  imageTestId: string
  onClose: () => void
}

/**
 * A poster to send: the image drawn on open, then "Condividi" (the phone's
 * share sheet: WhatsApp, Instagram…) or "Scarica PNG" where there is none.
 * The week for the PT, the program's Bilancio, the grade pyramid.
 */
export default function PosterShareSheet({
  title,
  subtitle,
  render,
  fileName,
  width,
  height,
  imageAlt,
  share,
  sentLabel,
  testId,
  imageTestId,
  onClose,
}: PosterShareSheetProps) {
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [status, setStatus] = useState<'making' | 'ready' | 'shared' | 'downloaded' | 'error'>('making')

  useEffect(() => {
    let alive = true
    let objectUrl: string | null = null
    render()
      .then((blob) => {
        if (!alive) return
        objectUrl = URL.createObjectURL(blob)
        setFile(new File([blob], fileName, { type: 'image/png' }))
        setUrl(objectUrl)
        setStatus('ready')
      })
      .catch(() => alive && setStatus('error'))
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [render, fileName])

  async function shareFile() {
    if (!file) return
    const result = await shareOrDownload(file, share)
    if (result !== 'cancelled') setStatus(result)
  }

  return (
    <BottomSheet onClose={onClose} showCloseButton dragFrom="sheet">
      {() => (
        <div className="px-5 pb-safe-[24px] text-ink" data-testid={testId}>
          {/* Clear of the × in the corner, on one line down to 320 */}
          <h2 className="pr-10 font-poster text-[28px] leading-tight narrow:text-[24px]">{title}</h2>
          <p className="mb-3 text-sm text-brown">{subtitle}</p>
          <div
            className="mx-auto h-[min(375px,calc(90dvh-310px))] max-w-full overflow-hidden rounded-[22px] border-2 border-line bg-surface shadow-[4px_4px_0_var(--color-shadow)]"
            // The sheet's height sets the image's: on a short phone the buttons,
            // and the line under them once the image is saved, stay in view
            style={{ aspectRatio: `${width} / ${height}` }}
          >
            {url ? (
              <img src={url} alt={imageAlt} className="size-full" data-testid={imageTestId} />
            ) : (
              <p
                role="status"
                className="flex size-full items-center justify-center font-mono text-xs font-bold uppercase tracking-[0.14em] text-ink-muted"
              >
                {status === 'error' ? 'Immagine non riuscita' : 'Preparo l’immagine…'}
              </p>
            )}
          </div>
          <div className="mt-4 flex flex-col gap-3">
            <Button size="lg" fullWidth disabled={!file} onClick={() => void shareFile()}>
              Condividi
            </Button>
            <Button
              variant="ghost"
              fullWidth
              disabled={!file}
              onClick={() => file && (downloadFile(file), setStatus('downloaded'))}
            >
              Scarica PNG
            </Button>
          </div>
          {(status === 'shared' || status === 'downloaded') && (
            <p role="status" className="mt-3 text-center text-sm font-bold text-green-ink">
              {status === 'shared' ? sentLabel : 'Immagine salvata nei download'}
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  )
}
