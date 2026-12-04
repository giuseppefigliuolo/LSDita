/**
 * Picks the Italian voice that sounds most natural, without asking: the
 * browser lists every installed voice and the basic ones sound robotic.
 */

/** The parts of a SpeechSynthesisVoice the ranking reads (plain objects in tests) */
export type VoiceInfo = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'voiceURI'> &
  Partial<Pick<SpeechSynthesisVoice, 'default' | 'localService'>>

/**
 * 0 premium: downloaded high-quality voices on iOS/macOS ("Federica (Premium)")
 * 1 enhanced/neural: "Alice (Enhanced)", Edge "Microsoft Elsa Online (Natural)"
 * 2 Chrome's "Google italiano"
 * 3 any other Italian voice (the compact built-in ones)
 */
export type VoiceTier = 0 | 1 | 2 | 3

export function isItalianVoice(v: Pick<VoiceInfo, 'lang'>): boolean {
  return /^it([-_]|$)/i.test(v.lang)
}

export function voiceTier(v: VoiceInfo): VoiceTier {
  const id = `${v.name} ${v.voiceURI}`
  if (/premium/i.test(id)) return 0
  if (/enhanced|natural|neural|online/i.test(id)) return 1
  if (/google/i.test(id)) return 2
  return 3
}

/** it-IT before it-CH and the like */
function regionRank(v: VoiceInfo): number {
  return /^it[-_]it$/i.test(v.lang) ? 0 : 1
}

/**
 * The best Italian voice in the list, or null when there is none:
 * by tier, then it-IT first, then the system default, then list order.
 */
export function pickBestVoice<V extends VoiceInfo>(voices: readonly V[], { online = true } = {}): V | null {
  const italian = voices.filter(isItalianVoice)
  // Offline (at the crag), a network voice would stay silent: keep to the installed ones
  const usable = online ? italian : italian.filter((v) => v.localService !== false)
  const pool = usable.length > 0 ? usable : italian
  let best: V | null = null
  let bestKey: number[] = []
  voices.forEach((v, i) => {
    if (!pool.includes(v)) return
    const key = [voiceTier(v), regionRank(v), v.default ? 0 : 1, i]
    if (!best || compare(key, bestKey) < 0) {
      best = v
      bestKey = key
    }
  })
  return best
}

function compare(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]
  return 0
}

/** No better voice than a basic one: worth telling how to download one */
export function isBasicVoice(v: VoiceInfo | null): boolean {
  return !v || voiceTier(v) === 3
}
