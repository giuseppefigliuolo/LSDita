import { describe, expect, it } from 'vitest'
import type { ExerciseNote } from '../types'
import { allNotesLabel, latestExerciseNote, noteDateLabel } from './exerciseNotes'

const note = (id: string, exerciseId: string, createdAt: string, text = id): ExerciseNote => ({
  id,
  exerciseId,
  date: createdAt.slice(0, 10),
  createdAt,
  text,
})

describe('latestExerciseNote', () => {
  it('is null when the exercise has no notes', () => {
    expect(latestExerciseNote([], 'hang')).toBeNull()
    expect(latestExerciseNote([note('a', 'pull', '2026-11-12T10:00:00Z')], 'hang')).toBeNull()
  })

  it('picks the last written note of that exercise and counts them all', () => {
    const notes = [
      note('old', 'hang', '2026-10-01T10:00:00Z'),
      note('other', 'pull', '2026-12-01T10:00:00Z'),
      note('new', 'hang', '2026-11-12T18:30:00Z'),
      note('mid', 'hang', '2026-11-12T09:00:00Z'),
    ]
    expect(latestExerciseNote(notes, 'hang')).toEqual({ note: notes[2], count: 3 })
  })

  it('does not depend on the order notes are stored in', () => {
    const a = note('a', 'hang', '2026-11-01T10:00:00Z')
    const b = note('b', 'hang', '2026-11-02T10:00:00Z')
    expect(latestExerciseNote([a, b], 'hang')?.note.id).toBe('b')
    expect(latestExerciseNote([b, a], 'hang')?.note.id).toBe('b')
  })
})

describe('noteDateLabel', () => {
  const today = new Date(2026, 11, 4)

  it('reads day and short month for this year', () => {
    expect(noteDateLabel('2026-11-12', today)).toBe('12 nov')
    expect(noteDateLabel('2026-01-03', today)).toBe('3 gen')
  })

  it('adds the year to older notes', () => {
    expect(noteDateLabel('2025-11-12', today)).toBe('12 nov 2025')
  })

  it('uses the local calendar day, not UTC', () => {
    expect(noteDateLabel('2026-12-01', today)).toBe('1 dic')
  })

  it('is empty for a broken date', () => {
    expect(noteDateLabel('boh', today)).toBe('')
  })
})

describe('allNotesLabel', () => {
  it('counts the notes when there are more than one', () => {
    expect(allNotesLabel(3)).toBe('tutte le note (3)')
    expect(allNotesLabel(1)).toBe('apri la nota')
  })
})
