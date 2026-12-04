import { COLOR } from '../styles/tokens'

/** Pastel assigned to an exercise by its position in the session, shared by the list and the preview. */
const EXERCISE_COLORS = [
  { bg: COLOR.pastelPeach, ray: COLOR.rayPeach },
  { bg: COLOR.pastelMint, ray: COLOR.rayMint },
  { bg: COLOR.pastelSage, ray: COLOR.raySage },
  { bg: COLOR.pastelButter, ray: COLOR.rayButter },
  { bg: COLOR.pastelLavender, ray: COLOR.rayLavender },
] as const

export function getExerciseColor(index: number) {
  return EXERCISE_COLORS[index % EXERCISE_COLORS.length]
}
