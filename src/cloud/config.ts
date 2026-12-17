/**
 * Whether the app has an account at all, and what the launch needs to know
 * about it without loading Supabase: the session and the "Salta" are read
 * straight from localStorage. Kept tiny, it is part of the app's own bundle.
 */

export interface CloudConfig {
  url: string
  key: string
}

declare global {
  interface Window {
    /**
     * A project to use instead of the build's: the e2e specs point the app at
     * a mocked one, so they never reach the real project (e2e/fixtures.ts)
     */
    __LSDITA_CLOUD__?: CloudConfig
  }
}

/** Where supabase-js keeps the session; not "LSDita-", which counts as the user's data */
export const AUTH_STORAGE_KEY = 'lsdita-sb-auth'

/** Set by "Salta" on the login screen: it doesn't come back at launch */
export const AUTH_SKIPPED_KEY = 'LSDita-auth-skipped'

/** The project, or null when the build has none: no login, no Account section */
export function cloudConfig(): CloudConfig | null {
  const override = typeof window !== 'undefined' ? window.__LSDITA_CLOUD__ : undefined
  if (override?.url && override.key) return override
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  return url && key ? { url, key } : null
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** A signed-in session is stored (it may need a refresh, which supabase-js does) */
export function hasStoredSession(): boolean {
  const raw = read(AUTH_STORAGE_KEY)
  if (!raw) return false
  try {
    const session: unknown = JSON.parse(raw)
    return typeof session === 'object' && session !== null && typeof (session as { refresh_token?: unknown }).refresh_token === 'string'
  } catch {
    return false
  }
}

export function loginSkipped(): boolean {
  return read(AUTH_SKIPPED_KEY) != null
}

export function markLoginSkipped(): void {
  try {
    localStorage.setItem(AUTH_SKIPPED_KEY, new Date().toISOString())
  } catch {
    // Without storage the screen shows again next launch: "Salta" still works
  }
}

/**
 * The app opens on the login screen: there is a project, nobody is signed
 * in, "Salta" was never tapped, and the app opens on the Home (a link or a
 * session to resume opens where it points, as before).
 */
export function shouldOfferLogin({
  configured,
  signedIn,
  skipped,
  path,
}: {
  configured: boolean
  signedIn: boolean
  skipped: boolean
  path: string
}): boolean {
  return configured && !signedIn && !skipped && (path === '/' || path === '')
}
