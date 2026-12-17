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
 * header): the full pastel by day; at night the night page itself, since a
 * pastel screen glares in the dark and a mix of the two turns muddy. The
 * colour comes back as a glow (stageHalo) and faint rays (stageRay). --night
 * is 0 by day, 1 at night (src/index.css), so the day colour comes out exact.
 */
export const stageColor = (color: string) =>
  `color-mix(in srgb, ${color} calc(100% - 100% * var(--night, 0)), ${COLOR.page})`

/** The gaps between the sunburst's rays: the stage colour by day, clear at night so the glow shows */
export const stageBase = (color: string) =>
  `color-mix(in srgb, ${stageColor(color)} calc(100% - 100% * var(--night, 0)), transparent)`

/** The sunburst's rays: their own shade by day; at night the exercise colour at 9% */
export const stageRay = (ray: string, bg: string) =>
  `color-mix(in srgb, color-mix(in srgb, ${ray} calc(100% - 100% * var(--night, 0)), ${bg}) calc(100% - 91% * var(--night, 0)), transparent)`

/** At night, a warm glow of the exercise colour behind the middle of the screen (none by day) */
export const stageHalo = (color: string) =>
  `radial-gradient(circle at 50% 42%, color-mix(in srgb, ${color} calc(18% * var(--night, 0)), transparent) 0%, transparent 62%)`

export function getExerciseColor(index: number) {
  return EXERCISE_COLORS[index % EXERCISE_COLORS.length]
}
