import { describe, expect, it } from 'vitest'
import { parseExerciseDescription } from './exerciseDescription'

describe('parseExerciseDescription', () => {
  it('returns the full text and null refUrl when no Ref is present', () => {
    expect(parseExerciseDescription('Trazione controllata fino al petto.')).toEqual({
      body: 'Trazione controllata fino al petto.',
      refUrl: null,
    })
  })

  it('splits trailing Ref: URL from the body and trims trailing whitespace', () => {
    expect(
      parseExerciseDescription('Scapole attive e spalle basse.   Ref: https://example.com/guide'),
    ).toEqual({
      body: 'Scapole attive e spalle basse.',
      refUrl: 'https://example.com/guide',
    })
  })

  it('supports bare domain/path references', () => {
    expect(parseExerciseDescription('Esercizio per avambracci Ref: lattice.training/crimp')).toEqual({
      body: 'Esercizio per avambracci',
      refUrl: 'lattice.training/crimp',
    })
  })

  it('returns empty body when the description is only a Ref', () => {
    expect(parseExerciseDescription('Ref: https://youtu.be/abc123')).toEqual({
      body: '',
      refUrl: 'https://youtu.be/abc123',
    })
  })
})
