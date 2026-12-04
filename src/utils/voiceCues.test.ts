import { describe, expect, it } from 'vitest'
import type { Exercise, ResolvedLoad } from '../types'
import { describeLoad, describeNextExercise, describeVolume } from './voiceCues'
import { toSpoken } from './spokenText'

const resolved = (extra: Partial<ResolvedLoad>): ResolvedLoad => ({
  testLabel: 'CR semi-arcuata',
  percent: 70,
  reference: 59.5,
  total: 66.5,
  offload: 1.5,
  ...extra,
})

const hang: Exercise = {
  id: 'hang',
  name: 'Trave semi-arcuata 20 mm',
  description: '',
  equipment: 'hangboard',
  type: 'timed_hang',
  illustration: 'max-hang',
  sets: 5,
  repsPerSet: 1,
  hangTime: 10,
  restBetweenReps: 0,
  restBetweenSets: 120,
  load: { test: 'cr_half_crimp', percent: 70 },
  resolvedLoad: resolved({}),
}

describe('describeVolume', () => {
  it('words sets and time for a timed hang', () => {
    expect(describeVolume(hang)).toBe('Cinque serie da dieci secondi')
  })
  it('words sets and reps for a reps exercise', () => {
    expect(describeVolume({ type: 'reps', sets: 3, repsPerSet: 8, hangTime: 0 })).toBe('Tre serie da otto ripetizioni')
    expect(describeVolume({ type: 'reps', sets: 1, repsPerSet: 1, hangTime: 0 })).toBe('Una serie da una ripetizione')
  })
  it('names reps and time for repeaters', () => {
    expect(describeVolume({ type: 'repeaters', sets: 6, repsPerSet: 6, hangTime: 7 })).toBe(
      'Sei serie, sei ripetizioni da sette secondi',
    )
  })
})

describe('describeLoad', () => {
  it('follows the load tag', () => {
    expect(describeLoad(hang)).toBe('Togli 1,5 kg')
    expect(describeLoad({ ...hang, resolvedLoad: resolved({ offload: -3 }) })).toBe('Zavorra +3 kg')
    expect(describeLoad({ ...hang, resolvedLoad: resolved({ offload: 0 }) })).toBe('Peso corporeo')
    expect(describeLoad({ weight: 'zaino 10 kg' })).toBe('Peso: zaino 10 kg')
  })
  it('says nothing without a weight or without a CR', () => {
    expect(describeLoad({})).toBeNull()
    expect(describeLoad({ weight: 'corpo libero' })).toBeNull()
    expect(describeLoad({ ...hang, resolvedLoad: resolved({ total: null, offload: null }) })).toBeNull()
  })
})

describe('describeNextExercise', () => {
  it('names the exercise, the load and the volume', () => {
    const text = describeNextExercise(hang)
    expect(text).toBe('Prossimo: Trave semi-arcuata 20 mm. Togli 1,5 kg. Cinque serie da dieci secondi.')
    expect(toSpoken(text)).toBe(
      'Prossimo: Trave semi-arcuata 20 millimetri. Togli un chilo e mezzo. Cinque serie da dieci secondi.',
    )
  })
  it('skips the load when there is none', () => {
    expect(
      describeNextExercise({ name: 'Trazioni', type: 'reps', sets: 4, repsPerSet: 6, hangTime: 0 }),
    ).toBe('Prossimo: Trazioni. Quattro serie da sei ripetizioni.')
  })
})
