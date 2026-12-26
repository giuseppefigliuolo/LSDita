export type GripType = 'half_crimp' | 'open_hand' | 'full_crimp' | 'three_finger_drag' | 'pinch' | 'sloper' | 'mixed'

export type Equipment =
  | 'hangboard'
  | 'wooden_balls'
  | 'pull_up_bar'
  | 'dumbbells'
  | 'fitness_band'
  | 'yoga_mat'
  | 'bodyweight'
  | 'barbell'
  | 'machine'
  | 'cable'
  | 'smith_machine'
  | 'ez_bar'

export type ExerciseType = 'timed_hang' | 'timed_hold' | 'repeaters' | 'reps' | 'timed_stretch'

export type DayType =
  | 'finger_strength'
  | 'pull_strength'
  | 'power_endurance'
  | 'general_strength'
  | 'mobility'
  | 'rest'
  | 'climbing_gym'
  | 'lead'
  | 'boulder'
  | 'antagonists'
  | 'test'
  | 'weights'

export type DayIntensity = 'alta' | 'media' | 'bassa'

export type WorkoutPhase = 'idle' | 'preview' | 'countdown' | 'hanging' | 'resting' | 'set_rest' | 'exercise_complete' | 'workout_complete' | 'paused'

export interface Exercise {
  id: string
  name: string
  description: string
  equipment: Equipment
  type: ExerciseType
  grip?: GripType
  illustration: string
  sets: number
  repsPerSet: number
  hangTime: number
  restBetweenReps: number
  restBetweenSets: number
  weight?: string
  notes?: string
  difficulty?: 'facile' | 'medio' | 'hard'
  /** Load derived from a benchmark (e.g. CR): resolved into `weight` and `resolvedLoad` at runtime */
  load?: ExerciseLoad
  /**
   * Runtime only, filled by resolveProgramLoads next to `weight` for exercises
   * with a `load`: the same load as numbers, for the load tag. Ignore it when
   * `load` is missing (an edited day may keep a stale copy).
   */
  resolvedLoad?: ResolvedLoad
  /** `sets` is an upper bound (e.g. a ramp-up test): the runner lets you end it as completed after any set */
  canFinishEarly?: boolean
  /** One-sided exercise: which side works, shown by the runner's left/right marker */
  side?: ExerciseSide
  /** What the side marker draws (default hand) */
  limb?: Limb
  /** Reps as the coach writes them when not one number ("8–10", "8 · 8 · 6"); `repsPerSet` is the number to aim for */
  repsTarget?: string
  /**
   * Log kg × reps for every set. Exercises with the same key share one history
   * (the same lift in every week of the plan).
   */
  track?: string
  /** Kilos the set log starts from (the planned load) */
  targetKg?: number
  /** Kilos one tap on −/+ changes in the set log (default 2.5) */
  kgStep?: number
  /**
   * Done as a jumpset with the exercise next to it that has the same key:
   * one set of each in turn, a minute's rest between the two, the set rest
   * after the second.
   */
  jumpset?: string
  /**
   * Warm-up sets the card asks for before this lift (3), whatever kind of
   * lift it is and even with its muscles already warm; without it the app
   * decides (see liftWarmup)
   */
  approachSets?: 3
  /** "Oppure": an exercise that can be done in place of this one */
  alternative?: Exercise
  /** After the set (the last one, unless `everySet`): drops at a lower weight, no real rest */
  dropset?: DropsetSpec
  /** After the set (the last one, unless `everySet`): mini-sets at the same weight after a short rest */
  restPause?: RestPauseSpec
}

/** Dropset: `drops` more sets, each `percent` % (or `kg` kilos) lighter than the one before */
export interface DropsetSpec {
  drops: number
  percent?: number
  kg?: number
  /** Seconds to change the weight before each drop (default 10) */
  restSeconds?: number
  /** After every set, not only the last */
  everySet?: boolean
}

