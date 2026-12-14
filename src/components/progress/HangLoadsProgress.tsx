import type { CompletedWorkout } from '../../types'
import { useBenchmarkStore } from '../../store/useBenchmarkStore'
import { describeOffload, formatLoadKg } from '../../utils/benchmarks'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import { describeAdjust, formatPercentBw, hangChange, hangHistories, hangPercent } from '../../utils/hangLoad'
import { RADIUS, SHADOW } from '../../styles/tokens'
import ChangePill from '../pt/ChangePill'
import Sparkline from '../ui/Sparkline'

/**
 * "Trave": every hangboard exercise with a CR load, its last session as
 * hung (the card's load, or the one moved with "−1 / +1"): the total kilos
 * and the same as % of that day's bodyweight, how it changed from the
 * session before and the trend of the %, so a lost or gained kilo of
 * bodyweight doesn't look like strength.
 */
export default function HangLoadsProgress({ workouts }: { workouts: CompletedWorkout[] }) {
  // Only for a session saved without its offload: the bodyweight of today
  const todayBodyweight = useBenchmarkStore((s) => s.bodyweightKg)
  const histories = hangHistories(workouts)
  if (histories.length === 0) return null
  return (
    <section className="mb-8" data-testid="hang-progress">
      <h2 className="mb-1 font-poster text-[22px] leading-tight text-plum">Trave</h2>
      <p className="mb-3 text-xs text-brown">
        Il carico dell&apos;ultima sessione di ogni presa, come l&apos;hai appeso, e in % del peso corporeo (PC) di
        quel giorno. La linea segue la %.
      </p>
      <ul className="space-y-2.5">
        {histories.map((h) => {
          const last = h.sessions[h.sessions.length - 1]
          const change = hangChange(h.sessions, todayBodyweight)
          const percents = h.sessions.map((s) => hangPercent(s, todayBodyweight))
          const lastPercent = percents[percents.length - 1]
          // In % when every session has it, in kilos otherwise
          const points = percents.every((p): p is number => p != null) ? percents : h.sessions.map((s) => s.total)
          return (
            <li
              key={h.name}
              className="flex items-center gap-3 border-[2.5px] border-plum bg-paper px-4 py-3"
              style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.sm }}
              data-testid="hang-row"
            >
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[15px] font-extrabold leading-tight text-plum">{h.name}</p>
                <p className="mt-0.5 font-mono text-[13px] font-bold text-plum" data-testid="hang-row-load">
                  <span className="whitespace-nowrap">{formatLoadKg(last.total)} kg tot</span>
                  {lastPercent != null && (
                    <>
                      {' · '}
                      <span className="whitespace-nowrap" data-testid="hang-row-percent">
                        {formatPercentBw(lastPercent)}
                      </span>
                    </>
                  )}
                </p>
                <p className="mt-0.5 text-[11px] text-plum-muted">
                  {describeOffload(last.offload)} · {formatDayMonthIT(parseLocalDate(last.date))}
                  {last.planned != null && last.planned !== last.total && ` · ${describeAdjust(last.total - last.planned)}`}
                </p>
              </div>
              {(points.length >= 2 || change) && (
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  {points.length >= 2 && <Sparkline points={points} />}
                  {change && <ChangePill change={change} />}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
