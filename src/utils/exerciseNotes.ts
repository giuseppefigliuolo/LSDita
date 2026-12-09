import type { ExerciseNote } from '../types'
import { shortDateLabel } from './dateUtils'

export interface LatestNote {
  /** The most recently written note for the exercise */
  note: ExerciseNote
  /** How many notes the exercise has, the latest included */
  count: number
}

/**
 * The note to keep in sight for an exercise: the last one written (by
 * createdAt, the order the notes sheet lists them in), plus how many there
 * are. null when the exercise has none.
 */
export function latestExerciseNote(notes: ExerciseNote[], exerciseId: string): LatestNote | null {
  let latest: ExerciseNote | null = null
  let count = 0
  for (const n of notes) {
    if (n.exerciseId !== exerciseId) continue
    count++
    if (!latest || n.createdAt.localeCompare(latest.createdAt) > 0) latest = n
  }
  return latest ? { note: latest, count } : null
}

/** "12 nov" for this year's notes, "12 nov 2025" for older ones */
export function noteDateLabel(date: string, today: Date = new Date()): string {
  return shortDateLabel(date, today)
}

/** The slip's link: "tutte le note (3)", or just "apri la nota" when there is one */
export function allNotesLabel(count: number): string {
  return count > 1 ? `tutte le note (${count})` : 'apri la nota'
}
