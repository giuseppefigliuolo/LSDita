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
