import type { Exercise, LoggedSet, SetLogEntry } from '../types'
import { listRecords, topSet, type RecordEvent } from './setLog'
import { describeChange, type WeekChange } from './weekReport'

/** How a lift of the session went against the last time it was done */
export interface SessionLift {
  track: string
  name: string
  /** How its sets read: "+5 kg" of ballast on the bar, the reps alone with no kilos (see liftSetText) */
  equipment: Exercise['equipment']
  /** Today's top set: the most kilos, then the most reps (see topSet) */
  best: LoggedSet
  /** The top set of the lift's last session before this one; null the first time */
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
 * `exercises` (the day's), with its best set against the last time and the
 * records it set. A lift with no set logged today is left out.
 */
export function buildSessionReport(
  entries: readonly SetLogEntry[],
  runId: string,
  exercises: readonly Pick<Exercise, 'track' | 'equipment'>[],
): SessionLift[] {
  const records = listRecords(entries).filter((r) => r.runId === runId)
  const lifts: SessionLift[] = []
  const seen = new Set<string>()
  for (const { track, equipment } of exercises) {
    if (!track || seen.has(track)) continue
    seen.add(track)
    const today = entries.find((e) => e.track === track && e.runId === runId)
    const best = today && topSet([today])
    if (!today || !best) continue
    const earlier = entries.filter((e) => e.track === track && e.runId !== runId && before(e, today))
    const last = earlier.reduce<SetLogEntry | null>((latest, e) => {
      if (!topSet([e])) return latest
      return !latest || before(latest, e) ? e : latest
    }, null)
    const previous = last ? topSet([last]) : null
    lifts.push({
      track,
      name: today.exerciseName,
      equipment,
      best,
      previous,
      change: describeChange(previous, best),
      records: records.filter((r) => r.track === track).reverse(),
    })
  }
  return lifts
}
