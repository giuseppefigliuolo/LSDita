import { useState } from 'react'
import { useSetLogStore } from '../../store/useSetLogStore'
import type { SetLogEntry } from '../../types'
import { formatKg } from '../../utils/benchmarks'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import {
  describeRecord,
  estimateOneRepMax,
  formatSets,
  getBestSet,
  listRecords,
  loggedSets,
  sortEntries,
  type RecordEvent,
} from '../../utils/setLog'
import { RADIUS, SHADOW } from '../../styles/tokens'
import Sparkline from '../ui/Sparkline'

interface Lift {
  track: string
  name: string
  /** Newest first */
  history: SetLogEntry[]
}

/** Lifts with at least one logged set, the most recently trained first */
function groupLifts(entries: SetLogEntry[]): Lift[] {
  const byTrack = new Map<string, SetLogEntry[]>()
  for (const e of sortEntries(entries)) {
    if (loggedSets(e).length === 0) continue
    byTrack.set(e.track, [...(byTrack.get(e.track) ?? []), e])
  }
  return [...byTrack.entries()].map(([track, history]) => ({
    track,
    name: history[0].exerciseName,
    history,
  }))
}

/**
 * "Carichi": every tracked lift with its last session, its best set and,
 * from two sessions on, the trend of the session's best estimated max.
 */
export default function LiftsProgress() {
  const entries = useSetLogStore((s) => s.entries)
  const lifts = groupLifts(entries)
  if (lifts.length === 0) return null

  return (
    <section className="mb-8" data-testid="lifts-progress">
      <h2 className="mb-1 font-poster text-[22px] leading-tight text-plum">Carichi</h2>
      <p className="mb-3 text-xs text-brown">
        Ultima sessione e miglior serie di ogni esercizio. La linea segue il massimale stimato.
      </p>
      <ul className="space-y-2.5">
        {lifts.map((lift) => (
          <LiftRow key={lift.track} lift={lift} />
        ))}
      </ul>
      <RecordsList records={listRecords(entries)} />
    </section>
  )
}

/** How many records the list shows before "Mostra tutti" */
const RECORDS_SHOWN = 5

/** "Record personali": every set that beat the lift's best, newest first */
function RecordsList({ records }: { records: RecordEvent[] }) {
  const [all, setAll] = useState(false)
  if (records.length === 0) return null
  const shown = all ? records : records.slice(0, RECORDS_SHOWN)
  return (
    <div className="mt-5" data-testid="records-list">
      <h3 className="mb-2 flex items-center gap-2 font-poster text-[19px] leading-tight text-plum">
        Record personali
        <span className="rounded-full border-2 border-plum bg-mustard px-2 font-mono text-xs leading-5 shadow-[2px_2px_0_var(--color-plum)]">
          {records.length}
        </span>
      </h3>
      <ul
        className="divide-y-2 divide-dashed divide-sand border-[2.5px] border-plum bg-paper px-4"
        style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
      >
        {shown.map((r, i) => (
          <li key={`${r.track}-${r.date}-${i}`} className="flex items-center gap-3 py-2.5">
            <span aria-hidden="true" className="text-xl leading-none">🏆</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold leading-tight text-plum">{r.exerciseName}</p>
              <p className="text-[11px] text-plum-muted">
                {formatDayMonthIT(parseLocalDate(r.date))} · {describeRecord(r)}
              </p>
            </div>
            <span className="shrink-0 font-mono text-[13px] font-bold text-plum">
              {formatKg(r.set.kg)} kg × {r.set.reps}
            </span>
          </li>
        ))}
      </ul>
      {records.length > RECORDS_SHOWN && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          className="mt-2 cursor-pointer rounded-full border-2 border-plum bg-paper px-3 py-1 text-xs font-bold text-plum shadow-[2px_2px_0_var(--color-plum)]"
        >
          {all ? 'Mostra meno' : `Mostra tutti (${records.length})`}
        </button>
      )}
    </div>
  )
}

function LiftRow({ lift }: { lift: Lift }) {
  const last = lift.history[0]
  const best = getBestSet(lift.history)
  // Oldest → newest, one point per session: its best estimated max
  const points = [...lift.history]
    .reverse()
    .map((e) => Math.max(...loggedSets(e).map(estimateOneRepMax)))

  return (
    <li
      className="flex items-center gap-3 border-[2.5px] border-plum bg-paper px-4 py-3"
      style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-extrabold leading-tight text-plum">{lift.name}</p>
        <p className="mt-0.5 font-mono text-[13px] font-bold text-plum">{formatSets(last.sets)}</p>
        <p className="mt-0.5 text-[11px] text-plum-muted">
          {formatDayMonthIT(parseLocalDate(last.date))}
          {best && (
            <>
              {' · '}migliore {formatKg(best.set.kg)} kg × {best.set.reps}
            </>
          )}
        </p>
      </div>
      {points.length >= 2 && <Sparkline points={points} />}
    </li>
  )
}
