import { useSetLogStore } from '../../store/useSetLogStore'
import type { SetLogEntry } from '../../types'
import { formatKg } from '../../utils/benchmarks'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import {
  estimateOneRepMax,
  formatSets,
  getBestSet,
  loggedSets,
  sortEntries,
} from '../../utils/setLog'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'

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
    </section>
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

/** Small trend line, decorative: the values are in the text beside it */
function Sparkline({ points }: { points: number[] }) {
  const w = 84
  const h = 36
  const pad = 5
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const xy = points.map((p, i) => [
    pad + (i * (w - 2 * pad)) / (points.length - 1),
    h - pad - ((p - min) / span) * (h - 2 * pad),
  ])
  const [lx, ly] = xy[xy.length - 1]
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
      <line x1={pad} x2={w - pad} y1={h - pad} y2={h - pad} stroke={COLOR.sand} strokeWidth="1" />
      <polyline
        points={xy.map(([x, y]) => `${x},${y}`).join(' ')}
        fill="none"
        stroke={COLOR.plum}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lx} cy={ly} r="4" fill={COLOR.posterRed} stroke={COLOR.paper} strokeWidth="2" />
    </svg>
  )
}
