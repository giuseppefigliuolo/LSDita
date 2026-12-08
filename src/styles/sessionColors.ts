import type { DayType } from '../types'
import { COLOR } from './tokens'

/**
 * Pastel per session type, in hue families: the Home session tiles and the
 * Progressi calendar share it. Rest and unknown types have none.
 */
export const SESSION_GROUPS: { color: string; className: string; types: DayType[] }[] = [
  { color: COLOR.pastelPeach, className: 'bg-pastel-peach', types: ['finger_strength', 'test'] },
  { color: COLOR.pastelButter, className: 'bg-pastel-butter', types: ['pull_strength', 'boulder'] },
  { color: COLOR.pastelMint, className: 'bg-pastel-mint', types: ['power_endurance', 'lead'] },
  { color: COLOR.pastelSage, className: 'bg-pastel-sage', types: ['general_strength', 'climbing_gym'] },
  { color: COLOR.pastelLavender, className: 'bg-pastel-lavender', types: ['mobility', 'antagonists'] },
  { color: COLOR.pastelCoral, className: 'bg-pastel-coral', types: ['weights'] },
]

/** Tailwind background class of a session type */
export const SESSION_PASTEL: Record<string, string> = Object.fromEntries(
  SESSION_GROUPS.flatMap((g) => g.types.map((t) => [t, g.className])),
)

const PASTEL_COLOR: Record<string, string> = Object.fromEntries(
  SESSION_GROUPS.flatMap((g) => g.types.map((t) => [t, g.color])),
)

/** Pastel of a session type as a colour string (sand for rest and unknown types) */
export function sessionPastel(type: string): string {
  return PASTEL_COLOR[type] ?? COLOR.sand
}
