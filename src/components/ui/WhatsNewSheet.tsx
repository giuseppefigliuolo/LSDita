import BottomSheet from './BottomSheet'
import Button from './Button'
import PosterPill from './PosterPill'
import Sunburst from './Sunburst'
import type { ChangelogEntry } from '../../data/changelog'
import { formatDate, parseLocalDate } from '../../utils/dateUtils'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'

interface Props {
  /** Newest first */
  entries: ChangelogEntry[]
  /** Version running now, named in the title */
  current: string
  /** after-update: the notes of an update just loaded; history: opened from Impostazioni */
  mode: 'after-update' | 'history'
  onClose: () => void
}

/** Version bands cycle through the pastels, newest first */
const BANDS = [COLOR.pastelButter, COLOR.pastelMint, COLOR.pastelLavender, COLOR.pastelPeach, COLOR.pastelSage]

function subtitle(entries: ChangelogEntry[], mode: Props['mode']): string {
  if (mode === 'history') return 'Tutte le versioni, dalla più recente.'
  if (entries.length === 1) return "LSDita si è appena aggiornata. Ecco cosa c'è di nuovo."
  return `LSDita si è appena aggiornata: ${entries.length} versioni dall'ultima volta.`
}

function EntryCard({ entry, band, isCurrent }: { entry: ChangelogEntry; band: string; isCurrent: boolean }) {
  return (
    <li
      data-testid="whats-new-entry"
      className="overflow-hidden border-[2.5px] border-plum bg-paper"
      style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
    >
      <div
        className="flex items-center justify-between gap-2 border-b-2 border-plum px-3.5 py-1.5"
        style={{ backgroundColor: band }}
      >
        <span className="font-mono text-[13px] font-bold tracking-[0.04em] text-plum">v{entry.version}</span>
        <span className="flex items-center gap-1.5">
          {isCurrent && <PosterPill variant="ink">Adesso</PosterPill>}
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-plum-soft">
            {formatDate(parseLocalDate(entry.date))}
          </span>
        </span>
      </div>
      <div className="px-3.5 pt-2.5 pb-3">
        <h3 className="text-[16px] font-extrabold leading-snug text-plum">{entry.title}</h3>
        <ul className="mt-2 space-y-1.5">
          {entry.items.map((item) => (
            <li key={item} className="flex gap-2 text-[14px] leading-snug text-plum-soft">
              <span aria-hidden="true" className="mt-px shrink-0 font-bold text-poster-red-ink">
                ✺
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </li>
  )
}

/** "Novità della v1.12.0": what changed, as a list of versions in the Poster style */
export default function WhatsNewSheet({ entries, current, mode, onClose }: Props) {
  return (
    <BottomSheet onClose={onClose} dragFrom="sheet" maxHeight="88dvh">
      {(dismiss) => (
        <section aria-labelledby="whats-new-title" data-testid="whats-new-sheet">
          <header className="relative isolate overflow-hidden px-5 pt-1 pb-4">
            <Sunburst ray={COLOR.sun} base={COLOR.cream} size={300} center={{ top: 22, right: 34 }} />
            <PosterPill variant="ink" className="-rotate-2 shadow-[2px_2px_0_var(--color-mustard)]">
              {mode === 'history' ? '✺ Diario delle versioni' : '✺ Aggiornamento fatto'}
            </PosterPill>
            <h2 id="whats-new-title" className="mt-3 font-poster text-[30px] leading-[1.15] text-plum">
              Novità della{' '}
              <span
                className="inline-block -rotate-2 border-[2.5px] border-plum bg-mustard px-2 py-0.5 align-[0.12em] font-mono text-[20px] font-bold leading-none tracking-tight"
                style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.xs }}
              >
                v{current}
              </span>
            </h2>
            <p className="mt-2 text-sm leading-snug text-brown">{subtitle(entries, mode)}</p>
          </header>

          <ol className="space-y-4 px-5 pb-5">
            {entries.map((entry, i) => (
              <EntryCard
                key={entry.version}
                entry={entry}
                band={BANDS[i % BANDS.length]}
                isCurrent={entry.version === current}
              />
            ))}
          </ol>

          <div className="sticky bottom-0 z-10 border-t-2 border-dashed border-sand bg-cream px-5 pt-3 pb-[max(1rem,calc(env(safe-area-inset-bottom,0px)-12px))]">
            <Button size="lg" fullWidth onClick={dismiss}>
              Allez!
            </Button>
          </div>
        </section>
      )}
    </BottomSheet>
  )
}
