import type { CompletedExercise, Exercise, SetLogEntry } from '../types'
import {
  DEFAULT_KG_STEP,
  detectStall,
  getTrackHistory,
  liftSetText,
  readyToGoUp,
  repsGoal,
  setLogEntryId,
  suggestSet,
  type Stall,
} from './setLog'
import {
  formatWarmup,
  liftedInKg,
  pairWarmups,
  warmedUpBy,
  warmupSets,
  type SavedWarmup,
  type WarmupSet,
} from './liftWarmup'

export interface LiftPlanInput {
  /** The run's set log; null when the session logs no sets (nothing to plan) */
  log: {
    entries: SetLogEntry[]
    runId: string
    /** The load the card planned for a past entry's lift in its week */
    plannedKg?: (entry: SetLogEntry) => number | undefined
    /** False in a deload week: no "Fermo da 3 volte" */
    stallAdvice?: boolean
  } | null
  /** The session as planned (each lift with its "oppure") */
  planned: Exercise[]
  /** The session as run (the "oppure" picked) */
  exercises: Exercise[]
  /** The exercises done or skipped so far, in order */
  done: CompletedExercise[]
  /** The jumpset partner of the exercise on screen, and the sets each jumpset exercise has done */
  jumpsetPartner: number | null
  jumpsetDone: Record<number, number>
  /** The first set's kilos picked in the preview, by track */
  startKg: Readonly<Record<string, number>>
  barKg: number
  /** The −/+ step picked for a lift, by track */
  kgSteps: Readonly<Record<string, number>>
  /** Lifts whose warm-up is turned off, by track */
  warmupOff: readonly string[]
  savedWarmups: Readonly<Record<string, SavedWarmup>>
  /** Lifts warmed up although already warm (or switched off for good), for this run (by track) */
  warmAnyway: ReadonlySet<string>
  /** Lifts (by index) already warmed up with their jumpset partner in this run */
  pairWarmed: ReadonlySet<number>
}

/** The preview on screen: set `set` of the exercise at `index`, as shown */
export interface PreviewAt {
  index: number
  exercise: Exercise
  set: number
}

/** "Con che peso parti?" for one lift */
export interface StartKgPlan {
  track: string
  exercise: Exercise
  kg: number
  /** Kilos per −/+ tap */
  step: number
  /** Its warm-up starts from these kilos (none for a lift whose muscles are already warm) */
  warmsUp: boolean
}

/** The preview's warm-up row of one lift */
export interface WarmupPlan {
  track: string
  exercise: Exercise
  /** "50 kg × 6 · 70 kg × 3" */
  plan: string
  /** The first real set it leads to: "90 kg × 5" */
  then: string
  on: boolean
  /** The lift done earlier that already warmed the muscles up */
  warmFrom?: string
}

/** What the preview's warm-up switch changes: the lift's setting for good, and/or this run's "anyway" */
export interface WarmupToggle {
  remember?: boolean
  anyway?: boolean
}

/**
 * The lifts of a run as they go: the kilos each set starts from, the warm-up
 * before the first one and what the preview asks or warns about
 */
