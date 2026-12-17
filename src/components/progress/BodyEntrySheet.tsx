import { useEffect, useRef, useState } from 'react'
import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import { DateInput, FieldBlock } from '../ui/FormFields'
import { useBodyStore } from '../../store/useBodyStore'
import { BODY_MEASURES, parseMeasure, type BodyField } from '../../utils/body'
import { compressPhoto, putPhoto } from '../../utils/photoStore'
import { toLocalISODate } from '../../utils/dateUtils'
import { RADIUS, SHADOW } from '../../styles/tokens'

/**
 * "body-1765900000000": an id from the clock at save time. Kept out of the component:
 * react-hooks/purity reads Date.now() inside `save` as a call during render
 */
const clockId = (prefix: string) => `${prefix}-${Date.now()}`

/** "Nuova misura": weight, circumferences and an optional photo, for one day */
export default function BodyEntrySheet({ onClose }: { onClose: () => void }) {
  const addEntry = useBodyStore((s) => s.addEntry)
  const [date, setDate] = useState(toLocalISODate())
  const [values, setValues] = useState<Record<BodyField, string>>({
    weightKg: '',
    braccio: '',
    petto: '',
    vita: '',
    fianchi: '',
    coscia: '',
  })
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl)
  }, [photoUrl])

  const parsed = Object.fromEntries(
    BODY_MEASURES.map(({ field }) => [field, parseMeasure(values[field])]),
  ) as Record<BodyField, number | undefined>
  const hasSomething = Object.values(parsed).some((v) => v !== undefined) || photo != null
  // Something typed that isn't a measure: flagged, not dropped without a word
  const unreadable = BODY_MEASURES.filter(({ field }) => values[field].trim() !== '' && parsed[field] === undefined)
  // A cleared date picker gives ''
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date)

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const small = await compressPhoto(file)
      setPhoto(small)
      setPhotoUrl(URL.createObjectURL(small))
    } catch {
      setError('Non riesco a leggere questa foto: provane un\'altra.')
    } finally {
      setBusy(false)
    }
  }

  async function save(dismiss: () => void) {
    setBusy(true)
    const id = clockId('body')
    let photoId: string | undefined
    if (photo) {
      try {
        photoId = clockId('photo')
        await putPhoto({ id: photoId, date, blob: photo })
      } catch {
        setBusy(false)
        setError('Non riesco a salvare la foto su questo telefono. Le misure le puoi salvare senza.')
        setPhoto(null)
        setPhotoUrl(null)
        return
      }
    }
    const entry = { id, date, ...(photoId && { photoId }) }
    for (const { field } of BODY_MEASURES) {
      if (parsed[field] !== undefined) Object.assign(entry, { [field]: parsed[field] })
    }
    addEntry(entry)
    dismiss()
  }

  return (
    <BottomSheet onClose={onClose} showCloseButton>
      {(dismiss) => (
        <div className="px-5 pb-safe-[24px] text-ink" data-testid="body-entry-sheet">
          <h2 className="mb-1 font-poster text-[28px] leading-tight">Nuova misura</h2>
          <p className="mb-4 text-sm text-brown">Scrivi solo quello che hai misurato: il resto lo lasci vuoto.</p>

          <FieldBlock label="Data" tone="secondary">
            <DateInput value={date} onChange={setDate} />
            {!dateOk && <p className="mt-1 text-xs font-semibold text-danger">Scegli il giorno della misura</p>}
          </FieldBlock>

          <div className="mt-1 grid grid-cols-2 gap-x-3">
            {BODY_MEASURES.map(({ field, label, unit }) => (
              <FieldBlock key={field} label={`${label} (${unit})`} tone={field === 'weightKg' ? 'primary' : 'accent'}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={values[field]}
                  placeholder={field === 'weightKg' ? 'es. 78,5' : '—'}
                  onChange={(e) => setValues((v) => ({ ...v, [field]: e.target.value }))}
                  aria-invalid={unreadable.some((m) => m.field === field) || undefined}
                  className="w-full border-[2px] border-line bg-surface px-3 py-2 font-timer text-base font-bold text-ink outline-none aria-invalid:border-danger aria-invalid:text-danger"
                  style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.xs }}
                />
              </FieldBlock>
            ))}
          </div>

          <div className="mt-2 flex items-center gap-3 rounded-[20px] border-2 border-dashed border-line bg-surface p-3">
            {photoUrl ? (
              <img src={photoUrl} alt="Foto scelta" className="size-16 shrink-0 rounded-[14px] border-2 border-line object-cover" />
            ) : (
              <div aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-[14px] border-2 border-line bg-page text-2xl">
                📷
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Foto dei progressi</p>
              <p className="text-xs text-brown">Facoltativa: resta su questo telefono, rimpicciolita.</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
              {photo ? 'Cambia' : 'Aggiungi'}
            </Button>
            <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={pickPhoto} data-testid="body-photo-input" />
          </div>

          {unreadable.length > 0 && (
            <p role="alert" className="mt-3 text-sm font-semibold text-danger">
              {unreadable.map((m) => m.label).join(', ')}: scrivi solo il numero, es. 78,5
            </p>
          )}

          {error && (
            <p role="alert" className="mt-3 text-sm font-semibold text-danger">
              {error}
            </p>
          )}

          <Button
            size="lg"
            fullWidth
            className="mt-5"
            disabled={!hasSomething || !dateOk || unreadable.length > 0 || busy}
            onClick={() => void save(dismiss)}
          >
            Salva misura
          </Button>
        </div>
      )}
    </BottomSheet>
  )
}
