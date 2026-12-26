import { useRef, useState } from 'react'
import { useSettingsStore } from '../../store/useSettingsStore'
import { useStorageProtectionStore } from '../../store/useStorageProtectionStore'
import {
  addPhotosToBackup,
  backupPhotos,
  backupProgramToLoad,
  buildBackup,
  restoreBackup,
} from '../../utils/backup'
import { blobToDataUrl, dataUrlToBlob, listPhotos, putPhoto, type StoredPhoto } from '../../utils/photoStore'
import { shareOrDownload } from '../../utils/shareFile'
import { loadProgram } from '../../utils/programLoader'
import { daysSince, toLocalISODate } from '../../utils/dateUtils'
import { readFileAsText } from '../../utils/readFile'
import Card from '../ui/Card'
import Button from '../ui/Button'
import FeedbackBanner, { type Feedback } from './FeedbackBanner'
import { COLOR } from '../../styles/tokens'
import { useCloudStore } from '../../cloud/useCloudStore'
import { enforceProgramAccess } from '../../cloud/programAssignments'

function BackupStatus({ lastBackupAt }: { lastBackupAt: string | null }) {
  const inCloud = useCloudStore((s) => s.email != null && s.status === 'synced')
  // With the account the data is safe already: the file is an extra
  if (inCloud) {
    return (
      <p className="text-xs mt-0.5" style={{ color: COLOR.greenInk }}>
        Salvato anche nel cloud
      </p>
    )
  }
  if (!lastBackupAt) {
    return (
      <p className="text-xs mt-0.5" style={{ color: COLOR.danger }}>
        Nessun backup effettuato
      </p>
    )
  }
  const days = daysSince(lastBackupAt)
  const color = days < 7 ? COLOR.greenInk : days < 30 ? COLOR.mustardInk : COLOR.danger
  const label = days === 0 ? 'oggi' : days === 1 ? '1 giorno fa' : `${days} giorni fa`
  return (
    <p className="text-xs mt-0.5" style={{ color }}>
      Ultimo backup: {label}
    </p>
  )
}

/**
 * One line on whether the browser keeps the data for good. Not kept (or no
 * way to know) is normal on many browsers: the advice is the backup above.
 */
function StorageProtectionLine() {
  const status = useStorageProtectionStore((s) => s.status)
  if (status === null) return null
  const kept = status === 'protected'
  return (
    <p
      data-testid="storage-protection"
      className="mt-2.5 flex items-start gap-1.5 border-t border-dashed border-line/30 pt-2.5 text-xs font-medium"
      style={{ color: kept ? COLOR.greenInk : COLOR.brown }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0">
        <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
      </svg>
      {kept ? 'Dati protetti ✓' : 'Non protetti dal browser: fai un backup ogni tanto'}
    </p>
  )
}

/** Shares the file where the platform allows it (iOS), else downloads it */
async function saveBackupFile(data: string): Promise<'saved' | 'cancelled'> {
  const filename = `LSDita-backup-${toLocalISODate()}.json`
  const file = new File([data], filename, { type: 'application/json' })
  const result = await shareOrDownload(file, { title: 'Backup LSDita', text: 'Backup dei progressi LSDita' })
  return result === 'cancelled' ? 'cancelled' : 'saved'
}

/** The backup with the progress photos that fit (they live in IndexedDB, not in the stores) */
async function buildBackupWithPhotos(): Promise<{ json: string; excluded: number }> {
  const json = buildBackup()
  let photos: StoredPhoto[] = []
  try {
    photos = await listPhotos()
  } catch {
    return { json, excluded: 0 }
  }
  if (photos.length === 0) return { json, excluded: 0 }
  const withData = await Promise.all(
    photos.map(async (p) => ({ id: p.id, date: p.date, dataUrl: await blobToDataUrl(p.blob) })),
  )
  const result = addPhotosToBackup(json, withData)
  return { json: result.json, excluded: result.excluded }
}

/** Puts the backup's photos back into IndexedDB; a photo that fails is skipped */
async function restorePhotos(json: string) {
  for (const photo of backupPhotos(json)) {
    try {
      await putPhoto({ id: photo.id, date: photo.date, blob: await dataUrlToBlob(photo.dataUrl) })
    } catch {
      // The measurements are back anyway; this photo stays out
    }
  }
}

export default function DataSection() {
  const lastBackupAt = useSettingsStore((s) => s.lastBackupAt)
  const markBackupDone = useSettingsStore((s) => s.markBackupDone)
  const inputRef = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  async function handleExport() {
    const { json, excluded } = await buildBackupWithPhotos()
    if ((await saveBackupFile(json)) !== 'saved') return
    markBackupDone()
    if (excluded > 0) {
      setFeedback({
        kind: 'success',
        title: 'Backup salvato, senza qualche foto',
        message: `${
          excluded === 1 ? '1 foto è troppo grande per il file: resta' : `${excluded} foto sono troppo grandi per il file: restano`
        } solo su questo telefono. Misure e progressi ci sono tutti.`,
      })
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!confirm('Il ripristino sostituisce i dati attuali con quelli del backup. Continuare?')) {
      return
    }

    let result
    try {
      const json = await readFileAsText(file)
      // The program the backup selects is loaded first, so this page stays up
      const program = backupProgramToLoad(json)
      if (program) await loadProgram(program).catch(() => {})
      result = restoreBackup(json)
      if (result.ok) {
        await restorePhotos(json)
        // The file may select a card this account hasn't
        await enforceProgramAccess()
      }
    } catch {
      result = { ok: false as const, error: 'Impossibile leggere il file selezionato.' }
    }
    setFeedback(
      result.ok
        ? { kind: 'success', title: 'Backup ripristinato', message: 'Dati recuperati da ' + file.name }
        : { kind: 'error', title: 'Ripristino non riuscito', message: result.error + ' Nessun dato è stato modificato.' }
    )
  }

  return (
    <div className="space-y-2">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">Esporta Progressi</p>
            <p className="text-xs text-brown">
              Allenamenti, note, test, logbook, carichi, misure, sessioni modificate e impostazioni
            </p>
            <BackupStatus lastBackupAt={lastBackupAt} />
          </div>
          <Button variant="ghost" size="sm" onClick={handleExport}>
            Esporta
          </Button>
        </div>
        <StorageProtectionLine />
      </Card>
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-ink">Importa Progressi</p>
            <p className="text-xs text-brown">Ripristina da backup JSON</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => inputRef.current?.click()}>
            Importa
          </Button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleFileChange}
        />
      </Card>
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
    </div>
  )
}
