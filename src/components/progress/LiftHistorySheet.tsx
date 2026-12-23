import { useState } from 'react'
import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import SetLogger from '../timer/SetLogger'
import LiftChart from './LiftChart'
import { useSetLogStore } from '../../store/useSetLogStore'
import type { Exercise, LoggedSet } from '../../types'
import { DEFAULT_KG_STEP, getTrackHistory, liftSetText, listRecords } from '../../utils/setLog'
import { kgText } from '../../utils/plates'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'

/** The set being corrected: which session, which set, and its value as typed */
interface Editing {
  entryId: string
  setNumber: number
  value: LoggedSet
}

/**
 * "Storico" of a lift with corrections: every session it was logged in,
 * newest first. A set tapped opens its kilos and reps to fix a typo, or to
 * take it out; a whole session can go too. Records, bests and "Volta
 * scorsa" all follow the log, so a typo fixed here stops being a record.
 */
export default function LiftHistorySheet({
  track,
  name,
  equipment,
  ownKgStep,
  onClose,
}: {
  track: string
  name: string
  /** The lift's on the card: no kilos on a pull-up reads "corpo libero" */
  equipment?: Exercise['equipment']
  /** The lift's −/+ step on the card (2 kg dumbbells), as in the runner */
  ownKgStep?: number
  onClose: () => void
}) {
  const entries = useSetLogStore((s) => s.entries)
  const editSet = useSetLogStore((s) => s.editSet)
  const deleteEntry = useSetLogStore((s) => s.deleteEntry)
  const kgStep = useSetLogStore((s) => s.kgSteps?.[track]) ?? ownKgStep ?? DEFAULT_KG_STEP
  const setKgStep = useSetLogStore((s) => s.setKgStep)
  const history = getTrackHistory(entries, track)
  const recordSets = new Set(listRecords(entries).filter((r) => r.track === track).map((r) => r.set))
  const [editing, setEditing] = useState<Editing | null>(null)

  const save = () => {
    if (!editing) return
    editSet(editing.entryId, editing.setNumber, editing.value)
    setEditing(null)
  }

  const removeSet = () => {
    if (!editing) return
    editSet(editing.entryId, editing.setNumber, null)
    setEditing(null)
  }

  const removeSession = (entryId: string, label: string) => {
    if (!confirm(`Eliminare tutta la sessione del ${label}?`)) return
    deleteEntry(entryId)
    setEditing(null)
  }

  return (
    <BottomSheet onClose={onClose} showCloseButton dragFrom="handle">
      {() => (
        <div className="px-5 pb-safe-[24px] text-ink" data-testid="lift-history-sheet">
          <h2 className="mb-4 pr-10 font-poster text-[26px] leading-tight">{name}</h2>

          {history.length > 0 && (
            <section aria-labelledby="lift-trend-title" className="mb-6">
              <h3 id="lift-trend-title" className="mb-2 font-poster text-[19px] leading-tight">
                Andamento
              </h3>
              <LiftChart history={history} equipment={equipment} />
            </section>
          )}

          <h3 className="font-poster text-[19px] leading-tight">Sessioni</h3>
          <p className="mb-3 text-sm text-brown">Tocca una serie per correggerla o toglierla.</p>

          {history.length === 0 && <p className="py-6 text-center text-sm text-brown">Nessuna serie salvata.</p>}

          <ul className="space-y-3">
            {history.map((entry) => {
              const day = formatDayMonthIT(parseLocalDate(entry.date))
              const open = editing?.entryId === entry.id ? editing : null
              return (
                <li
                  key={entry.id}
                  className="rounded-[20px] border-2 border-line bg-surface px-4 py-3 shadow-[3px_3px_0_var(--color-shadow)]"
                  data-testid="lift-session"
                >
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <p className="text-xs font-bold text-ink-muted">
                      {day} · sett. {entry.weekNumber}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeSession(entry.id, day)}
                      className="cursor-pointer text-xs font-bold text-danger underline underline-offset-2"
                    >
                      Elimina sessione
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {entry.sets.map((set, i) =>
                      set == null ? null : (
                        <button
                          key={i}
                          type="button"
                          aria-pressed={open?.setNumber === i + 1}
                          aria-label={`Serie ${i + 1}: ${set.kg > 0 ? `${kgText(set.kg)} kg per ${set.reps}` : liftSetText({ equipment }, set.kg, set.reps)}. Correggi`}
                          onClick={() =>
                            setEditing(open?.setNumber === i + 1 ? null : { entryId: entry.id, setNumber: i + 1, value: set })
                          }
                          className={`cursor-pointer rounded-full border-2 border-line px-3 py-1 font-mono text-[13px] font-bold ${
                            open?.setNumber === i + 1 ? 'bg-plum text-cream' : 'bg-page text-ink'
                          }`}
                        >
                          {recordSets.has(set) && <span aria-hidden="true">🏆 </span>}
                          {set.kg > 0 ? `${kgText(set.kg)} × ${set.reps}` : liftSetText({ equipment }, set.kg, set.reps)}
                        </button>
                      ),
                    )}
                  </div>

                  {open && (
                    <div className="mt-3 flex flex-col gap-3 border-t-2 border-dashed border-line/40 pt-3" data-testid="lift-set-editor">
                      <p className="text-center font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                        Serie {open.setNumber}
                      </p>
                      <SetLogger
                        value={open.value}
                        onChange={(value) => setEditing({ ...open, value })}
                        kgStep={kgStep}
                        onKgStepChange={(step) => setKgStep(track, step)}
                        ownKgStep={ownKgStep}
                        stacked
                      />
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" className="flex-1" onClick={removeSet}>
                          Togli serie
                        </Button>
                        <Button size="sm" className="flex-1" onClick={save}>
                          Salva
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </BottomSheet>
  )
}
