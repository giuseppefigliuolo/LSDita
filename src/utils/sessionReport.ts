import type { LoggedSet, SetLogEntry } from '../types'
import { getBestSet, listRecords, type RecordEvent } from './setLog'
import { describeChange, type WeekChange } from './weekReport'

/** How a lift of the session went against the last time it was done */
export interface SessionLift {
  track: string
  name: string
  /** Today's best set (by estimated max) */
  best: LoggedSet
  /** The best set of the lift's last session before this one; null the first time */
  previous: LoggedSet | null
  /** "+2,5 kg", "+1 rep", "=", "nuovo": kilos first, then reps */
  change: WeekChange
  /** Records set today on the lift, in the order they came (none in a lift's first days) */
  records: RecordEvent[]
}

/** Whether entry `a` was done before entry `b`: by date, then by run start */
const before = (a: SetLogEntry, b: SetLogEntry) =>
  a.date < b.date || (a.date === b.date && Number(a.runId) < Number(b.runId))

/**
 * The end of a gym session: every lift logged in run `runId`, in the order of
 * `tracks` (the day's exercises), with its best set against the last time
 * and the records it set. A lift with no set logged today is left out.
 */
export function buildSessionReport(
  entries: readonly SetLogEntry[],
  runId: string,
  tracks: readonly string[],
): SessionLift[] {
  const records = listRecords(entries).filter((r) => r.runId === runId)
  const lifts: SessionLift[] = []
  for (const track of new Set(tracks)) {
    const today = entries.find((e) => e.track === track && e.runId === runId)
    const best = today && getBestSet([today])
    if (!today || !best) continue
    const earlier = entries.filter((e) => e.track === track && e.runId !== runId && before(e, today))
    const last = earlier.reduce<SetLogEntry | null>((latest, e) => {
      if (!getBestSet([e])) return latest
      return !latest || before(latest, e) ? e : latest
    }, null)
    const previous = last ? (getBestSet([last])?.set ?? null) : null
    lifts.push({
      track,
      name: today.exerciseName,
      best: best.set,
      previous,
      change: describeChange(previous, best.set),
      records: records.filter((r) => r.track === track).reverse(),
    })
  }
  return lifts
}
