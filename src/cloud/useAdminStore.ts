import { create } from 'zustand'
import { AdminRequestError, listUsers, type AdminError, type BetaUser } from './admin'

/** The admin page's accounts, shared by the list and the detail; in memory only */
interface AdminStore {
  users: BetaUser[] | null
  loading: boolean
  error: AdminError | null
  load: () => Promise<void>
  /** A change saved on the server, shown without reading everything again */
  patch: (id: string, change: Partial<BetaUser>) => void
}

export const useAdminStore = create<AdminStore>()((set) => ({
  users: null,
  loading: false,
  error: null,
  load: async () => {
    set({ loading: true, error: null })
    try {
      set({ users: await listUsers(), loading: false })
    } catch (e) {
      set({ loading: false, error: e instanceof AdminRequestError ? e.kind : 'unknown' })
    }
  },
  patch: (id, change) =>
    set((s) => ({ users: s.users?.map((u) => (u.id === id ? { ...u, ...change } : u)) ?? null })),
}))

export const ADMIN_ERRORS: Record<AdminError, string> = {
  offline: 'Sei offline: riprova appena torna la connessione.',
  forbidden: 'Questo account non è l’admin della beta.',
  exists: 'Questa email è già nella beta.',
  self: 'Non puoi togliere te stesso dalla beta.',
  unknown: 'Qualcosa non ha funzionato. Riprova tra poco.',
}
