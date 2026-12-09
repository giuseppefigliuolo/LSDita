import { useRef, useState } from 'react'
import { useSettingsStore } from '../../store/useSettingsStore'
import { useStorageProtectionStore } from '../../store/useStorageProtectionStore'
import { backupProgramToLoad, buildBackup, restoreBackup } from '../../utils/backup'
import { loadProgram } from '../../utils/programLoader'
import { daysSince, toLocalISODate } from '../../utils/dateUtils'
import { readFileAsText } from '../../utils/readFile'
import Card from '../ui/Card'
import Button from '../ui/Button'
import FeedbackBanner, { type Feedback } from './FeedbackBanner'
import { COLOR } from '../../styles/tokens'

function BackupStatus({ lastBackupAt }: { lastBackupAt: string | null }) {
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
      className="mt-2.5 flex items-start gap-1.5 border-t border-dashed border-plum/30 pt-2.5 text-xs font-medium"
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
  const blob = new Blob([data], { type: 'application/json' })
  const file = new File([blob], filename, { type: 'application/json' })

  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Backup LSDita', text: 'Backup dei progressi LSDita' })
      return 'saved'
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelled'
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
  return 'saved'
}

export default function DataSection() {
  const lastBackupAt = useSettingsStore((s) => s.lastBackupAt)
  const markBackupDone = useSettingsStore((s) => s.markBackupDone)
  const inputRef = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  async function handleExport() {
    if ((await saveBackupFile(buildBackup())) === 'saved') markBackupDone()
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
            <p className="text-sm font-medium text-plum">Esporta Progressi</p>
            <p className="text-xs text-brown">
              Allenamenti, note, test, logbook, sessioni modificate e impostazioni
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
            <p className="text-sm font-medium text-plum">Importa Progressi</p>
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
