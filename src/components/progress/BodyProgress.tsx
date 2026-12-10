import { useEffect, useState } from 'react'
import Button from '../ui/Button'
import Sparkline from '../ui/Sparkline'
import BottomSheet from '../ui/BottomSheet'
import BodyEntrySheet from './BodyEntrySheet'
import { useBodyStore } from '../../store/useBodyStore'
import { BODY_MEASURES, bodySeries } from '../../utils/body'
import { formatKg } from '../../utils/benchmarks'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import { deletePhoto, getPhoto } from '../../utils/photoStore'
import type { BodyEntry } from '../../types'
import { RADIUS, SHADOW } from '../../styles/tokens'

const dayLabel = (iso: string) => formatDayMonthIT(parseLocalDate(iso))

/** "−1,2" with the sign, "=" when nothing changed */
function signed(n: number): string {
  if (n === 0) return '='
  return `${n > 0 ? '+' : '−'}${formatKg(Math.abs(n))}`
}

/** A stored photo as an object URL, released when the component goes */
function usePhotoUrl(photoId: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!photoId) return
    let objectUrl: string | null = null
    let alive = true
    getPhoto(photoId)
      .then((photo) => {
        if (!alive || !photo) return
        objectUrl = URL.createObjectURL(photo.blob)
        setUrl(objectUrl)
      })
      .catch(() => {})
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [photoId])
  return url
}

function MeasureTile({ entries, field, label, unit }: { entries: BodyEntry[]; field: (typeof BODY_MEASURES)[number]['field']; label: string; unit: string }) {
  const series = bodySeries(entries, field)
  if (series.latest == null) return null
  return (
    <div
      className="flex flex-col gap-1 border-[2.5px] border-plum bg-paper px-3 py-2.5"
      style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
      data-testid={`measure-${field}`}
    >
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-plum-muted">{label}</p>
      <p className="font-poster text-[24px] leading-none text-plum">
        {formatKg(series.latest)}
        <span className="ml-1 font-mono text-xs font-bold">{unit}</span>
      </p>
      <div className="flex items-end justify-between gap-1">
        <span className="whitespace-nowrap font-mono text-[11px] font-bold text-plum-soft narrow:text-[10px]">
          {series.change != null ? `${signed(series.change)} ${unit}` : 'prima misura'}
        </span>
        {series.points.length >= 2 && (
          // On a 320px phone the line gives way to the change, scaled down rather than cut
          <span className="flex min-w-0 max-w-16 flex-1 justify-end [&>svg]:h-auto [&>svg]:max-w-full [&>svg]:shrink">
            <Sparkline points={series.points.map((p) => p.value)} width={64} height={28} />
          </span>
        )}
      </div>
    </div>
  )
}

function PhotoThumb({ entry, onOpen }: { entry: BodyEntry; onOpen: (url: string) => void }) {
  const url = usePhotoUrl(entry.photoId)
  return (
    <button
      type="button"
      onClick={() => url && onOpen(url)}
      className="flex shrink-0 cursor-pointer flex-col items-center gap-1"
      aria-label={`Foto del ${dayLabel(entry.date)}`}
    >
      <span className="block size-20 overflow-hidden rounded-[16px] border-2 border-plum bg-cream shadow-[2px_2px_0_var(--color-plum)]">
        {url && <img src={url} alt="" className="size-full object-cover" />}
      </span>
      <span className="font-mono text-[10px] font-bold text-plum-soft">{dayLabel(entry.date)}</span>
    </button>
  )
}

/**
 * What was measured that day; each measure stays whole on its line (no-break
 * spaces: never "112,5" here and "cm" on the next line)
 */
function summary(entry: BodyEntry): string {
  const parts = BODY_MEASURES.flatMap(({ field, label, unit }) =>
    typeof entry[field] === 'number'
      ? [`${field === 'weightKg' ? '' : `${label.toLowerCase()}\u00a0`}${formatKg(entry[field] as number)}\u00a0${unit}`]
      : [],
  )
  if (entry.photoId) parts.push('foto')
  return parts.join(' · ')
}

