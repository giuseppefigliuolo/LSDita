import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import { useCloudStore } from '../../cloud/useCloudStore'
import { resolveQuestion } from '../../cloud/cloudSync'
import type { DataSummary } from '../../cloud/syncDecision'
import { shortDateLabel } from '../../utils/dateUtils'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'

function summaryText(s: DataSummary): string {
  const parts = [
    s.sessions === 1 ? '1 sessione' : `${s.sessions} sessioni`,
    s.climbs === 1 ? '1 salita' : `${s.climbs} salite`,
  ]
  if (s.lastDate) parts.push(`l’ultima il ${shortDateLabel(s.lastDate)}`)
  return parts.join(' · ')
}

function Side({ title, summary, testId }: { title: string; summary: DataSummary; testId: string }) {
  return (
    <div
      data-testid={testId}
      className="border-[2px] border-line px-3 py-2.5"
      style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.xs, backgroundColor: COLOR.surface }}
    >
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">{title}</p>
      <p className="text-sm font-semibold text-ink mt-0.5">{summaryText(summary)}</p>
    </div>
  )
}

/**
 * Data on this phone and in the account, both changed: the user picks which
 * stays. Closing it decides nothing: the question comes back at the next check.
 */
export default function SyncConflictSheet() {
  const question = useCloudStore((s) => s.question)
  if (!question) return null
  const close = () => useCloudStore.setState({ question: null })

  return (
    <BottomSheet onClose={close}>
      {(dismiss) => (
        <div className="px-5 pb-safe-[24px]" data-testid="sync-conflict">
          <h2 className="font-poster text-[24px] leading-tight text-ink">Quali dati tengo?</h2>
          <p className="mt-1.5 text-sm text-ink-soft">
            Su questo telefono e nel tuo account ci sono dati diversi. Scegli quali tenere: gli altri vengono sostituiti.
          </p>
          <div className="mt-4 space-y-2">
            <Side title="Nel tuo account" summary={question.cloud} testId="sync-side-cloud" />
            <Side title="Su questo telefono" summary={question.local} testId="sync-side-phone" />
          </div>
          <div className="mt-5 space-y-3">
            <Button
              fullWidth
              variant="secondary"
              onClick={() => {
                void resolveQuestion('cloud')
                dismiss()
              }}
            >
              Tieni quelli dell’account
            </Button>
            <Button
              fullWidth
              variant="ghost"
              onClick={() => {
                void resolveQuestion('phone')
                dismiss()
              }}
            >
              Tieni quelli di questo telefono
            </Button>
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Nel dubbio, chiudi e fai prima un backup da Impostazioni › Dati.
          </p>
        </div>
      )}
    </BottomSheet>
  )
}
