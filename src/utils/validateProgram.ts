import type {
  DayType,
  Equipment,
  Exercise,
  ExerciseSide,
  ExerciseType,
  GripType,
  Limb,
  TrainingProgram,
} from '../types'
import { isKgStep, MAX_KG_STEP } from './setLog'

const SIDE_VALUES: ExerciseSide[] = ['left', 'right', 'alternate_sets', 'alternate_reps']

const LIMB_VALUES: Limb[] = ['hand', 'foot']

const EQUIPMENT_VALUES: Equipment[] = [
  'hangboard',
  'wooden_balls',
  'pull_up_bar',
  'dumbbells',
  'fitness_band',
  'yoga_mat',
  'bodyweight',
  'barbell',
  'machine',
  'cable',
  'smith_machine',
  'ez_bar',
]

const EXERCISE_TYPE_VALUES: ExerciseType[] = [
  'timed_hang',
  'timed_hold',
  'repeaters',
  'reps',
  'timed_stretch',
]

const DAY_TYPE_VALUES: DayType[] = [
  'finger_strength',
  'pull_strength',
  'power_endurance',
  'general_strength',
  'mobility',
  'rest',
  'climbing_gym',
  'lead',
  'boulder',
  'antagonists',
  'test',
  'weights',
]

const GRIP_VALUES: GripType[] = [
  'half_crimp',
  'open_hand',
  'full_crimp',
  'three_finger_drag',
  'pinch',
  'sloper',
  'mixed',
]

export type ValidationResult =
  | { ok: true; program: TrainingProgram }
  | { ok: false; error: string }

export function validateProgramJson(raw: string): ValidationResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'JSON non valido: impossibile leggere il file.' }
  }
  return validateProgram(parsed)
}

export function validateProgram(data: unknown): ValidationResult {
  if (!isObject(data)) {
    return { ok: false, error: 'Il file non contiene un oggetto JSON.' }
  }

  const stringErr =
    expectString(data, 'id') ||
    expectString(data, 'name') ||
    expectString(data, 'description')
  if (stringErr) return fail(stringErr)

  if (typeof data.durationWeeks !== 'number' || data.durationWeeks <= 0) {
    return fail('Campo "durationWeeks" deve essere un numero positivo.')
  }

  if (data.issuedDate !== undefined && (typeof data.issuedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.issuedDate))) {
    return fail('Campo "issuedDate" deve essere una data AAAA-MM-GG.')
  }
  if (data.openEnded !== undefined && typeof data.openEnded !== 'boolean') {
    return fail('Campo "openEnded" deve essere true o false.')
  }
  if (data.steady !== undefined && typeof data.steady !== 'boolean') {
    return fail('Campo "steady" deve essere true o false.')
  }

  if (!Array.isArray(data.weeks) || data.weeks.length === 0) {
    return fail('Campo "weeks" deve essere un array non vuoto.')
  }

  if (data.weeks.length !== data.durationWeeks) {
    return fail(
      `Incoerenza: "durationWeeks" è ${data.durationWeeks} ma ci sono ${data.weeks.length} settimane.`
    )
  }

  for (let i = 0; i < data.weeks.length; i++) {
    const err = validateWeek(data.weeks[i], i)
    if (err) return fail(err)
  }

  return { ok: true, program: data as unknown as TrainingProgram }
}

function validateWeek(week: unknown, index: number): string | null {
  const ctx = `weeks[${index}]`
  if (!isObject(week)) return `${ctx} non è un oggetto.`

  if (typeof week.weekNumber !== 'number') {
    return `${ctx}.weekNumber deve essere un numero.`
  }
  const s =
    expectString(week, 'theme', ctx) || expectString(week, 'description', ctx)
  if (s) return s
  if (typeof week.volumeMultiplier !== 'number') {
    return `${ctx}.volumeMultiplier deve essere un numero.`
  }
  if (!Array.isArray(week.days)) {
    return `${ctx}.days deve essere un array.`
  }
  for (let i = 0; i < week.days.length; i++) {
    const err = validateDay(week.days[i], `${ctx}.days[${i}]`)
    if (err) return err
  }
  return null
}

/** Error message for the first invalid field of a session, or null when it's valid */
export function validateDay(day: unknown, ctx = 'day'): string | null {
  if (!isObject(day)) return `${ctx} non è un oggetto.`

  const s =
    expectString(day, 'dayOfWeek', ctx) ||
    expectString(day, 'title', ctx) ||
    expectString(day, 'icon', ctx) ||
    expectString(day, 'description', ctx)
  if (s) return s

  if (!isOneOf(day.type, DAY_TYPE_VALUES)) {
    return `${ctx}.type "${String(day.type)}" non valido. Valori ammessi: ${DAY_TYPE_VALUES.join(', ')}.`
  }

  if (day.optional !== undefined && typeof day.optional !== 'boolean') {
    return `${ctx}.optional deve essere true o false.`
  }

  if (!Array.isArray(day.exercises)) {
    return `${ctx}.exercises deve essere un array.`
  }

  for (let i = 0; i < day.exercises.length; i++) {
    const err = validateExercise(day.exercises[i], `${ctx}.exercises[${i}]`)
    if (err) return err
  }
  return null
}

