import type { Equipment, Exercise, GripType } from '../types'

export const equipmentLabels: Record<Equipment, string> = {
  hangboard: 'Hangboard',
  wooden_balls: 'Sfere legno',
  pull_up_bar: 'Sbarra',
  dumbbells: 'Manubri',
  fitness_band: 'Elastico',
  yoga_mat: 'Tappetino',
  bodyweight: 'Corpo libero',
  barbell: 'Bilanciere',
  machine: 'Macchina',
  cable: 'Cavi',
  smith_machine: 'Multipower',
  ez_bar: 'Bilanciere EZ',
}

export const gripLabels: Record<GripType, string> = {
  half_crimp: 'Semi-arcuata',
  open_hand: 'Mano aperta',
  full_crimp: 'Arcuata piena',
  three_finger_drag: 'Tre dita',
  pinch: 'Pinch',
  sloper: 'Sloper',
  mixed: 'Mista',
}

export function getEquipmentLabel(equipment: Equipment | string): string {
  return equipmentLabels[equipment as Equipment] ?? equipment
}

export function getGripLabel(grip: GripType | string): string {
  return gripLabels[grip as GripType] ?? grip
}

/** A timed set's length: "45s", or in minutes from five up ("10′", a treadmill) */
function workTime(seconds: number): string {
  return seconds >= LONG_WORK_SECONDS && seconds % 60 === 0 ? `${seconds / 60}′` : `${seconds}s`
}

/** From here up a timed set reads in minutes, on the plan and on the timer */
export const LONG_WORK_SECONDS = 300

/** Compact sets × work label shown in pills: "3×10", "3×8–10" or "3×30s" for timed work. */
export function getExerciseVolume(ex: {
  type: string
  sets: number
  repsPerSet: number
  hangTime: number
  repsTarget?: string
}): string {
  if (ex.type === 'reps' && ex.repsTarget) return `${ex.sets}×${ex.repsTarget}`
  return ex.type === 'repeaters' || ex.type === 'reps'
    ? `${ex.sets}×${ex.repsPerSet}`
    : `${ex.sets}×${workTime(ex.hangTime)}`
}

/** Grip, load and timing in one line: "Semi-arcuata · 60 kg tot · 7s on / 3s off" */
export function getExerciseTechLine(ex: Exercise): string {
  const parts: string[] = []
  if (ex.grip) parts.push(getGripLabel(ex.grip))
  if (ex.weight && ex.weight !== 'corpo libero') parts.push(ex.weight)
  if (ex.type === 'repeaters') {
    parts.push(
      ex.restBetweenReps > 0 ? `${ex.hangTime}s on / ${ex.restBetweenReps}s off` : `${ex.hangTime}s`
    )
  } else if (ex.type === 'timed_hang' || ex.type === 'timed_hold' || ex.type === 'timed_stretch') {
    parts.push(workTime(ex.hangTime))
  }
  if (parts.length === 0) parts.push(getEquipmentLabel(ex.equipment))
  return parts.join(' · ')
}
