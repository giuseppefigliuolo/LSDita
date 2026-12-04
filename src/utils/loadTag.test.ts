import { describe, expect, it } from 'vitest'
import type { ResolvedLoad } from '../types'
import { describeLoadTag, getLoadTag } from './loadTag'
import { LOAD_TAG_TONES } from '../styles/tones'

const resolved = (extra: Partial<ResolvedLoad>): ResolvedLoad => ({
  testLabel: 'CR semi-arcuata',
  percent: 70,
  reference: 59.5,
  total: 41.5,
  offload: 26.5,
  ...extra,
})

const load = { test: 'cr_half_crimp', percent: 70 }

describe('describeLoadTag', () => {
  it('takes weight off when the load is under bodyweight', () => {
    expect(describeLoadTag(resolved({}))).toMatchObject({
      kind: 'offload',
      label: 'Togli',
      value: '26,5 kg',
      detail: ['41,5 kg tot', '70% CR'],
    })
  })

  it('adds ballast when the load is over bodyweight', () => {
    const tag = describeLoadTag(resolved({ percent: 105, total: 71, offload: -3 }))
    expect(tag).toMatchObject({ kind: 'ballast', label: 'Zavorra', value: '+3 kg', detail: ['71 kg tot', '105% CR'] })
  })

  it('hangs at bodyweight when the two match', () => {
    const tag = describeLoadTag(resolved({ total: 68, offload: 0 }))
    expect(tag).toMatchObject({ kind: 'bodyweight', label: 'Peso corporeo', value: '±0 kg', detail: ['68 kg tot', '70% CR'] })
  })

  it('asks for the CR when there is none, in plain words', () => {
    const tag = describeLoadTag(resolved({ reference: null, total: null, offload: null }))
    expect(tag).toMatchObject({ kind: 'missing', label: 'Manca il CR', value: '70% CR', detail: ['Inserisci il CR nei Test'] })
    expect(tag.spoken).toContain('inseriscilo nei Test')
  })

  it('says the whole tag in one sentence for screen readers', () => {
    expect(describeLoadTag(resolved({})).spoken).toBe('Togli 26,5 chili. 41,5 chili in tutto, 70% del CR')
  })
})

describe('getLoadTag', () => {
  it('prefers the CR load over the formatted weight', () => {
    const tag = getLoadTag({ load, resolvedLoad: resolved({}), weight: '41,5 kg tot · togli 26,5 kg' })
    expect(tag?.kind).toBe('offload')
  })

  it('ignores a stale resolved load once the CR load is gone', () => {
    expect(getLoadTag({ resolvedLoad: resolved({}), weight: '8 kg' })).toEqual({
      kind: 'free',
      label: 'Peso',
      value: '8 kg',
      spoken: 'Peso: 8 kg',
    })
  })

  it('shows a free-text weight as written', () => {
    expect(getLoadTag({ weight: 'manubrio 12 kg' })).toMatchObject({ kind: 'free', value: 'manubrio 12 kg' })
  })

  it.each([undefined, '', '  ', 'corpo libero', 'Corpo libero'])('has nothing to show for %j', (weight) => {
    expect(getLoadTag({ weight })).toBeNull()
  })
})

describe('LOAD_TAG_TONES', () => {
  it('gives taking off and adding ballast clearly different colours', () => {
    expect(LOAD_TAG_TONES.offload.fill).not.toBe(LOAD_TAG_TONES.ballast.fill)
    expect(LOAD_TAG_TONES.offload.label).not.toBe(LOAD_TAG_TONES.ballast.label)
    expect(LOAD_TAG_TONES.offload.value).not.toBe(LOAD_TAG_TONES.ballast.value)
  })

  it('gives every kind its own fill', () => {
    const fills = Object.values(LOAD_TAG_TONES).map((t) => t.fill)
    expect(new Set(fills).size).toBe(fills.length)
  })

  it('gives every kind its own label colour', () => {
    const labels = Object.values(LOAD_TAG_TONES).map((t) => t.label)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('uses palette tokens only', () => {
    for (const tone of Object.values(LOAD_TAG_TONES)) {
      for (const value of Object.values(tone)) expect(value).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i)
      expect(tone.label).toMatch(/^var\(--color-/)
    }
  })
})
