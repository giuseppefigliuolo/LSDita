import { test as base, expect } from '@playwright/test'

declare global {
  interface Window {
    /** Texts the app asked speechSynthesis to say during an e2e run */
    __spokenTexts?: string[]
  }
}

/**
 * Every spec imports `test` from here, not from '@playwright/test', so the run
 * stays silent. On macOS speechSynthesis goes through the system speech engine,
 * which Chrome's --mute-audio (set in playwright.config.ts for the Web Audio
 * beeps) does not reach: speak() and cancel() become no-ops, and what would have
 * been said lands in `window.__spokenTexts` for specs that want to assert it.
 */
export const test = base.extend<{ silentSpeech: void }>({
  silentSpeech: [
    async ({ context }, provide) => {
      await context.addInitScript(() => {
        if (!('speechSynthesis' in window)) return
        window.__spokenTexts = []
        const synth = window.speechSynthesis
        synth.speak = (utterance: SpeechSynthesisUtterance) => {
          window.__spokenTexts?.push(utterance.text)
        }
        synth.cancel = () => {}
      })
      await provide()
    },
    // Runs for every test without being named in its arguments
    { auto: true },
  ],
})

export { expect }
