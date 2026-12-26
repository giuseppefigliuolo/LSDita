import { useCallback, useState } from 'react'
import type { CompletedExercise, Exercise, LoggedSet, SetLogEntry } from '../types'
import { useSetLogStore } from '../store/useSetLogStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { useLiftWarmupStore } from '../store/useLiftWarmupStore'
import { liftPlan, type PreviewAt } from '../utils/liftPlan'
import type { PreviewLift } from '../components/timer/PreviewLiftCards'

interface UseLiftPlanInput {
  /** The run's set log, if it logs sets */
  setLog?: {
    runId: string
    plannedKg?: (entry: SetLogEntry) => number | undefined
    stallAdvice?: boolean
  }
  planned: Exercise[]
  exercises: Exercise[]
  done: CompletedExercise[]
  jumpsetPartner: number | null
  jumpsetDone: Record<number, number>
}

/**
 * The lifts of a run (liftPlan) with what changes along the way: the first
 * set's kilos picked in the preview, the warm-up switches, the warm-ups
 * done with a jumpset partner
 */
export function useLiftPlan({ setLog, planned, exercises, done, jumpsetPartner, jumpsetDone }: UseLiftPlanInput) {
  const entries = useSetLogStore((s) => s.entries)
  const kgSteps = useSetLogStore((s) => s.kgSteps)
  const barKg = useSettingsStore((s) => s.barKg)
  const loadAdvice = useSettingsStore((s) => s.loadAdvice)
  const warmupOff = useLiftWarmupStore((s) => s.off)
  const savedWarmups = useLiftWarmupStore((s) => s.saved)
  const setWarmup = useLiftWarmupStore((s) => s.setWarmup)
  const saveWarmup = useLiftWarmupStore((s) => s.saveWarmup)
  // Lifts already warmed up with their jumpset partner in this run: marked
  // once that shared warm-up is over, not when it starts (the partner skipped
  // whole in the middle of it leaves the lift its own warm-up)
  const [pairWarmed, setPairWarmed] = useState<ReadonlySet<number>>(() => new Set())
  // Lifts whose warm-up was switched back on in this run's preview although
  // an earlier lift had already warmed their muscles up (by track)
  const [warmAnyway, setWarmAnyway] = useState<ReadonlySet<string>>(() => new Set())
  // The first set's kilos picked in the preview for a lift with none on the
  // card and no history (by track): the set log keeps them once it's logged
  const [startKg, setStartKg] = useState<Readonly<Record<string, number>>>({})

  const markPairWarmed = useCallback(
    (index: number) => setPairWarmed((s) => (s.has(index) ? s : new Set(s).add(index))),
    [],
  )

  const plan = liftPlan({
    log: setLog ? { entries, runId: setLog.runId, plannedKg: setLog.plannedKg, stallAdvice: setLog.stallAdvice } : null,
    planned,
    exercises,
    done,
    jumpsetPartner,
    jumpsetDone,
    startKg,
    barKg,
    kgSteps,
    warmupOff,
    savedWarmups,
    warmAnyway,
    pairWarmed,
  })

  const toggleWarmup = (ex: Exercise, track: string, on: boolean) => {
    const { remember, anyway } = plan.toggleWarmup(ex, track, on)
    if (remember !== undefined) setWarmup(track, remember)
    if (anyway === true) setWarmAnyway((s) => new Set(s).add(track))
    if (anyway === false)
      setWarmAnyway((s) => {
        const next = new Set(s)
        next.delete(track)
        return next
      })
  }

  /** What the preview on screen shows about the lift's kilos, with its controls */
  const preview = (at: PreviewAt): PreviewLift => ({
    lastTime: plan.historyOf(at.exercise)[0],
    // Hints on the kilos, unless turned off in Impostazioni
    goUp: loadAdvice ? plan.goUpOf(at.exercise) : null,
    stall: loadAdvice ? plan.stallOf(at.exercise) : null,
    startKg: plan.startKgAt(at).map((row) => ({
      ...row,
      onChange: (kg: number) => setStartKg((all) => ({ ...all, [row.track]: kg })),
    })),
    warmups: plan.warmupsAt(at).map((row) => ({
      ...row,
      onToggle: () => toggleWarmup(row.exercise, row.track, row.on),
    })),
  })

  /** A warm-up changed with − and + is remembered for the lift, scaled from the kilos of its first set */
  const saveWarmupOf = (lift: Exercise, sets: LoggedSet[], workKg?: number) => {
    if (!lift.track) return
    saveWarmup(lift.track, { workKg: workKg ?? plan.suggestionFor(lift, 1).kg, sets })
  }

  return { ...plan, preview, markPairWarmed, saveWarmupOf }
}
