import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useSettingsStore } from '../store/useSettingsStore'
import { toSpoken } from '../utils/spokenText'
import { pickBestVoice } from '../utils/voices'

/** A touch slower than before (1.1): sounds less hurried, more like a person */
const RATE = 1.0
const PITCH = 1.0

// ── The chosen voice, shared by every speaker and by Impostazioni ─────────

let chosenVoice: SpeechSynthesisVoice | null = null
const listeners = new Set<() => void>()
let tracking = false

function hasSpeech(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/** Picks the best Italian voice again: the list fills in late, and offline drops network voices */
function refreshVoice() {
  if (!hasSpeech()) return
  const next = pickBestVoice(speechSynthesis.getVoices(), { online: navigator.onLine })
  if (next?.voiceURI === chosenVoice?.voiceURI && next?.name === chosenVoice?.name) {
    // Same voice; keep the newest object (some browsers hand out new ones)
    chosenVoice = next
    return
  }
  chosenVoice = next
  listeners.forEach((l) => l())
}

/** Starts following the voice list, once for the whole app */
function trackVoices() {
  if (tracking || !hasSpeech()) return
  tracking = true
  refreshVoice()
  // Chrome and Safari fill the list after page load
  speechSynthesis.addEventListener('voiceschanged', refreshVoice)
  window.addEventListener('online', refreshVoice)
  window.addEventListener('offline', refreshVoice)
}

function subscribe(listener: () => void) {
  trackVoices()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The voice the coach speaks with, or null while none is known (system default) */
export function useChosenVoice(): SpeechSynthesisVoice | null {
  return useSyncExternalStore(
    subscribe,
    () => chosenVoice,
    () => null,
  )
}

export function useSpeech() {
  const voiceEnabled = useSettingsStore((s) => s.voiceEnabled && !s.muted)

  useEffect(trackVoices, [])

  // Silence an announcement already in progress as soon as audio is muted.
  useEffect(() => {
    if (!voiceEnabled && hasSpeech()) speechSynthesis.cancel()
  }, [voiceEnabled])

  const speak = useCallback(
    (text: string) => {
      if (!voiceEnabled || !hasSpeech()) return

      // Some browsers never fire voiceschanged: look again before speaking
      if (!chosenVoice) refreshVoice()
      speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(toSpoken(text))
      utterance.lang = chosenVoice?.lang ?? 'it-IT'
      utterance.rate = RATE
      utterance.pitch = PITCH
      if (chosenVoice) utterance.voice = chosenVoice
      speechSynthesis.speak(utterance)
    },
    [voiceEnabled],
  )

  return { speak }
}
