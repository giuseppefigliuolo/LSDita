import { describe, expect, it } from 'vitest'
import type { CompletedWorkout } from '../types'
import { finishWorkoutRecords } from './workoutRecords'

const workout: CompletedWorkout = {
  id: '2-monday-2026-10-12-1760256000000',
  date: '2026-10-12',
  weekNumber: 2,
  dayType: 'finger_strength',
  dayTitle: 'Forza · pausa pranzo',
  completedAt: '2026-10-12T11:00:00.000Z',
  durationSeconds: 1500,
  exercisesCompleted: 2,
  exercisesTotal: 2,
  skippedExercises: [],
  partial: false,
}

describe('finishWorkoutRecords', () => {
  it('keeps the feeling with the session when no note is written', () => {
    const { workout: saved, note } = finishWorkoutRecords(workout, '', 4)
    expect(saved).toEqual({ ...workout, feeling: 4 })
    expect(note).toBeNull()
  })

  it('treats a blank note as no note', () => {
    expect(finishWorkoutRecords(workout, '   \n', 1).note).toBeNull()
  })

  it('saves the note too, with the same feeling', () => {
    const { workout: saved, note } = finishWorkoutRecords(workout, 'Tacche pulite', 5)
    expect(saved.feeling).toBe(5)
    expect(note).toEqual({
      id: `note-${workout.id}`,
      workoutId: workout.id,
      date: '2026-10-12',
      text: 'Tacche pulite',
      feeling: 5,
    })
  })

  it('does not touch the record it is given', () => {
    finishWorkoutRecords(workout, '', 3)
    expect(workout).not.toHaveProperty('feeling')
  })
})
