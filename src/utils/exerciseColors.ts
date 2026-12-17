import { COLOR } from '../styles/tokens'

/** Pastel assigned to an exercise by its position in the session, shared by the list and the preview. */
const EXERCISE_COLORS = [
  { bg: COLOR.pastelPeach, ray: COLOR.rayPeach },
  { bg: COLOR.pastelMint, ray: COLOR.rayMint },
  { bg: COLOR.pastelSage, ray: COLOR.raySage },
  { bg: COLOR.pastelButter, ray: COLOR.rayButter },
  { bg: COLOR.pastelLavender, ray: COLOR.rayLavender },
] as const

/**
 * An exercise colour as a whole-screen background (the runner, the preview's
 * header): the full pastel by day; at night only 22% of it over the night page,
 * since a full pastel screen glares in the dark. --night is 0 by day, 1 at night
 * (src/index.css), so the day colour comes out exact.
 */
export const stageColor = (color: string) =>
  `color-mix(in srgb, ${color} calc(100% - 78% * var(--night, 0)), ${COLOR.page})`

/** The sunburst's rays over a stage colour: the same colour, at 35% at night */
export const stageRay = (ray: string, bg: string) =>
  `color-mix(in srgb, ${ray} calc(100% - 65% * var(--night, 0)), ${stageColor(bg)})`

export function getExerciseColor(index: number) {
  return EXERCISE_COLORS[index % EXERCISE_COLORS.length]
}
