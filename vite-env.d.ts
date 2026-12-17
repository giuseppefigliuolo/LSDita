/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_VERSION: string
  /** The Supabase project (src/cloud/config.ts); without it the app has no account */
  readonly VITE_SUPABASE_URL?: string
  /** Its publishable (anon) key: public, the data is guarded by row level security */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