/** Rest-pause: `miniSets` more sets at the same weight, each after `restSeconds` (e.g. 15) */
export interface RestPauseSpec {
  miniSets: number
  restSeconds: number
  /** Reps to aim for in each mini-set (default a third of the main set's) */
  reps?: number
  /** After every set, not only the last */
  everySet?: boolean
}

/**
 * left/right: the whole exercise on that side. alternate_sets: set 1 left,
 * set 2 right… alternate_reps: rep 1 left, rep 2 right… within every set.
 */
export type ExerciseSide = 'left' | 'right' | 'alternate_sets' | 'alternate_reps'

export type Limb = 'hand' | 'foot'

export interface ExerciseLoad {
  /** Id of the benchmark test the percentage refers to */
  test: string
  percent: number
}

/** An ExerciseLoad worked out from the latest benchmark result and the bodyweight */
export interface ResolvedLoad {
  testLabel: string
  percent: number
  reference: number | null
  total: number | null
  /** bodyweight − total: positive = weight to take off, negative = weight to add */
  offload: number | null
  /** Kilos added in the session over the card's total (negative = taken off): see adjustResolvedLoad */
  adjust?: number
}

/** Read-only block of instructions (parts of a session that aren't timer-driven) */
export interface GuideSection {
  title: string
  /** Short time hint, e.g. "60–80'" */
  duration?: string
  body?: string
  items?: string[]
  /** Rendered after the exercises list instead of before */
  afterExercises?: boolean
  /** Where the falls happen: the "Scala del volo" card follows this section, to log the day's falls */
  fallLadder?: boolean
}

export interface TrainingDay {
  dayOfWeek: string
  /** Short session name (e.g. "S1"); replaces the positional "Sessione N" */
  label?: string
  /** Not tied to a weekday: `dayOfWeek` is just a route key (e.g. "casa-a") */
  anytime?: boolean
  /** Repeated on most days: "done" means done today, not this week */
  daily?: boolean
  /** Extra session ("facoltativa"): the week is complete without it */
  optional?: boolean
  type: DayType
  title: string
  icon: string
  description: string
  exercises: Exercise[]
  intensity?: DayIntensity
  /**
   * Shown instead of the duration computed from the exercises: only on a
   * session with a guide, whose time isn't all in its exercises (a climbing session)
   */
  durationLabel?: string
  /** Heading of the exercises list (defaults to "Esercizi") */
  exercisesTitle?: string
  /** Short hint shown under the exercises heading */
  exercisesNote?: string
  /** When set, the day links to the program's warm-up with this hint */
  warmupNote?: string
  guide?: GuideSection[]
  /** The session includes benchmark tests: link to the results page */
  recordsTests?: boolean
}

export interface TrainingWeek {
  weekNumber: number
  theme: string
  description: string
  volumeMultiplier: number
  days: TrainingDay[]
}

export interface TrainingProgram {
  id: string
  name: string
  description: string
  durationWeeks: number
  weeks: TrainingWeek[]
  /** Fixed calendar start (ISO date of week 1's Monday); overrides the user's start date */
  startDate?: string
  /**
   * The program goes on after its last week (a coach's card, until the next
   * one comes): the weeks keep counting, 7, 8…, and each repeats the last one.
   * Without it the last week is the program's last, however long you stay.
   */
  openEnded?: boolean
  /**
   * Every week from the last one on is the same, with no progression to
   * finish (a run-in week, then the card as it is): the last week isn't
   * "Progressione completata!" and the next ones aren't past the card.
   * Goes with `openEnded`.
   */
  steady?: boolean
  /** The day the coach wrote the card (YYYY-MM-DD): it can't have started before */
  issuedDate?: string
  warmup?: WarmupProtocol
  benchmarks?: BenchmarkConfig
  /** "Bilancio" at the program's end: what to pick up next, one point each */
  next?: string[]
}

