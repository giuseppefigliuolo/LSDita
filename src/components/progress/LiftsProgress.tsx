import { useState } from 'react'
import { useModeSetLog } from '../../hooks/useModeWorkouts'
import type { SetLogEntry, TrainingProgram } from '../../types'
import { trackPlaces, type LiftGroup, type TrackPlace } from '../../utils/liftGroups'
import { findLift, liftKgStep } from '../../utils/programUtils'
import { describeChange } from '../../utils/weekReport'
import ChangePill from '../pt/ChangePill'
import { dayPastel } from '../pt/dayPastel'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import {
  describeRecord,
  estimateOneRepMax,
  formatSets,
  getBestSet,
  liftSetText,
  topSet,
  listRecords,
  loggedSets,
  sortEntries,
  type RecordEvent,
} from '../../utils/setLog'
import { RADIUS, SHADOW } from '../../styles/tokens'
import Sparkline from '../ui/Sparkline'
import LiftHistorySheet from './LiftHistorySheet'

interface Lift {
  track: string
  name: string
  /** Newest first */
  history: SetLogEntry[]
  /** Where the program does it (A, B, C…); none for a lift it doesn't have */
  place?: TrackPlace
}

/**
 * Lifts with at least one logged set: the program's in its order (A's in A's
 * order, then B's…), then the others, the most recently trained first
 */
function groupLifts(entries: SetLogEntry[], places: Map<string, TrackPlace>): Lift[] {
  const byTrack = new Map<string, SetLogEntry[]>()
  for (const e of sortEntries(entries)) {
    if (loggedSets(e).length === 0) continue
    byTrack.set(e.track, [...(byTrack.get(e.track) ?? []), e])
  }
  const lifts = [...byTrack.entries()].map(([track, history]): Lift => ({
    track,
    name: history[0].exerciseName,
    history,
    place: places.get(track),
  }))
  const rank = (l: Lift) => (l.place ? l.place.group.index * 1000 + l.place.order : Number.POSITIVE_INFINITY)
  // A stable sort: the others keep their most-recent-first order
  return lifts.sort((a, b) => rank(a) - rank(b) || 0)
}

/** The program's sessions that have a lift in the log, in the week's order */
function groupsOf(lifts: Lift[]): LiftGroup[] {
  const groups = new Map<string, LiftGroup>()
  for (const lift of lifts) if (lift.place) groups.set(lift.place.group.key, lift.place.group)
  return [...groups.values()].sort((a, b) => a.index - b.index)
}

/** "Altri": lifts of another program, under their own chip */
const OTHERS = 'altri'

/**
 * "Carichi": every tracked lift with its last session, how it changed from
 * the one before, its best set and, from two sessions on, the trend of the
 * session's best estimated max. With two sessions of the card or more (A,
 * B, C) a row of chips shows one at a time.
 */
export default function LiftsProgress({ program }: { program: TrainingProgram }) {
  const entries = useModeSetLog()
  const [open, setOpen] = useState<Lift | null>(null)
  const [filter, setFilter] = useState<string | null>(null)
  const lifts = groupLifts(entries, trackPlaces(program))
  const groups = groupsOf(lifts)
  const hasOthers = lifts.some((l) => !l.place)
  const chips = groups.length + (hasOthers ? 1 : 0) >= 2
  // A chip whose lifts are all gone (sessions deleted) shows them all again
  const active = chips && (filter === OTHERS ? hasOthers : groups.some((g) => g.key === filter)) ? filter : null
  const shown = active == null ? lifts : lifts.filter((l) => (l.place?.group.key ?? OTHERS) === active)
  const sheet = open && (
    <LiftHistorySheet
      track={open.track}
      name={open.name}
      equipment={findLift(program, open.track)?.equipment}
      ownKgStep={liftKgStep(program, open.track)}
      onClose={() => setOpen(null)}
    />
  )
  // The last session deleted: the sheet stays until closed
  if (lifts.length === 0) return sheet || null

  return (
    <section className="mb-8" data-testid="lifts-progress">
      <h2 className="mb-1 font-poster text-[22px] leading-tight text-ink">Carichi</h2>
      <p className="mb-3 text-xs text-brown">
        Ultima sessione di ogni esercizio e come è cambiata dalla volta prima. La linea segue il massimale
        stimato. Tocca un esercizio per il grafico, tutte le serie e le correzioni.
      </p>
      {chips && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Mostra gli esercizi della scheda" data-testid="lift-filters">
          <FilterChip label="Tutti" pressed={active == null} onClick={() => setFilter(null)} />
          {groups.map((g) => (
            <FilterChip
              key={g.key}
              label={g.label}
              title={g.title}
              pastel={dayPastel(g.index)}
              pressed={active === g.key}
              onClick={() => setFilter(g.key)}
            />
          ))}
          {hasOthers && <FilterChip label="Altri" pressed={active === OTHERS} onClick={() => setFilter(OTHERS)} />}
        </div>
      )}
      {active != null && active !== OTHERS && (
        <p className="mb-2 text-sm font-bold text-ink-soft" data-testid="lift-filter-title">
          {groups.find((g) => g.key === active)?.title}
        </p>
      )}
      <ul className="space-y-2.5">
        {shown.map((lift) => (
          <LiftRow key={lift.track} lift={lift} program={program} onOpen={() => setOpen(lift)} />
        ))}
      </ul>
      <RecordsList records={listRecords(entries)} program={program} />
      {sheet}
    </section>
  )
}

