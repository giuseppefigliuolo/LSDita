import type { CSSProperties } from 'react'
import { COLOR } from '../styles/tokens'

/** Pastel assigned to an exercise by its position in the session, shared by the list and the preview. */
const EXERCISE_COLORS = [
  { name: 'peach', bg: COLOR.pastelPeach, ray: COLOR.rayPeach },
  { name: 'mint', bg: COLOR.pastelMint, ray: COLOR.rayMint },
  { name: 'sage', bg: COLOR.pastelSage, ray: COLOR.raySage },
  { name: 'butter', bg: COLOR.pastelButter, ray: COLOR.rayButter },
  { name: 'lavender', bg: COLOR.pastelLavender, ray: COLOR.rayLavender },
] as const

/**
 * An exercise colour as a whole-screen background (the runner, the preview's
 * header): the full pastel by day; at night the night page itself, since a
 * pastel screen glares in the dark and a mix of the two turns muddy. --night
 * is 0 by day, 1 at night (src/index.css), so the day colour comes out exact.
 */
export const stageColor = (color: string) =>
  `color-mix(in srgb, ${color} calc(100% - 100% * var(--night, 0)), ${COLOR.page})`

/** The gaps between the sunburst's rays: the stage colour by day, clear at night */
export const stageBase = (color: string) =>
  `color-mix(in srgb, ${stageColor(color)} calc(100% - 100% * var(--night, 0)), transparent)`

/** The sunburst's rays: their own shade by day; at night the exercise colour at 9% (the preview's header) */
export const stageRay = (ray: string, bg: string) =>
  `color-mix(in srgb, color-mix(in srgb, ${ray} calc(100% - 100% * var(--night, 0)), ${bg}) calc(100% - 91% * var(--night, 0)), transparent)`

type ExerciseColor = (typeof EXERCISE_COLORS)[number]

/**
 * A running exercise's screen (.stage): its colour by day; at night the page
 * with full rays in a saturated shade of the colour (--ray-<name>), a glow and
 * a vignette, drawn by the .stage rules in src/index.css.
 */
export const stageStyle = (color: ExerciseColor) =>
  ({
    backgroundColor: stageColor(color.bg),
    '--stage-color': color.bg,
    '--stage-ray': `var(--ray-${color.name})`,
  }) as CSSProperties

export function getExerciseColor(index: number) {
  return EXERCISE_COLORS[index % EXERCISE_COLORS.length]
}
