import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageHeader from '../components/ui/PageHeader'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import BottomSheet from '../components/ui/BottomSheet'
import { FieldBlock } from '../components/ui/FormFields'
import { useCloudStore } from '../cloud/useCloudStore'
import { ADMIN_ERRORS, useAdminStore } from '../cloud/useAdminStore'
import { AdminRequestError, invite } from '../cloud/admin'
import { activityLine, isBanned, programsChip, sortUsers } from '../cloud/adminText'
import { COLOR, RADIUS, SHADOW } from '../styles/tokens'
import { TONES } from '../styles/tones'

/** Shown to anyone but the admin (the server refuses them anyway) */
export function NotAdmin({ title }: { title: string }) {
  return (
    <div className="min-h-dvh bg-page">
      <PageHeader title={title} backButton />
      <p className="mt-12 px-6 text-center text-brown" data-testid="not-admin">
        Solo per l’admin della beta.
      </p>
    </div>
  )
}

export function Chip({ children, tone = 'secondary' }: { children: string; tone?: 'secondary' | 'violet' | 'primary' }) {
  return (
    <span
      className="inline-block text-[11px] font-bold px-2 py-0.5 border-[2px] text-ink whitespace-nowrap"
      style={{ backgroundColor: TONES[tone].soft, borderColor: COLOR.line, borderRadius: RADIUS.pill, boxShadow: SHADOW.xxs }}
    >
      {children}
    </span>
  )
}

function InviteSheet({ onClose, onInvited }: { onClose: () => void; onInvited: (id: string | undefined, email: string) => void }) {
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  async function send(dismiss: () => void) {
    setSending(true)
    setError(null)
    try {
      const id = await invite(email.trim().toLowerCase())
      dismiss()
      onInvited(id, email.trim().toLowerCase())
    } catch (e) {
      setError(ADMIN_ERRORS[e instanceof AdminRequestError ? e.kind : 'unknown'])
      setSending(false)
    }
  }

  return (
    <BottomSheet onClose={onClose}>
      {(dismiss) => (
        <form
          className="px-5 pb-safe-[24px]"
          data-testid="invite-sheet"
          onSubmit={(e) => {
            e.preventDefault()
            if (valid && !sending) void send(dismiss)
          }}
        >
          <h2 className="font-poster text-[24px] leading-tight text-ink">Invita un amico</h2>
          <p className="mt-1.5 mb-4 text-sm text-ink-soft">
            Entra con questa email e un codice di 6 cifre. Nessuna mail parte adesso: gliela mandi tu.
          </p>
          <FieldBlock label="La sua email">
            <input
              type="email"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setError(null)
              }}
              placeholder="nome@esempio.it"
              className="w-full border-[2px] border-line px-3 py-2 text-sm text-ink outline-none"
              style={{ backgroundColor: TONES.primary.soft, borderRadius: RADIUS.btnSm, boxShadow: SHADOW.xs }}
            />
          </FieldBlock>
          {error && (
            <p role="alert" className="mt-2 text-sm font-semibold" style={{ color: COLOR.danger }}>
              {error}
            </p>
          )}
          <div className="mt-5">
            <Button fullWidth disabled={!valid || sending} onClick={() => void send(dismiss)}>
              {sending ? 'Invito…' : 'Invita'}
            </Button>
          </div>
        </form>
      )}
    </BottomSheet>
  )
}

/** Impostazioni › Account › "Gestisci la beta": every account, its programs and activity */
export default function AdminPage() {
  const navigate = useNavigate()
  const isAdmin = useCloudStore((s) => s.isAdmin)
  const meId = useCloudStore((s) => s.userId)
  const { users, loading, error, load } = useAdminStore()
  const [inviting, setInviting] = useState(false)

  useEffect(() => {
    if (isAdmin) void useAdminStore.getState().load()
  }, [isAdmin])

  if (!isAdmin) return <NotAdmin title="Beta tester" />

  const sorted = users ? sortUsers(users, meId) : []
  const active = users?.filter((u) => !isBanned(u)).length ?? 0

  return (
    <div className="min-h-dvh bg-page">
      <PageHeader title="Beta tester" subtitle={users ? `${active} nella beta` : undefined} backButton />
      <motion.div
        className="mx-auto max-w-lg px-4 pb-safe-[48px] pt-4"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        data-testid="admin-page"
      >
        <Button fullWidth variant="secondary" onClick={() => setInviting(true)}>
          + Invita un amico
        </Button>

        {error && (
          <div className="mt-4 text-center">
            <p role="alert" className="text-sm font-semibold" style={{ color: COLOR.danger }}>
              {ADMIN_ERRORS[error]}
            </p>
            <div className="mt-2">
              <Button size="sm" variant="ghost" onClick={() => void load()}>
                Riprova
              </Button>
            </div>
          </div>
        )}
        {!users && loading && <p className="mt-8 text-center text-sm text-brown">Carico gli account…</p>}

        <div className="mt-4 space-y-3">
          {sorted.map((u) => (
            <Card key={u.id} onClick={() => navigate(`/admin/${u.id}`)}>
              <div data-testid="beta-user" className={isBanned(u) ? 'opacity-60' : ''}>
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{u.email}</p>
                  {u.id === meId && <Chip tone="primary">Tu</Chip>}
                  <span aria-hidden className="text-ink-muted">›</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                  <Chip tone={u.programs.length ? 'violet' : 'secondary'}>{programsChip(u.programs)}</Chip>
                  <span className="text-xs text-brown">{activityLine(u)}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </motion.div>

      {inviting && (
        <InviteSheet
          onClose={() => setInviting(false)}
          onInvited={(id) => {
            void load().then(() => {
              if (id) navigate(`/admin/${id}`, { state: { invited: true } })
            })
          }}
        />
      )}
    </div>
  )
}
