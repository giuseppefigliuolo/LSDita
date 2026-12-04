import { describe, expect, it } from 'vitest'
import { isBasicVoice, isItalianVoice, pickBestVoice, voiceTier, type VoiceInfo } from './voices'

const voice = (name: string, lang = 'it-IT', extra: Partial<VoiceInfo> = {}): VoiceInfo => ({
  name,
  lang,
  voiceURI: name,
  localService: true,
  default: false,
  ...extra,
})

describe('voiceTier', () => {
  it.each<[string, string, number]>([
    ['Federica (Premium)', 'com.apple.voice.premium.it-IT.Federica', 0],
    ['Alice (Enhanced)', 'com.apple.voice.enhanced.it-IT.Alice', 1],
    ['Microsoft Elsa Online (Natural) - Italian (Italy)', 'Microsoft Elsa Online (Natural) - Italian (Italy)', 1],
    ['Google italiano', 'Google italiano', 2],
    ['Alice', 'com.apple.voice.compact.it-IT.Alice', 3],
    ['Microsoft Elsa - Italian (Italy)', 'Microsoft Elsa - Italian (Italy)', 3],
  ])('%s → %i', (name, uri, tier) => {
    expect(voiceTier(voice(name, 'it-IT', { voiceURI: uri }))).toBe(tier)
  })

  it('reads the URI too', () => {
    expect(voiceTier(voice('Emma', 'it-IT', { voiceURI: 'com.apple.voice.premium.it-IT.Emma' }))).toBe(0)
  })
})

describe('isItalianVoice', () => {
  it('accepts it-IT, it-CH, it_IT and it, nothing else', () => {
    expect(['it-IT', 'it-CH', 'it_IT', 'it'].every((lang) => isItalianVoice({ lang }))).toBe(true)
    expect(['en-US', 'fr-FR', 'ita'].some((lang) => isItalianVoice({ lang }))).toBe(false)
  })
})

describe('pickBestVoice', () => {
  it('prefers Premium over Enhanced over Google over basic', () => {
    const basic = voice('Alice')
    const google = voice('Google italiano', 'it-IT', { localService: false })
    const enhanced = voice('Alice (Enhanced)')
    const premium = voice('Federica (Premium)')
    expect(pickBestVoice([basic, google, enhanced, premium])).toBe(premium)
    expect(pickBestVoice([basic, google, enhanced])).toBe(enhanced)
    expect(pickBestVoice([basic, google])).toBe(google)
    expect(pickBestVoice([basic])).toBe(basic)
  })

  it('takes Edge natural voices', () => {
    const elsa = voice('Microsoft Elsa - Italian (Italy)')
    const isabella = voice('Microsoft Isabella Online (Natural) - Italian (Italy)', 'it-IT', { localService: false })
    expect(pickBestVoice([elsa, isabella])).toBe(isabella)
  })

  it('ignores other languages, even better ones', () => {
    const english = voice('Ava (Premium)', 'en-US')
    const alice = voice('Alice')
    expect(pickBestVoice([english, alice])).toBe(alice)
    expect(pickBestVoice([english])).toBeNull()
    expect(pickBestVoice([])).toBeNull()
  })

  it('puts it-IT before other Italian regions in the same tier, then the default, then list order', () => {
    const swiss = voice('Luca', 'it-CH')
    const alice = voice('Alice')
    expect(pickBestVoice([swiss, alice])).toBe(alice)
    const paola = voice('Paola')
    const def = voice('Emma', 'it-IT', { default: true })
    expect(pickBestVoice([paola, def])).toBe(def)
    expect(pickBestVoice([paola, alice])).toBe(paola)
  })
})

describe('pickBestVoice offline', () => {
  it('skips network voices when offline, unless there is nothing else', () => {
    const alice = voice('Alice')
    const google = voice('Google italiano', 'it-IT', { localService: false })
    expect(pickBestVoice([alice, google], { online: false })).toBe(alice)
    expect(pickBestVoice([google], { online: false })).toBe(google)
  })
})

describe('isBasicVoice', () => {
  it('is true for basic voices and for no voice at all', () => {
    expect(isBasicVoice(null)).toBe(true)
    expect(isBasicVoice(voice('Alice'))).toBe(true)
    expect(isBasicVoice(voice('Google italiano'))).toBe(false)
    expect(isBasicVoice(voice('Federica (Premium)'))).toBe(false)
  })
})
