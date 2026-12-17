import type { SupabaseClient } from '@supabase/supabase-js'
import { AUTH_STORAGE_KEY, cloudConfig } from './config'

let client: Promise<SupabaseClient> | null = null

/** supabase-js, downloaded the first time the account is used (a chunk of its own) */
export function getClient(): Promise<SupabaseClient> {
  if (client) return client
  const config = cloudConfig()
  if (!config) return Promise.reject(new Error('Nessun progetto cloud configurato'))
  client = import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(config.url, config.key, {
      auth: {
        storageKey: AUTH_STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        // The code is typed in the app: no link comes back to it
        detectSessionInUrl: false,
      },
    }),
  )
  client.catch(() => {
    client = null
  })
  return client
}
