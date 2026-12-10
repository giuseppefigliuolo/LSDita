import type { Exercise } from '../types'
import { getLoadTag } from './loadTag'
import { countWord, numberToItalian } from './spokenText'
import { parseRepsRange } from './setLog'
import { CHRISTMAS_GREETING, isChristmasTime } from './christmas'

/**
 * Sentences the voice coach says, written for the screen's spelling ("20 mm",
 * "1,5 kg"): useSpeech's toSpoken turns them into words for the ear.
 */

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function seconds(n: number): string {
  return n === 1 ? 'un secondo' : `${numberToItalian(n)} secondi`
}

function reps(n: number): string {
  return n === 1 ? 'una ripetizione' : `${numberToItalian(n)} ripetizioni`
}

/**
 * "Cinque serie da dieci secondi", "Tre serie da otto ripetizioni", "Tre serie
 * da dieci a dodici ripetizioni", "Sei serie, sei ripetizioni da sette secondi"
 */
export function describeVolume(
  ex: Pick<Exercise, 'type' | 'sets' | 'repsPerSet' | 'hangTime'> & Partial<Pick<Exercise, 'repsTarget'>>,
): string {
  const sets = `${countWord(ex.sets, true)} serie`
  const range = ex.type === 'reps' ? parseRepsRange(ex.repsTarget) : null
  if (range) return capitalize(`${sets} da ${numberToItalian(range[0])} a ${reps(range[1])}`)
  if (ex.type === 'reps') return capitalize(`${sets} da ${reps(ex.repsPerSet)}`)
  if (ex.repsPerSet > 1) return capitalize(`${sets}, ${reps(ex.repsPerSet)} da ${seconds(ex.hangTime)}`)
  return capitalize(`${sets} da ${seconds(ex.hangTime)}`)
}

/** The load in a few words: "Togli 1,5 kg", "Zavorra +3 kg", "Peso corporeo", "Peso: zaino 10 kg" */
export function describeLoad(ex: Pick<Exercise, 'load' | 'resolvedLoad' | 'weight'>): string | null {
  const tag = getLoadTag(ex)
  if (!tag) return null
  switch (tag.kind) {
    case 'offload':
      return `Togli ${tag.value}`
    case 'ballast':
      return `Zavorra ${tag.value}`
    case 'bodyweight':
      return 'Peso corporeo'
    case 'free':
      return `Peso: ${tag.value}`
    default:
      // No CR yet: the screen says so, the voice keeps it short
      return null
  }
}

/**
 * Said when the workout moves on to the next exercise:
 * "Prossimo: Trave semi-arcuata 20 mm. Togli 1,5 kg. Cinque serie da dieci secondi."
 */
export function describeNextExercise(
  ex: Pick<Exercise, 'name' | 'type' | 'sets' | 'repsPerSet' | 'hangTime' | 'load' | 'resolvedLoad' | 'weight'> &
    Partial<Pick<Exercise, 'repsTarget'>>,
): string {
  const parts = [`Prossimo: ${ex.name.trim()}`]
  const load = describeLoad(ex)
  if (load) parts.push(load)
  parts.push(describeVolume(ex))
  return `${parts.join('. ')}.`
}

/**
 * A rest length the way a coach says it: "due minuti", "un minuto e mezzo",
 * "quarantacinque secondi". Whole and half minutes from one minute up,
 * seconds otherwise (75 → "settantacinque secondi").
 */
export function describeDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  if (s >= 60 && s % 30 === 0) {
    const minutes = Math.floor(s / 60)
    const head = minutes === 1 ? 'un minuto' : `${numberToItalian(minutes)} minuti`
    return s % 60 === 0 ? head : `${head} e mezzo`
  }
  return seconds(s)
}

/** Said when the rest between sets begins: "Riposo, due minuti" ("Riposo" alone when it has no length) */
export function describeSetRest(restSeconds: number): string {
  return restSeconds > 0 ? `Riposo, ${describeDuration(restSeconds)}` : 'Riposo'
}

/** Said on reaching the end-of-session screen; from 24 to 26 December it adds "Buon Natale, alé!" */
export function describeWorkoutComplete(now: Date = new Date()): string {
  const line = 'Allenamento completato! Grande lavoro!'
  return isChristmasTime(now) ? `${line} ${CHRISTMAS_GREETING}` : line
}
