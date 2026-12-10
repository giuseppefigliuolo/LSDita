import type { TrainingProgram } from '../types'

/** A session of the card (A, B, C…) that lifts are grouped under in Progressi */
export interface LiftGroup {
  /** The day's key in the program ("a") */
  key: string
  /** "A" */
  label: string
  /** "Dorso, spalle e braccia" */
  title: string
  /** Its place in the week, for its colour */
  index: number
}

export interface TrackPlace {
  group: LiftGroup
  /** Its place among the session's exercises (an "oppure" right after the one it replaces) */
  order: number
}

/**
 * Where every tracked lift of the program is done: the session it belongs to
 * and its place in it. The first week that has the lift decides.
 */
export function trackPlaces(program: TrainingProgram): Map<string, TrackPlace> {
  const places = new Map<string, TrackPlace>()
  for (const week of program.weeks) {
    week.days.forEach((day, index) => {
      const group: LiftGroup = { key: day.dayOfWeek, label: day.label ?? `S${index + 1}`, title: day.title, index }
      day.exercises.forEach((exercise, order) => {
        for (const [track, at] of [
          [exercise.track, order],
          [exercise.alternative?.track, order + 0.5],
        ] as const) {
          if (track && !places.has(track)) places.set(track, { group, order: at })
        }
      })
    })
  }
  return places
}
