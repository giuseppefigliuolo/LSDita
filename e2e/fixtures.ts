import { readdirSync, readFileSync } from 'node:fs'
import { test as base, expect, type Page } from '@playwright/test'

const VERSION: string = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version

/** Every lift with a set log in the built-in programs (alternatives included) */
const ALL_TRACKS: string[] = (() => {
  const dir = new URL('../src/data/', import.meta.url)
  const tracks = new Set<string>()
  const visit = (e: { track?: string; alternative?: unknown }) => {
    if (e.track) tracks.add(e.track)
    if (e.alternative) visit(e.alternative as typeof e)
  }
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const program = JSON.parse(readFileSync(new URL(file, dir), 'utf8'))
    for (const week of program.weeks) for (const day of week.days) for (const e of day.exercises ?? []) visit(e)
  }
  return [...tracks]
})()

/** The project every e2e run uses: never the real one (see the `cloud` fixture) */
export const E2E_CLOUD = { url: 'https://e2e-test.supabase.co', key: 'e2e-anon-key' }

declare global {
  interface Window {
    __LSDITA_CLOUD__?: { url: string; key: string }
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
export const test = base.extend<{
  silentSpeech: void
  seenVersion: string | null
  seedSeenVersion: void
  liftWarmupOff: string[] | null
  seedLiftWarmupOff: void
  loginSkipped: boolean
  cloud: void
}>({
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
  /**
   * The lifts whose warm-up sets are off, stored before the app starts. By
   * default every lift of the built-in programs: the specs about logging a
   * set start on the set, not on its warm-up. null leaves storage alone (the
   * app's own default, every warm-up on): e2e/lift-warmup.spec.ts.
   */
  liftWarmupOff: [ALL_TRACKS, { option: true }],
  seedLiftWarmupOff: [
    async ({ context, liftWarmupOff }, provide) => {
      if (liftWarmupOff) {
        await context.addInitScript((off) => {
          const seed = () => {
            if (!localStorage.getItem('LSDita-lift-warmup')) {
              localStorage.setItem('LSDita-lift-warmup', JSON.stringify({ state: { off }, version: 0 }))
            }
          }
          seed()
          // Specs that start from a clean storage (their own init script clears it) keep them off too
          const clear = Storage.prototype.clear
          Storage.prototype.clear = function (this: Storage) {
            clear.call(this)
            if (this === localStorage) seed()
          }
        }, liftWarmupOff)
      }
      await provide()
    },
    { auto: true },
  ],
  /**
   * Every run has the account on, pointed at a project that doesn't exist
   * (E2E_CLOUD): whatever the build carries, no spec ever reaches the real
   * one, and a request nobody mocked fails as offline. "Salta" is stored as
   * tapped, so the app opens where the spec says and not on the login
   * screen; e2e/cloud-login.spec.ts sets `loginSkipped` to false and mocks
   * the project with page.route.
   */
  loginSkipped: [true, { option: true }],
  cloud: [
    async ({ context, loginSkipped }, provide) => {
      await context.route((url) => url.hostname.endsWith('supabase.co'), (route) => route.abort())
      await context.addInitScript(
        ({ config, skipped }) => {
          window.__LSDITA_CLOUD__ = config
          if (!skipped) return
          const seed = () => {
            if (!localStorage.getItem('LSDita-auth-skipped')) localStorage.setItem('LSDita-auth-skipped', 'e2e')
          }
          seed()
          const clear = Storage.prototype.clear
          Storage.prototype.clear = function (this: Storage) {
            clear.call(this)
            if (this === localStorage) seed()
          }
        },
        { config: E2E_CLOUD, skipped: loginSkipped },
      )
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

/** The coach's card in PT mode: where most gym specs start */
export const PT_SETTINGS = { ptMode: true, selectedProgram: 'chiurazzi_ottobre' }

/**
 * Stores the app's data before it starts, on the first load only (a reload
 * keeps what the test changed since): `settings` as LSDita-settings, and
 * every other key with its persisted value ({ state, version })
 */
export async function seedStorage(page: Page, settings: Record<string, unknown>, items: Record<string, unknown> = {}) {
  await page.addInitScript(
    ({ settings, items }) => {
      if (localStorage.getItem('LSDita-settings')) return
      localStorage.setItem('LSDita-settings', JSON.stringify({ state: settings, version: 0 }))
      for (const [key, value] of Object.entries(items)) localStorage.setItem(key, JSON.stringify(value))
    },
    { settings, items },
  )
}

/** The seconds a timer shows, whether as "150" or as "2:30" (rests in minutes) */
export function clockSeconds(text: string | null): number {
  const m = (text ?? '').trim().match(/^(\d+):(\d{2})$/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : Number(text)
}
