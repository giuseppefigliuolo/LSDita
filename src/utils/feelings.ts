/** Post-session feeling, 1 (wrecked) to 5 (top), as picked on the workout complete screen */
export const FEELINGS = [
  { value: 1 as const, emoji: '😵', label: 'Distrutto' },
  { value: 2 as const, emoji: '😓', label: 'Duro' },
  { value: 3 as const, emoji: '💪', label: 'Bene' },
  { value: 4 as const, emoji: '🔥', label: 'Forte' },
  { value: 5 as const, emoji: '🚀', label: 'Top' },
]

export type Feeling = (typeof FEELINGS)[number]['value']

export function feelingOf(value: number | undefined) {
  return FEELINGS.find((f) => f.value === value)
}

export function isFeeling(value: unknown): value is Feeling {
  return FEELINGS.some((f) => f.value === value)
}

/**
 * The feeling of a session: saved on the session itself since v1.11, on its
 * note before (only when a note was written).
 */
export function getWorkoutFeeling(
  workout: { feeling?: number },
  note?: { feeling?: number },
): Feeling | undefined {
  if (isFeeling(workout.feeling)) return workout.feeling
  return isFeeling(note?.feeling) ? note.feeling : undefined
}