/** Entries shown in "Storico" before "Mostra tutte" */
const HISTORY_SHOWN = 3

/**
 * "Corpo" (PT mode): bodyweight and circumferences with their trend, the
 * progress photos, and the measurements taken so far.
 */
export default function BodyProgress() {
  const entries = useBodyStore((s) => s.entries)
  const removeEntry = useBodyStore((s) => s.removeEntry)
  const [adding, setAdding] = useState(false)
  const [viewing, setViewing] = useState<string | null>(null)
  const [allHistory, setAllHistory] = useState(false)

  const withPhoto = entries.filter((e) => e.photoId).reverse()
  const newestFirst = [...entries].reverse()
  const history = allHistory ? newestFirst : newestFirst.slice(0, HISTORY_SHOWN)

  function remove(entry: BodyEntry) {
    if (!confirm(`Eliminare la misura del ${dayLabel(entry.date)}?`)) return
    removeEntry(entry.id)
    if (entry.photoId) deletePhoto(entry.photoId).catch(() => {})
  }

  return (
    <section className="mb-8" data-testid="body-progress">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="font-poster text-[22px] leading-tight text-plum">Corpo</h2>
        <Button variant="accent" size="sm" onClick={() => setAdding(true)}>
          + Nuova misura
        </Button>
      </div>
      <p className="mb-3 text-xs text-brown">Peso e circonferenze: misurati sempre allo stesso modo, una volta a settimana.</p>

      {entries.length === 0 ? (
        <p className="rounded-[20px] border-2 border-dashed border-plum bg-paper px-4 py-5 text-center text-sm text-brown">
          Ancora nessuna misura. Con la prima vedi qui peso, braccio, petto, vita, fianchi e coscia, e come cambiano.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            {BODY_MEASURES.map((m) => (
              <MeasureTile key={m.field} entries={entries} {...m} />
            ))}
          </div>

          {withPhoto.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-plum-muted">Foto</h3>
              <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                {withPhoto.map((e) => (
                  <PhotoThumb key={e.id} entry={e} onOpen={setViewing} />
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-snug text-brown" data-testid="photo-backup-note">
                Le foto restano su questo telefono. Nel backup entrano finché stanno in circa 3 MB in tutto: se sono di
                più, le più vecchie restano fuori (te lo dice l&apos;esportazione).
              </p>
            </div>
          )}

          <div className="mt-4">
            <h3 className="mb-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-plum-muted">Storico</h3>
            <ul
              className="divide-y-2 divide-dashed divide-sand border-[2.5px] border-plum bg-paper px-4"
              style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
            >
              {history.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-plum">{dayLabel(e.date)}</p>
                    {/* Every measure of the day, on as many lines as it takes */}
                    <p className="text-xs text-plum-soft">{summary(e)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(e)}
                    aria-label={`Elimina la misura del ${dayLabel(e.date)}`}
                    className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-plum bg-cream text-plum"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
            {entries.length > HISTORY_SHOWN && (
              <button
                type="button"
                onClick={() => setAllHistory((a) => !a)}
                className="mt-2 cursor-pointer rounded-full border-2 border-plum bg-paper px-3 py-1 text-xs font-bold text-plum shadow-[2px_2px_0_var(--color-plum)]"
              >
                {allHistory ? 'Mostra meno' : `Mostra tutte (${entries.length})`}
              </button>
            )}
          </div>
        </>
      )}

      {adding && <BodyEntrySheet onClose={() => setAdding(false)} />}
      {viewing && (
        <BottomSheet onClose={() => setViewing(null)} showCloseButton dragFrom="sheet">
          {() => (
            <div className="px-4 pb-safe-[20px]">
              <img src={viewing} alt="Foto dei progressi" className="mx-auto max-h-[75dvh] rounded-[20px] border-2 border-plum object-contain" />
            </div>
          )}
        </BottomSheet>
      )}
    </section>
  )
}