export interface WarmupProtocol {
  title: string
  description: string
  /** Short hint on the Dashboard card, e.g. "30'" */
  summary?: string
  sections: GuideSection[]
  /** Finger ramp as % of the day's load, computed from the week's loaded exercises */
  rampPercents?: number[]
}

export interface BenchmarkPhase {
  id: string
  label: string
  /** Few letters for the progress row on the Test page, e.g. "Sett. 0"; defaults to `label` */
  shortLabel?: string
  dates: string
  /** Program week in which the phase's tests are done */
  weekNumber: number
}

export interface BenchmarkTest {
  id: string
  label: string
  /** Unit shown next to numeric values; omit for free-text results */
  unit?: string
  howTo: string
  /** Show the value as % of bodyweight (reference loads) */
  percentOfBodyweight?: boolean
  /** A smaller number is the better result (a time to finish, a level of assistance); higher wins otherwise */
  lowerIsBetter?: boolean
  /** Pre-filled results by phase id */
  initial?: Record<string, string>
}

export interface BenchmarkConfig {
  description: string
  /** What the tests cover, shown on the sessions that record them */
  summary?: string
  bodyweightKg: number
  phases: BenchmarkPhase[]
  tests: BenchmarkTest[]
}

export interface CompletedWorkout {
  id: string
  date: string
  weekNumber: number
  /**
   * The program the session belongs to. Missing on sessions saved before
   * 1.28.0: there a `weights` day is the gym's (see isGymWorkout).
   */
  programId?: ProgramId
  dayType: DayType
  dayTitle: string
  completedAt: string
  durationSeconds: number
  /**
   * Time under tension: seconds in the work phase of timed exercises (rests,
   * countdowns and pauses left out). Missing on sessions saved before 1.19.0.
   */
  hangSeconds?: number
  exercisesCompleted: number
  exercisesTotal: number
  skippedExercises: string[]
  /** Session interrupted before reaching the end (app closed/crashed mid-workout). */
  partial?: boolean
  /**
   * "Come ti senti?", saved with the session even without a note. Older
   * records only have it on their WorkoutNote: read it with getWorkoutFeeling.
   */
  feeling?: 1 | 2 | 3 | 4 | 5
  /** The exercises done to the end, in order. Missing on sessions saved before 1.22.0. */
  exercises?: CompletedExercise[]
  /**
   * Written down after, without the timer ("Registra a mano"): its time and
   * time hung are estimated from the sets done
   */
  manual?: boolean
}

/** One exercise of a session, as it went: "L'ultima volta" in the exercise preview */
export interface CompletedExercise {
  exerciseId: string
  name: string
  setsDone: number
  /** Sets the program planned (the preview can change them) */
  setsPlanned: number
  /**
   * CR load on the hangboard: total kilos and bodyweight − total (positive =
   * taken off), as hung (the card's, moved by "−1 / +1" in the session)
   */
  load?: { total: number; offload: number; /** The card's total, when the session moved it */ planned?: number }
  /** Free-text weight of the program ("8 kg") */
  weight?: string
}

export interface WorkoutNote {
  id: string
  workoutId: string
  date: string
  text: string
  feeling?: 1 | 2 | 3 | 4 | 5
}

export interface ExerciseNote {
  id: string
  exerciseId: string
  date: string
  createdAt: string
  text: string
}

export interface TimerState {
  phase: WorkoutPhase
  currentExerciseIndex: number
  currentSet: number
  currentRep: number
  timeRemaining: number
  totalTime: number
  isPaused: boolean
}

export type ProgramId =
  | 'home'
  | 'travel'
  | 'hypertrophy'
  | 'girl_workout'
  | 'lead_autumn_2026'
  | 'margherita'
  | 'chiurazzi_ottobre'
  | 'salvatore_ipertrofia'
  | 'custom'

export type ClimbStyle = 'boulder' | 'sport' | 'multipitch' | 'trad' | 'gym'
export type AscentType = 'onsight' | 'flash' | 'redpoint' | 'project'