function validateExercise(ex: unknown, ctx: string): string | null {
  if (!isObject(ex)) return `${ctx} non è un oggetto.`

  const s =
    expectString(ex, 'id', ctx) ||
    expectString(ex, 'name', ctx) ||
    expectString(ex, 'description', ctx) ||
    expectString(ex, 'illustration', ctx)
  if (s) return s

  if (!isOneOf(ex.equipment, EQUIPMENT_VALUES)) {
    return `${ctx}.equipment "${String(ex.equipment)}" non valido. Valori ammessi: ${EQUIPMENT_VALUES.join(', ')}.`
  }

  if (!isOneOf(ex.type, EXERCISE_TYPE_VALUES)) {
    return `${ctx}.type "${String(ex.type)}" non valido. Valori ammessi: ${EXERCISE_TYPE_VALUES.join(', ')}.`
  }

  if (ex.grip !== undefined && !isOneOf(ex.grip, GRIP_VALUES)) {
    return `${ctx}.grip "${String(ex.grip)}" non valido. Valori ammessi: ${GRIP_VALUES.join(', ')}.`
  }

  const numFields: (keyof Exercise)[] = [
    'sets',
    'repsPerSet',
    'hangTime',
    'restBetweenReps',
    'restBetweenSets',
  ]
  for (const key of numFields) {
    if (typeof ex[key] !== 'number') {
      return `${ctx}.${key} deve essere un numero.`
    }
  }

  if (ex.weight !== undefined && typeof ex.weight !== 'string') {
    return `${ctx}.weight deve essere una stringa.`
  }
  if (ex.notes !== undefined && typeof ex.notes !== 'string') {
    return `${ctx}.notes deve essere una stringa.`
  }
  if (ex.canFinishEarly !== undefined && typeof ex.canFinishEarly !== 'boolean') {
    return `${ctx}.canFinishEarly deve essere true o false.`
  }
  if (ex.side !== undefined && !isOneOf(ex.side, SIDE_VALUES)) {
    return `${ctx}.side "${String(ex.side)}" non valido. Valori ammessi: ${SIDE_VALUES.join(', ')}.`
  }
  if (ex.limb !== undefined && !isOneOf(ex.limb, LIMB_VALUES)) {
    return `${ctx}.limb "${String(ex.limb)}" non valido. Valori ammessi: ${LIMB_VALUES.join(', ')}.`
  }
  for (const key of ['repsTarget', 'track', 'jumpset'] as const) {
    if (ex[key] !== undefined && (typeof ex[key] !== 'string' || ex[key] === '')) {
      return `${ctx}.${key} deve essere una stringa non vuota.`
    }
  }
  for (const key of ['targetKg', 'kgStep'] as const) {
    const v = ex[key]
    if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v) || v < 0)) {
      return `${ctx}.${key} deve essere un numero non negativo.`
    }
  }
  if (ex.kgStep !== undefined && !isKgStep(ex.kgStep)) {
    return `${ctx}.kgStep deve essere maggiore di zero e al massimo ${MAX_KG_STEP}.`
  }
  if (ex.approachSets !== undefined && ex.approachSets !== 3) {
    return `${ctx}.approachSets può essere solo 3.`
  }
  const extrasError = validateExtras(ex, ctx)
  if (extrasError) return extrasError
  if (ex.alternative !== undefined) {
    if (isObject(ex.alternative) && ex.alternative.alternative !== undefined) {
      return `${ctx}.alternative non può avere a sua volta un'alternativa.`
    }
    const err = validateExercise(ex.alternative, `${ctx}.alternative`)
    if (err) return err
  }
  return null
}

/** Dropset and rest-pause: whole counts, sensible seconds, a drop by % or by kg */
function validateExtras(ex: Record<string, unknown>, ctx: string): string | null {
  const count = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 10
  const seconds = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 300
  const flag = (v: unknown) => v === undefined || typeof v === 'boolean'
  if (ex.dropset !== undefined) {
    const d = ex.dropset
    if (!isObject(d)) return `${ctx}.dropset deve essere un oggetto.`
    if (!count(d.drops)) return `${ctx}.dropset.drops deve essere un intero da 1 a 10.`
    if (d.percent !== undefined && (typeof d.percent !== 'number' || !(d.percent > 0 && d.percent < 100))) {
      return `${ctx}.dropset.percent deve essere tra 0 e 100.`
    }
    if (d.kg !== undefined && (typeof d.kg !== 'number' || !(d.kg > 0))) {
      return `${ctx}.dropset.kg deve essere un numero maggiore di zero.`
    }
    if (d.percent !== undefined && d.kg !== undefined) return `${ctx}.dropset: usa percent oppure kg, non entrambi.`
    if (d.restSeconds !== undefined && !seconds(d.restSeconds)) return `${ctx}.dropset.restSeconds deve essere tra 0 e 300.`
    if (!flag(d.everySet)) return `${ctx}.dropset.everySet deve essere true o false.`
  }
  if (ex.restPause !== undefined) {
    const r = ex.restPause
    if (!isObject(r)) return `${ctx}.restPause deve essere un oggetto.`
    if (!count(r.miniSets)) return `${ctx}.restPause.miniSets deve essere un intero da 1 a 10.`
    if (!seconds(r.restSeconds)) return `${ctx}.restPause.restSeconds deve essere tra 0 e 300.`
    if (r.reps !== undefined && !count(r.reps)) return `${ctx}.restPause.reps deve essere un intero da 1 a 10.`
    if (!flag(r.everySet)) return `${ctx}.restPause.everySet deve essere true o false.`
  }
  if (ex.dropset !== undefined && ex.restPause !== undefined) {
    return `${ctx}: dropset e restPause insieme non sono previsti, scegline uno.`
  }
  return null
}

function expectString(
  obj: Record<string, unknown>,
  key: string,
  ctx?: string
): string | null {
  if (typeof obj[key] !== 'string' || obj[key] === '') {
    return `${ctx ? ctx + '.' : ''}${key} deve essere una stringa non vuota.`
  }
  return null
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}

function isOneOf<T extends string>(value: unknown, allowed: T[]): value is T {
  return typeof value === 'string' && (allowed as string[]).includes(value)
}

function fail(error: string): ValidationResult {
  return { ok: false, error }
}
