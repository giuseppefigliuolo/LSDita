import { readFileSync } from 'node:fs'
import { test as base, expect } from '@playwright/test'

const VERSION: string = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version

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
export const test = base.extend<{ silentSpeech: void; seenVersion: string | null; seedSeenVersion: void }>({
  /**
   * E2E_CPU_THROTTLE=4 runs every page on a CPU four times slower (Chrome
   * DevTools throttling), close to a busy CI runner: for hunting timing flakes
   * locally. Unset, the page is untouched.
   */
  page: async ({ page }, provide) => {
    const rate = Number(process.env.E2E_CPU_THROTTLE)
    if (rate > 1) {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate })
    }
    await provide(page)
  },
  /**
   * The version whose "Novità" the user has already seen, stored before the
   * app starts so the notes sheet doesn't cover the screen under test (specs
   * that seed their own data would otherwise look like an update). null
   * leaves storage alone: e2e/whats-new.spec.ts sets it per test.
   */
  seenVersion: [VERSION, { option: true }],
  seedSeenVersion: [
    async ({ context, seenVersion }, provide) => {
      if (seenVersion) {
        await context.addInitScript((version) => {
          if (!localStorage.getItem('LSDita-seen-version')) localStorage.setItem('LSDita-seen-version', version)
        }, seenVersion)
      }
      await provide()
    },
    { auto: true },
  ],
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

/** The seconds a timer shows, whether as "150" or as "2:30" (rests in minutes) */
export function clockSeconds(text: string | null): number {
  const m = (text ?? '').trim().match(/^(\d+):(\d{2})$/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : Number(text)
}