export function liftPlan(input: LiftPlanInput) {
  const { log, planned, exercises, done, jumpsetPartner, jumpsetDone, startKg, kgSteps, warmupOff, warmAnyway, pairWarmed } =
    input

  const historyOf = (ex: Exercise): SetLogEntry[] =>
    ex.track && log ? getTrackHistory(log.entries, ex.track, log.runId) : []

  /** This run's entry of a lift, if it has logged a set yet */
  const thisRunOf = (ex: Exercise): SetLogEntry | undefined =>
    ex.track && log ? log.entries.find((e) => e.id === setLogEntryId(ex.track!, log.runId)) : undefined

  /**
   * What the set log starts from for set `set` of a lift: this run, else last
   * time, else the card, else the kilos picked in the preview
   */
  const suggestionFor = (ex: Exercise, set: number) => {
    const last = historyOf(ex)[0]
    const picked = ex.track != null && ex.targetKg == null ? startKg[ex.track] : undefined
    const card = picked != null ? { ...ex, targetKg: picked } : ex
    return suggestSet(card, set, thisRunOf(ex), last, last && log?.plannedKg?.(last))
  }

  /** A lift in kilos about to start with nothing to start from: no kilos on the card, never done */
  const needsStartKg = (ex: Exercise) =>
    !!ex.track &&
    !!log &&
    liftedInKg(ex) &&
    ex.targetKg == null &&
    historyOf(ex).length === 0 &&
    !thisRunOf(ex)?.sets.some((s) => s != null)

  /** The −/+ step of a lift's kilos: the one picked, else the card's */
  const stepOf = (ex: Exercise) => (ex.track ? kgSteps[ex.track] : undefined) ?? ex.kgStep ?? DEFAULT_KG_STEP

  /**
   * The warm-up sets before a lift's first set, from the kilos it starts
   * with: none once that set is logged (a run picked up again)
   */
  const warmupFor = (ex: Exercise): WarmupSet[] => {
    if (!ex.track || !log || thisRunOf(ex)?.sets[0]) return []
    const first = suggestionFor(ex, 1)
    return warmupSets(ex, first.kg, first.reps, input.barKg, input.savedWarmups[ex.track])
  }

  /** The lifts done in this run so far (a set at least), as run: with the "oppure" if picked */
  const doneLifts = done.flatMap((d) => {
    if (d.setsDone <= 0) return []
    const lift =
      exercises.find((e) => e.id === d.exerciseId) ??
      planned.map((e) => (e.alternative?.id === d.exerciseId ? e.alternative : e)).find((e) => e.id === d.exerciseId)
    return lift ? [lift] : []
  })

  /** The lift done earlier that warmed up this one's muscles, unless its warm-up was asked for anyway */
  const warmFrom = (ex: Exercise) => (ex.track && !warmAnyway.has(ex.track) ? warmedUpBy(ex, doneLifts) : null)

  /** Whether a lift warms up: not when switched off, nor when its muscles are already warm, unless asked for anyway */
  const warmupOn = (ex: Exercise) =>
    !!ex.track && (warmAnyway.has(ex.track) || (!warmupOff.includes(ex.track) && !warmFrom(ex)))

  /**
   * The preview's switch, from `on`: off for the lift (remembered), or on; a
   * lift that was already warm is turned on (and back off) for this run only,
   * so one switched off for good stays off next time
   */
  const toggleWarmup = (ex: Exercise, track: string, on: boolean): WarmupToggle => {
    const warm = warmedUpBy(ex, doneLifts) != null
    if (on) return warmAnyway.has(track) ? { anyway: false, ...(!warm && { remember: false }) } : { remember: false }
    return warm ? { anyway: true } : { remember: true }
  }

  /** The jumpset partner (index) of the exercise on screen while it hasn't done a set */
  const partnerWaiting =
    jumpsetPartner != null && (jumpsetDone[jumpsetPartner] ?? 0) === 0 ? jumpsetPartner : undefined

  /**
   * The warm-up before the first set of the lift at `index`, starting now: a
   * lift whose jumpset partner hasn't started warms up together with it, a set
   * each (`partner`: its index); once that warm-up is over the partner starts
   * with none of its own
   */
  const warmupNow = (ex: Exercise, index: number): { sets: WarmupSet[]; partner?: number } => {
    if (pairWarmed.has(index)) return { sets: [] }
    const own = warmupOn(ex) ? warmupFor(ex) : []
    const partner = partnerWaiting != null ? exercises[partnerWaiting] : undefined
    const theirs = partner && warmupOn(partner) ? warmupFor(partner) : []
    if (partnerWaiting == null || !partner || theirs.length === 0) return { sets: own }
    return { sets: pairWarmups(own, theirs, partner), partner: partnerWaiting }
  }

  /**
   * The lifts (by index) starting with the preview of set `at.set` of
   * `at.exercise` (as on screen, the preview's changes in it): it, and its
   * jumpset partner if waiting
   */
  const startingAt = (at: PreviewAt) =>
    [at.set === 1 ? at.index : null, partnerWaiting ?? null]
      .filter((i): i is number => i != null)
      .sort((a, b) => a - b)
      .map((i) => ({ index: i, exercise: i === at.index ? at.exercise : exercises[i] }))

  /** "Con che peso parti?": the lifts starting with this preview that have nothing to start from */
  const startKgAt = (at: PreviewAt): StartKgPlan[] =>
    startingAt(at).flatMap(({ index, exercise: ex }) => {
      if (!ex.track || !needsStartKg(ex)) return []
      return [{ track: ex.track, exercise: ex, kg: startKg[ex.track] ?? 0, step: stepOf(ex), warmsUp: !pairWarmed.has(index) && warmupOn(ex) }]
    })

  /** The warm-up rows of the lifts starting with this preview (none for one already warmed up with its partner) */
  const warmupsAt = (at: PreviewAt): WarmupPlan[] =>
    startingAt(at)
      .filter(({ index }) => !pairWarmed.has(index))
      .flatMap(({ exercise: ex }) => {
        const sets = warmupFor(ex)
        if (sets.length === 0 || !ex.track) return []
        const first = suggestionFor(ex, 1)
        return [
          {
            track: ex.track,
            exercise: ex,
            plan: formatWarmup(ex, sets),
            then: liftSetText(ex, first.kg, repsGoal(ex, 1)),
            on: warmupOn(ex),
            warmFrom: warmupOff.includes(ex.track) ? undefined : warmFrom(ex)?.name,
          },
        ]
      })

  /** "Fermo da 3 volte": a lift in kilos stuck at the same load (not in a deload week) */
  const stallOf = (ex: Exercise): Stall | null =>
    ex.track && log && log.stallAdvice !== false && liftedInKg(ex)
      ? detectStall(ex, historyOf(ex), stepOf(ex), log.plannedKg)
      : null

  /** "Pronto a salire": the kilos to try, when last time closed every set at the top of the range */
  const goUpOf = (ex: Exercise): { from: number; to: number } | null =>
    readyToGoUp(ex, historyOf(ex)[0]?.sets, stepOf(ex))

  return {
    historyOf,
    thisRunOf,
    suggestionFor,
    needsStartKg,
    warmupFor,
    warmFrom,
    warmupOn,
    toggleWarmup,
    warmupNow,
    startKgAt,
    warmupsAt,
    stallOf,
    goUpOf,
  }
}

export type LiftPlan = ReturnType<typeof liftPlan>
