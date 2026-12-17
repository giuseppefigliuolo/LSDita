import { useNavigate } from 'react-router-dom'
import Card from '../ui/Card'
import Button from '../ui/Button'
import { useCloudStore, type CloudStatus } from '../../cloud/useCloudStore'
import { COLOR } from '../../styles/tokens'
import { syncedLabel } from '../../cloud/syncedLabel'

function statusLine(status: CloudStatus, lastSyncedAt: string | null): { text: string; color: string } {
  switch (status) {
    case 'synced':
      return { text: `Salvato nel cloud · ${lastSyncedAt ? syncedLabel(lastSyncedAt) : 'adesso'}`, color: COLOR.greenInk }
    case 'offline':
      return { text: 'Offline: salvo appena torna la connessione', color: COLOR.mustardInk }
    case 'error':
      return { text: 'Non riesco a salvare nel cloud: riprovo più tardi', color: COLOR.danger }
    default:
      return { text: 'Sincronizzo…', color: COLOR.brown }
  }
}

/** Impostazioni › Account: the way in (after "Salta"), or who is signed in and how the sync is doing */
export default function AccountSection() {
  const navigate = useNavigate()
  const { status, email, lastSyncedAt, isAdmin } = useCloudStore()

  if (status === 'signedOut' || !email) {
    return (
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">Salva nel cloud</p>
            <p className="text-xs text-brown">I progressi si salvano da soli e li ritrovi su un altro telefono</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => navigate('/login', { state: { from: 'settings' } })}>
            Accedi
          </Button>
        </div>
      </Card>
    )
  }

  const line = statusLine(status, lastSyncedAt)
  return (
    <Card>
      <p className="text-sm font-medium text-ink truncate" data-testid="account-email">
        {email}
      </p>
      <p className="text-xs mt-0.5 font-medium" style={{ color: line.color }} data-testid="sync-status">
        {line.text}
      </p>
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          variant="ghost"
          disabled={status === 'syncing'}
          onClick={() => void import('../../cloud/cloudSync').then((m) => m.check({ force: true }))}
        >
          Sincronizza ora
        </Button>
        <Button
          size="sm"
          variant="danger"
          onClick={() => {
            if (confirm('Esci dall’account? I dati restano su questo telefono, ma non si salvano più nel cloud.')) {
              void import('../../cloud/cloudSync').then((m) => m.signOut())
            }
          }}
        >
          Esci
        </Button>
      </div>
      <p className="mt-3 text-xs text-ink-muted">Le foto delle misure restano solo su questo telefono.</p>
      {isAdmin && (
        <div className="mt-3 border-t-2 border-dashed border-line pt-3">
          <Button size="sm" variant="secondary" onClick={() => navigate('/admin')}>
            Gestisci la beta
          </Button>
        </div>
      )}
    </Card>
  )
}