/** One of "Tutti · A · B · C": the letter on its session's colour, pressed when shown */
function FilterChip({
  label,
  title,
  pastel = 'bg-surface',
  pressed,
  onClick,
}: {
  label: string
  /** The session's name, for the screen reader */
  title?: string
  pastel?: string
  pressed: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={title ? `${label}: ${title}` : undefined}
      onClick={onClick}
      className={`min-h-9 min-w-11 cursor-pointer rounded-full border-2 border-line px-3.5 text-sm font-extrabold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
        // Pressed: ink-filled and pushed in, so the one shown never rests on colour alone
        pressed
          ? 'translate-x-[2px] translate-y-[2px] bg-plum text-cream'
          : `${pastel} text-ink shadow-[2px_2px_0_var(--color-shadow)]`
      }`}
    >
      {label}
    </button>
  )
}

/** How many records the list shows before "Mostra tutti" */
const RECORDS_SHOWN = 5

/** "Record personali": every set that beat the lift's best, newest first */
function RecordsList({ records, program }: { records: RecordEvent[]; program: TrainingProgram }) {
  const [all, setAll] = useState(false)
  if (records.length === 0) return null
  const shown = all ? records : records.slice(0, RECORDS_SHOWN)
  return (
    <div className="mt-5" data-testid="records-list">
      <h3 className="mb-2 flex items-center gap-2 font-poster text-[19px] leading-tight text-ink">
        Record personali
        <span className="rounded-full border-2 border-line bg-mustard px-2 font-mono text-xs leading-5 shadow-[2px_2px_0_var(--color-shadow)]">
          {records.length}
        </span>
      </h3>
      <ul
        className="divide-y-2 divide-dashed divide-sand border-[2.5px] border-line bg-surface px-4"
        style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
      >
        {shown.map((r, i) => (
          <li key={`${r.track}-${r.date}-${i}`} className="flex items-center gap-3 py-2.5">
            <span aria-hidden="true" className="text-xl leading-none">🏆</span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-extrabold leading-tight text-ink">{r.exerciseName}</p>
              <p className="text-[11px] text-ink-muted">
                {formatDayMonthIT(parseLocalDate(r.date))} · {describeRecord(r)}
              </p>
            </div>
            <span className="shrink-0 font-mono text-[13px] font-bold text-ink">
              {liftSetText(findLift(program, r.track) ?? {}, r.set.kg, r.set.reps)}
            </span>
          </li>
        ))}
      </ul>
      {records.length > RECORDS_SHOWN && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          className="mt-2 cursor-pointer rounded-full border-2 border-line bg-surface px-3 py-1 text-xs font-bold text-ink shadow-[2px_2px_0_var(--color-shadow)]"
        >
          {all ? 'Mostra meno' : `Mostra tutti (${records.length})`}
        </button>
      )}
    </div>
  )
}

function LiftRow({ lift, program, onOpen }: { lift: Lift; program: TrainingProgram; onOpen: () => void }) {
  const last = lift.history[0]
  const best = getBestSet(lift.history)
  // The last session's top set against the one before's (none the first time)
  const lastTop = topSet([last])
  const beforeTop = lift.history[1] ? topSet([lift.history[1]]) : null
  const change = lastTop && beforeTop ? describeChange(beforeTop, lastTop) : null
  // Oldest → newest, one point per session: its best estimated max
  const points = [...lift.history]
    .reverse()
    .map((e) => Math.max(...loggedSets(e).map(estimateOneRepMax)))

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${lift.name}: storico e correzioni`}
        className="flex w-full cursor-pointer items-center gap-3 border-[2.5px] border-line bg-surface px-4 py-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
        style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
      >
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] font-extrabold leading-tight text-ink">{lift.name}</p>
          <p className="mt-0.5 font-mono text-[13px] font-bold text-ink">{formatSets(last.sets, findLift(program, lift.track) ?? {})}</p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            {formatDayMonthIT(parseLocalDate(last.date))}
            {best && (
              <>
                {' · '}migliore {liftSetText(findLift(program, lift.track) ?? {}, best.set.kg, best.set.reps)}
              </>
            )}
          </p>
        </div>
        {(points.length >= 2 || change) && (
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {points.length >= 2 && <Sparkline points={points} />}
            {change && <ChangePill change={change} />}
          </div>
        )}
      </button>
    </li>
  )
}
