import { useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageHeader from '../components/ui/PageHeader'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import { Chip, NotAdmin } from './AdminPage'
import { useCloudStore } from '../cloud/useCloudStore'
import { ADMIN_ERRORS, useAdminStore } from '../cloud/useAdminStore'
import { AdminRequestError, setBanned, setPrograms, type BetaUser } from '../cloud/admin'
import { inviteMessage, isBanned, modeSummary } from '../cloud/adminText'
import { syncedLabel } from '../cloud/syncedLabel'
import { shortDateLabel } from '../utils/dateUtils'
import { programOptions } from '../utils/getProgram'
import { isPersonalProgram, isPtProgram } from '../store/useSettingsStore'
import { COLOR } from '../styles/tokens'

function day(iso: string): string {
  return new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="text-xs text-brown">{label}</span>
      <span className="text-sm font-semibold text-ink text-right">{value}</span>
    </div>
  )
}

function sameSet(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((x) => b.includes(x))
}

function errorText(e: unknown): string {
  return ADMIN_ERRORS[e instanceof AdminRequestError ? e.kind : 'unknown']
}

function Detail({ user, me }: { user: BetaUser; me: boolean }) {
  const invited = (useLocation().state as { invited?: boolean } | null)?.invited === true
  const patch = useAdminStore((s) => s.patch)
  const [picked, setPicked] = useState<string[]>(user.programs)
  const [saving, setSaving] = useState(false)
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null)
  const [copied, setCopied] = useState(false)
  const [banBusy, setBanBusy] = useState(false)
  const out = isBanned(user)
  const changed = !sameSet(picked, user.programs)

  function toggle(id: string) {
    setNote(null)
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  async function save() {
    setSaving(true)
    setNote(null)
    try {
      await setPrograms(user.id, picked)
      patch(user.id, { programs: [...picked].sort() })
      setNote({ text: me ? 'Salvato: le schede cambiano adesso.' : 'Salvato: lo vedrà alla prossima apertura dell’app.' })
      // Mine: applied at once
      if (me) void import('../cloud/cloudSync').then((m) => m.check({ force: true }))
    } catch (e) {
      setNote({ text: errorText(e), error: true })
    } finally {
      setSaving(false)
    }
  }

  async function copyInvite() {
    const text = inviteMessage(user.email, `${window.location.origin}${import.meta.env.BASE_URL}`)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setNote({ text: 'Non riesco a copiare: scrivigli tu email e link dell’app.', error: true })
    }
  }

  async function toggleBan() {
    const question = out
      ? `Riammettere ${user.email} nella beta?`
      : `Togliere ${user.email} dalla beta? Non potrà più entrare né salvare nel cloud. I suoi dati restano, e puoi riammetterlo quando vuoi.`
    if (!confirm(question)) return
    setBanBusy(true)
    setNote(null)
    try {
      await setBanned(user.id, !out)
      patch(user.id, { banned_until: out ? null : new Date(Date.now() + 100 * 365 * 86_400_000).toISOString() })
    } catch (e) {
      setNote({ text: errorText(e), error: true })
    } finally {
      setBanBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center gap-2 mb-1">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink" data-testid="admin-user-email">
            {user.email}
          </p>
          {out && <Chip tone="primary">Fuori dalla beta</Chip>}
        </div>
        <Row label="Invitato" value={day(user.created_at)} />
        <Row label="Ultimo accesso" value={user.last_sign_in_at ? day(user.last_sign_in_at) : 'mai'} />
        <Row label="Salvato nel cloud" value={user.synced_at ? syncedLabel(user.synced_at) : 'mai'} />
        <Row label="Sessioni" value={String(user.sessions)} />
        <Row label="Salite nel logbook" value={String(user.climbs)} />
        <Row label="Ultima sessione" value={user.last_session ? shortDateLabel(user.last_session) : '—'} />
      </Card>

      {(invited || !user.last_sign_in_at) && !out && (
        <Card variant="secondary">
          <p className="text-sm font-semibold text-ink">{invited ? 'Invitato!' : 'Non è ancora entrato'}</p>
          <p className="mt-0.5 text-xs text-ink-soft">Mandagli il link dell’app e la sua email: il codice gli arriva quando prova ad accedere.</p>
          <div className="mt-3">
            <Button size="sm" variant="ghost" onClick={() => void copyInvite()}>
              {copied ? 'Copiato ✓' : 'Copia messaggio d’invito'}
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <p className="text-sm font-semibold text-ink">Schede</p>
        <div className="mt-2 space-y-1">
          {programOptions.map((opt) => (
            <label key={opt.id} className="flex items-center gap-3 py-1.5 cursor-pointer">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-[var(--color-poster-red)]"
                checked={picked.includes(opt.id)}
                onChange={() => toggle(opt.id)}
              />
              <span className="min-w-0 flex-1 text-sm text-ink">{opt.label}</span>
              {isPersonalProgram(opt.id) && <Chip tone="primary">Personale</Chip>}
              {isPtProgram(opt.id) && <Chip tone="violet">PT</Chip>}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs font-medium text-brown" data-testid="mode-summary">
          {modeSummary(picked)}
        </p>
        <div className="mt-3">
          <Button size="sm" disabled={!changed || saving} onClick={() => void save()}>
            {saving ? 'Salvo…' : 'Salva'}
          </Button>
        </div>
        {note && (
          <p role={note.error ? 'alert' : 'status'} className="mt-2 text-xs font-semibold" style={{ color: note.error ? COLOR.danger : COLOR.greenInk }}>
            {note.text}
          </p>
        )}
      </Card>

      {!me && (
        <div className="pt-2">
          <Button fullWidth variant={out ? 'ghost' : 'danger'} disabled={banBusy} onClick={() => void toggleBan()}>
            {out ? 'Riammetti nella beta' : 'Togli dalla beta'}
          </Button>
        </div>
      )}
    </div>
  )
}

/** One account of the beta: activity, programs to tick, in or out */
export default function AdminUserPage() {
  const { userId } = useParams()
  const isAdmin = useCloudStore((s) => s.isAdmin)
  const meId = useCloudStore((s) => s.userId)
  const { users, error, load } = useAdminStore()
  const user = users?.find((u) => u.id === userId)

  // Opened directly (a reload): the list isn't here yet
  useEffect(() => {
    if (isAdmin && !useAdminStore.getState().users) void useAdminStore.getState().load()
  }, [isAdmin])

  if (!isAdmin) return <NotAdmin title="Beta tester" />

  return (
    <div className="min-h-dvh bg-page">
      <PageHeader title="Beta tester" subtitle={user?.email} backButton />
      <motion.div
        className="mx-auto max-w-lg px-4 pb-safe-[48px] pt-4"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        data-testid="admin-user-page"
      >
        {user ? (
          <Detail key={user.id} user={user} me={user.id === meId} />
        ) : error ? (
          <div className="mt-8 text-center">
            <p role="alert" className="text-sm font-semibold" style={{ color: COLOR.danger }}>
              {ADMIN_ERRORS[error]}
            </p>
            <div className="mt-2">
              <Button size="sm" variant="ghost" onClick={() => void load()}>
                Riprova
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-8 text-center text-sm text-brown">{users ? 'Account non trovato.' : 'Carico…'}</p>
        )}
      </motion.div>
    </div>
  )
}