export interface Climb {
  id: string
  date: string
  name: string
  grade: string
  style: ClimbStyle
  ascentType: AscentType
  attempts?: number
  location: string
  rating: 1 | 2 | 3 | 4 | 5
  notes?: string
  /** Followed in "Progetti in corso" on the Logbook; set from the climb's sheet, off by default */
  pinned?: boolean
}

/** How the rest countdowns are shown: "2:30" (minutes) or "150" (seconds) */
export type RestClock = 'minutes' | 'seconds'

export interface AppSettings {
  soundEnabled: boolean
  voiceEnabled: boolean
  /** Quick mute for beeps and voice, independent of the individual toggles. */
  muted: boolean
  vibrationEnabled: boolean
  volume: number
  selectedProgram: ProgramId
  countdownDuration: number
  currentWeek: number | null
  customProgram: TrainingProgram | null
  dayOverrides: Record<string, TrainingDay>
  lastBackupAt: string | null
  /** The gym app: the card's own branding (see components/pt/brand), the gym cards, no climbing pages */
  ptMode: boolean
  /** Program to go back to when PT mode is turned off */
  programBeforePt: ProgramId | null
  /** The climbing week picked by hand, back when PT mode is turned off (PT mode goes by its start date) */
  weekBeforePt: number | null
  /** The free timer's last reps and seconds, back on the next visit */
  timerConfig: TimerConfig
  /** Saved from the free timer, shown after the built-in presets */
  timerPresets: TimerPreset[]
  /** Barbell weight for the plate calculator, kg */
  barKg: number
  /** Plate sizes the gym has, kg, for the plate calculator */
  plates: number[]
  /** Kilos a tap moves the hangboard load in "Il carico di oggi", by grip (exercise name); missing = 1 kg */
  hangSteps: Record<string, number>
  /** Rest countdowns as "2:30" (minutes, the default) or "150" (seconds) */
  restClock: RestClock
  /** The preview's hints on the kilos ("Pronto a salire", "Fermo da 3 volte"); on by default */
  loadAdvice: boolean
}

export interface TimerConfig {
  reps: number
  workTime: number
  restTime: number
}

/** A free timer preset; its name ("6×10/50") is also its id */
export interface TimerPreset extends TimerConfig {
  name: string
}

/** One set as done: kilos on the bar (or the dumbbell, the stack) and reps */
export interface LoggedSet {
  kg: number
  reps: number
}

/** The sets of one tracked exercise in one run of a session */
export interface SetLogEntry {
  /** `${track}:${runId}` */
  id: string
  track: string
  exerciseName: string
  programId: ProgramId
  weekNumber: number
  /** Local date, YYYY-MM-DD */
  date: string
  /** Identity of the run (its start time), so a resumed run keeps filling the same entry */
  runId: string
  /** Index = set number − 1; a hole is a set not logged */
  sets: (LoggedSet | null)[]
  /** Drops or rest-pause mini-sets done after a set, by set number (1-based) */
  extras?: Record<number, LoggedSet[]>
}

/**
 * One session of falls on the "scala del volo" (the program's fall ladder):
 * the highest level fallen at, how many falls, and the highest anxiety of
 * the day, 0–10. One per day.
 */
export interface FallSession {
  id: string
  /** Local date, YYYY-MM-DD */
  date: string
  /** 1–7, the rung of the ladder */
  level: number
  falls: number
  /** 0–10, the worst fall of the day */
  anxiety: number
}

/** The body measurements of one day (cm, except the weight in kg); a missing one wasn't taken */
export interface BodyEntry {
  id: string
  /** Local date, YYYY-MM-DD */
  date: string
  weightKg?: number
  braccio?: number
  petto?: number
  vita?: number
  fianchi?: number
  coscia?: number
  /** Progress photo, kept in IndexedDB under this id */
  photoId?: string
}
